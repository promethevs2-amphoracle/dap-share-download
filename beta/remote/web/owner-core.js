/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * An owner with only a phone (docs/CLOUD.md §11): the page holds the owner key, and is the owner's
 * agent towards its deputy while it is open. No DOM: its storage is given to it, so that Node runs
 * it against the real relay, service and deputy, and the page on IndexedDB (device-store.js). The
 * document is the specification and this file must match it.
 *
 *   ownerCan({ standalone, persisted, crypto })     may this page be an owner (§11.1): { can, why }
 *   await makeOwner(storage, { now })               the keys, the vault key and the first card (§11.2)
 *   const o = await openOwner({ storage, door, service, web });   null when the page is no owner
 *   await o.turn();                                 the service while there is no deputy, then the deputy (§11.2)
 *   o.core                                          device-core.js in the role "owner": files, grants, the inbox
 *   await o.pair();  o.answer(yes);  o.cancel();    a tablet paired to the page (§11.6)
 *   o.view()                                        what the screen shows
 *   await o.makeCode(); await o.confirmCode([a, b]) a recovery code shown once, taken as noted when two groups are typed back (§11.7)
 *   await recoverOwner(storage, { code, door })     a new page made the owner again from a code (§11.7)
 *   await leaveOwner(storage, answer, ...)          the page no longer the owner once a computer's card names it (§11.6)
 *
 * What is kept, beside what device-core.js keeps (§10.4, §11.2), all of it wrapped by `wrap` or sealed
 * with `keep`, never in clear: `owner` (the owner key: its seed wrapped, and a CryptoKey that cannot
 * be read out), `owner_box` (the owner's box key, the same), `vault` (the vault key), `box` and the
 * device identity (the page's own device keys, unused until a computer joins, §11.6), `invite`
 * (when the service was last asked, and what it said).
 *
 * The page decides only what the owner pressed. It runs nothing it received, and shows no
 * received byte inside the page (§10.10): that is device-core.js's and device.js's, unchanged.
 * Not here (part 3b-2): meeting people, codes for sharing, the directory, friend requests,
 * serving friends from the page. `addFriend` is the hook 3b-2's meeting calls.
 *
 * No optional chaining, no ??: this module also loads on an older WebKit.
 */
import { createDevice, serviceLine, keptKeys, pageKeys, makeDeviceIdentity, deviceError, deviceLimits, DeputyNo, LIMITS as DEVICE_LIMITS } from "./device-core.js";
import { openLink as openLinkDefault, listenRelay as listenRelayDefault } from "./link.js";
import { toHex, fromHex, fingerprint, identityFromKeys, newIdentity, fromBase64, toBase64 } from "./noise.js";
import { ed25519 } from "../vendor/noble.js";
import { pairingDigits } from "./remote-core.js";
import * as S from "./seal.js";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The numbers of §9.2 and docs/REMOTE.md §2 the owner's page keeps to (ms). */
export const OWNER_LIMITS = Object.freeze({
  INVITE_AGAIN: DAY, // the service asked again after a refusal for want of an invitation
  INVITE_SOON: HOUR, // … and more often for this long after a friend was added
  INVITE_SOON_EVERY: 5 * MINUTE,
  PAIR_TOKEN: 5 * MINUTE, // a pairing code works once, this long
  PAIR_ANSWER: 2 * MINUTE, // the owner's yes to a tablet, at most this long
  GRANTS_WARN: 20 * DAY, // from this long after the page was last opened, home says when to open it (§11.2)
  RECOVER_WAIT: 20 * 1000, // the deputy's answer to DEPUTY_RECOVER, at most this long (§11.7)
});
/** The limits a test gives, which may only lower a value. */
function ownerLimits(lower) {
  const out = Object.assign({}, OWNER_LIMITS);
  if (lower && typeof lower === "object") for (const k of Object.keys(OWNER_LIMITS)) if (typeof lower[k] === "number" && lower[k] >= 0 && lower[k] < OWNER_LIMITS[k]) out[k] = lower[k];
  return Object.freeze(out);
}

const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const randomHex = (n) => toHex(random(n));
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isHex = (v, n) => typeof v === "string" && v.length === n && /^[0-9a-f]+$/.test(v);
const isKey = (v) => typeof CryptoKey !== "undefined" && v instanceof CryptoKey;
const enc = new TextEncoder();
const b64url = (b) => {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const parse = (text) => {
  try {
    const v = JSON.parse(text);
    return isObject(v) ? v : null;
  } catch (e) {
    return null;
  }
};
const unref = (t) => {
  if (t && typeof t.unref === "function") t.unref();
  return t;
};

/**
 * Whether this page may be an owner (§11.1, by §10.2's tests): installed or promised persistence,
 * and the keys WebCrypto must keep. Gives { can: true } or { can: false, why: "home" | "crypto" }.
 */
export function ownerCan({ standalone, persisted, crypto: has }) {
  if (has !== true) return { can: false, why: "crypto" };
  if (!(standalone === true || persisted === true)) return { can: false, why: "home" };
  return { can: true, why: null };
}

/**
 * *Gör min DAP-Share här* (§11.2): in this order, `wrap` and `keep`; the owner key and the owner's
 * box key; a device key and a device box key of the page's own (unused until a computer joins);
 * the vault key; the first card (no devices, no deputy), signed by the owner key. Every private
 * key's bytes are wrapped by `wrap` and taken in as a CryptoKey that cannot be read out; the
 * bytes made here are wiped. `owner` is written last: a page stopped halfway is no owner, and
 * the next press makes everything again. Gives { dap_id, public_key, device } (`device`: the
 * device identity, for the page to keep as the remote's, docs/REMOTE.md §5).
 */
export async function makeOwner(storage, { now = () => Date.now() } = {}) {
  const had = await storage.get("owner");
  if (isObject(had) && isHex(had.public_key, 64)) throw deviceError("bad-input", "this page is an owner already");
  const { wrap } = await pageKeys(storage); // 1
  const K = keptKeys;
  const seed = random(32); // 2: the owner key
  const public_key = toHex(ed25519.getPublicKey(seed));
  const ownerKey = await K.wrapPrivate(wrap, "Ed25519", seed, ["sign"]);
  seed.fill(0);
  const boxSeed = random(32); // … and the owner's box key
  const boxPublic = toHex(S.x25519Public(boxSeed));
  const ownerBox = await K.wrapPrivate(wrap, "X25519", boxSeed, ["deriveBits"]);
  boxSeed.fill(0);
  await storage.put("owner_box", { public_key: boxPublic, wrapped: ownerBox.wrapped, key: ownerBox.key });
  const device = await makeDeviceIdentity(storage); // 3: a device key of the page's own …
  await storage.put("device_identity", { public_key: device.public_key, privateKey: device.privateKey, wrapped: device.wrapped });
  const devSeed = random(32); // … and its box key
  const devBoxPublic = toHex(S.x25519Public(devSeed));
  const devBox = await K.wrapPrivate(wrap, "X25519", devSeed, ["deriveBits"]);
  devSeed.fill(0);
  await storage.put("box", { public_key: devBoxPublic, wrapped: devBox.wrapped, key: devBox.key });
  const raw = random(32); // 4: the vault key
  const vwrapped = await K.wrapRaw(wrap, raw);
  raw.fill(0);
  const vkey = await K.unwrapVaultKey(wrap, vwrapped);
  await storage.put("vault", { serial: null, boxSha: null, keys: [{ wrapped: vwrapped, key: vkey, vault_id: toHex(await S.vaultIdWith(vkey)), replaced_at: null }] });
  const identity = identityFromKeys(ownerKey.key, public_key); // 5: the first card
  const sealing = toHex((await S.sealingKeypairWith(vkey))[1]);
  const serial = S.nextSerial(null, now());
  const cardBytes = await S.makeCard(identity, boxPublic, sealing, serial, now(), [], null, null);
  await storage.put("card", { card: cardBytes, serial });
  if (!isHex(await storage.get("install"), 16)) await storage.put("install", randomHex(8));
  await storage.put("owner", { dap_id: fingerprint(public_key), public_key, wrapped: ownerKey.wrapped, key: ownerKey.key, made_at: now() });
  return { dap_id: fingerprint(public_key), public_key, device };
}

/* ---- recovery (§11.7, Part I §4.4) ---- */

/** A code as typed: the groups compared as the code's reader reads them (case, spaces, hyphens, O as 0, I and L as 1). */
const codeText = (v) => String(typeof v === "string" ? v : "").toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");

/**
 * *Har du en kod?* (§11.7): a new page made the owner again from a recovery code. It knocks for the
 * address in the code with `deputy`, from a key made for the occasion, says DEPUTY_RECOVER with the
 * code's rid as its first line and takes the box the deputy gives (or nothing: no backup has that
 * rid). It trusts nothing of who answered: the box is opened by the code alone and checked by §4.4
 * (the signer's fingerprint is the address in the code). The owner key and the owner's box key are
 * then kept as makeOwner keeps them (wrapped, and CryptoKeys that cannot be read out); a device key
 * and a device box key of the page's own are made new; the deputy is the key that answered, which
 * the first turn holds to the card the deputy gives (device-core.js `recoveredStart`); the vault keys
 * come from `get box` at that turn. `owner` is written last. The code's own bytes are wiped. Gives
 * { dap_id, public_key, device }, or throws a device error: `code` (not a code), `no-backup` (the
 * deputy answered and holds no backup with that rid, or nobody holds the address), `backup` (a box
 * that is not this code's), `elsewhere` (an agent of this owner that is on answered in the cloud's
 * place) or `unreachable` (the line's own: no internet, the relay away).
 */
export async function recoverOwner(storage, { code, door, WebSocketImpl, openLink = openLinkDefault, now = () => Date.now(), limits: lower = null } = {}) {
  const L = ownerLimits(lower);
  const had = await storage.get("owner");
  if (isObject(had) && isHex(had.public_key, 64)) throw deviceError("bad-input", "this page is an owner already");
  let r;
  let ownerId;
  try {
    [r, ownerId] = S.readRecoveryCode(String(code || ""));
  } catch (e) {
    throw deviceError("code", "not a recovery code");
  }
  const rid = S.recoveryId(r);
  let box = null;
  let peer = null;
  // A key made for the occasion (§11.9): nothing of it is kept.
  let link;
  try {
    link = await openLink({ relay: door, dap_id: ownerId, deputy: true, anyPeer: true, identity: newIdentity(), timeoutMs: L.RECOVER_WAIT, WebSocketImpl });
  } catch (e) {
    r.fill(0);
    // Nobody holds the address (no agent, no deputy): no backup can answer. Anything else is the
    // line's (no internet, the relay away, a timeout): the code may well work, and is said so (§11.7).
    if (e && e.code === "offline") throw deviceError("no-backup", "nobody answers for this address");
    throw deviceError("unreachable", "the cloud could not be reached: " + String((e && e.code) || e));
  }
  try {
    peer = link.peer;
    if (peer && peer.public_key && fingerprint(peer.public_key) === ownerId) {
      // A registered agent is reached as always, whatever `deputy` says (docs/CLOUD.md §9.1): the
      // owner's own computer, or a page of this owner that is open and registered, answered in the
      // cloud's place. The code is not refused by the cloud; it is asked again once that one is off.
      r.fill(0);
      throw deviceError("elsewhere", "another install of this owner answered for the address");
    }
    link.send(JSON.stringify({ type: "DEPUTY_RECOVER", v: 1, rid }));
    let line = null;
    try {
      line = await link.read(L.RECOVER_WAIT);
    } catch (e) {
      // A session that ends without the deputy's answer is the line's (a cut, a timeout): the code may well work (§11.7).
      r.fill(0);
      throw deviceError("unreachable", "the cloud's answer did not come: " + String((e && e.code) || e));
    }
    const said = parse(line);
    if (said && said.type === "DEPUTY_RECOVERY" && said.v === 1 && typeof said.box === "string") box = said.box;
    else if (!(said && said.type === "DEPUTY_RECOVERY" && said.v === 1 && said.box === null)) {
      r.fill(0);
      throw deviceError("unreachable", "the cloud did not answer as a deputy does");
    }
  } finally {
    link.close();
  }
  if (box === null || !peer || !isHex(peer.public_key, 64)) {
    r.fill(0);
    throw deviceError("no-backup", "no backup answers this code");
  }
  let got;
  try {
    got = await S.openRecovery(r, ownerId, fromBase64(box));
  } catch (e) {
    throw deviceError("backup", "the backup does not open with this code");
  } finally {
    r.fill(0);
  }
  const K = keptKeys;
  const { wrap, keep } = await pageKeys(storage);
  const public_key = toHex(got.public_key);
  const ownerKey = await K.wrapPrivate(wrap, "Ed25519", got.seed, ["sign"]);
  const ownerBox = await K.wrapPrivate(wrap, "X25519", got.box_seed, ["deriveBits"]);
  const boxPublic = toHex(got.box_key);
  got.seed.fill(0);
  got.box_seed.fill(0);
  // Whatever an earlier, unfinished attempt left is not this owner's: made again from here.
  for (const n of ["vault", "card", "lists", "marks", "mine", "owner_state", "recovery", "recovery_now", "invite", "joining", "deputy"]) await storage.delete(n);
  await storage.put("owner_box", { public_key: boxPublic, wrapped: ownerBox.wrapped, key: ownerBox.key });
  const device = await makeDeviceIdentity(storage);
  await storage.put("device_identity", { public_key: device.public_key, privateKey: device.privateKey, wrapped: device.wrapped });
  const devSeed = random(32);
  const devBoxPublic = toHex(S.x25519Public(devSeed));
  const devBox = await K.wrapPrivate(wrap, "X25519", devSeed, ["deriveBits"]);
  devSeed.fill(0);
  await storage.put("box", { public_key: devBoxPublic, wrapped: devBox.wrapped, key: devBox.key });
  await storage.put("install", randomHex(8)); // a new install (§5.1): its first turn presses *Använd den här igen*
  await storage.put("deputy", { dap_id: fingerprint(peer.public_key), public_key: peer.public_key, relay: null });
  await storage.put("owner_state", await K.keepSeal(keep, { recovered: true }));
  // The backup this code fetched is the one at the deputy: a new code takes it back (§11.7).
  await storage.put("recovery_now", await K.keepSeal(keep, { rid, at: now() }));
  await storage.put("owner", { dap_id: ownerId, public_key, wrapped: ownerKey.wrapped, key: ownerKey.key, made_at: now(), recovered: true });
  return { dap_id: ownerId, public_key, device };
}

/**
 * A computer that took over with the code (§11.6, *A computer later*): the page, paired to it as a
 * remote with its own device key and device box key, is no longer the owner once the computer's
 * card (signed by the owner key this page holds) names that device key with that box key. Then the
 * owner key's wrapped seed, the owner's box key, the recovery backup and everything the page kept
 * as the owner are deleted (`wipe`, keeping only the page's own keys), and the page is a device.
 * Gives true when it left (or held no owner), false when the answer is no such card.
 */
export async function leaveOwner(storage, answer, { device_key, now = () => Date.now() } = {}) {
  const o = await storage.get("owner");
  if (!isObject(o) || !isHex(o.public_key, 64)) return true;
  const a = isObject(answer) ? answer : {};
  const b = await storage.get("box");
  if (typeof a.card !== "string" || !isHex(device_key, 64) || !b || !isHex(b.public_key, 64)) return false;
  let body;
  try {
    body = await S.acceptCard(fromBase64(a.card), o.public_key, now());
  } catch (e) {
    return false;
  }
  if (!body.devices.some((d) => d.public_key === device_key && d.box_key === b.public_key)) return false;
  if (typeof storage.wipe === "function") await storage.wipe(KEPT_WHEN_LEFT);
  for (const n of OWNER_RECORDS) await storage.delete(n);
  return true;
}
/** What the page keeps when it stops being the owner (device.js KEPT_ON_FORGET): its own keys. */
const KEPT_WHEN_LEFT = ["wrap", "keep", "box", "install", "persisted"];
/** What is the owner's alone: gone when the page is a device (§11.6). */
const OWNER_RECORDS = ["owner", "owner_box", "owner_state", "recovery", "recovery_now", "invite", "joining", "device_identity", "vault", "card", "deputy", "lists", "marks", "mine", "view", "carry"];

/* ---- the successor (§11.8): a device that carries its owner on under a new address ---- */

/**
 * The old owner's device as it was, kept beside the new owner's records after a take-over (§11.8):
 * the same storage with every record and file under its own names (`old.<name>`, files in
 * `carried/`), and `wrap` and `keep` shared. device-core.js runs on it as the old owner's device, on
 * its session with the old deputy, for the old inbox.
 */
export function carriedStorage(storage) {
  const SHARED = new Set(["wrap", "keep"]);
  const rec = (n) => (SHARED.has(n) ? n : "old." + n);
  const fileName = (n) => {
    const at = String(n).indexOf("/");
    return "carried/" + String(n).slice(0, at) + "-" + String(n).slice(at + 1);
  };
  return {
    get: (n) => storage.get(rec(n)),
    put: (n, v) => storage.put(rec(n), v),
    delete: (n) => storage.delete(rec(n)),
    async list(prefix) {
      const at = prefix.indexOf("/");
      const want = "carried/" + prefix.slice(0, at) + "-" + prefix.slice(at + 1);
      const got = typeof storage.list === "function" ? (await storage.list(want)) || [] : [];
      return got.map((n) => prefix.slice(0, at) + "/" + n.slice(("carried/" + prefix.slice(0, at) + "-").length));
    },
    file: (n) => storage.file(fileName(n)),
  };
}
/** The device's records a take-over keeps for the old inbox (§11.8): copied under carriedStorage's names. */
const CARRIED = ["vault", "card", "deputy", "lists", "marks", "mine", "notes", "shut", "box", "install", "queue", "succession"];

/**
 * *Ja, fortsätt härifrån* (§11.8, *Taking over*): the device of a computer that is gone becomes an
 * owner with only a phone, under a new address. `identity` is the device's own key (the remote's,
 * made by this version: `wrapped` by `wrap`), `old` the old owner's { dap_id, public_key }, and
 * `askedAt` when the page's own check knocked for the old address and found no newer card
 * (device-core.js takeOverCheck). In this order:
 *   1. the succession checked again against the newest card the device holds (Part I's one check);
 *   2. what the device holds of the old owner kept aside (carriedStorage), for the old inbox;
 *   3. once (kept in `taking`, sealed with `keep`, so that a page closed halfway goes on with the same
 *      keys): a new vault key, a device key and a device box key of the page's own (§11.2, 3), and
 *      the first card of the new address, signed by the device key (no devices, no deputy, the new
 *      sealing key, the device's box key as the owner's);
 *   4. `make` with the succession at the service (refused by its word: `early`, `serial`, `invite`,
 *      `card`, `shape`, `full`, `busy`: a device error with that code, and nothing of the owner kept);
 *   5. the owner's records: the device key is the owner key and its box key the owner's box key (both
 *      as they were kept, wrapped, so that a recovery code can be made), the new vault key first and
 *      the old ones kept for the boxes friends sealed to them, the heads as the device held them, to
 *      be sealed again under the new key at the first turn (the files keep their keys), the deputy
 *      the service made; `owner` last.
 * Gives { dap_id, public_key, device } as makeOwner does.
 */
export async function takeOver(storage, { identity, old, askedAt, service, door, WebSocketImpl, openLink = openLinkDefault, now = () => Date.now(), limits: lower = null } = {}) {
  const had = await storage.get("owner");
  if (isObject(had) && isHex(had.public_key, 64)) throw deviceError("bad-input", "this page is an owner already");
  if (!identity || !isHex(identity.public_key, 64) || !isKey(identity.privateKey) || !(identity.wrapped instanceof Uint8Array)) throw deviceError("crypto", "a device key this page keeps wrapped");
  if (!old || !S.isDapId(old.dap_id) || !isHex(old.public_key, 64) || fingerprint(old.public_key) !== old.dap_id) throw deviceError("bad-input", "the old owner's dap_id and key");
  if (!service || !S.isDapId(service.dap_id) || !isHex(service.public_key, 64)) throw deviceError("no-service", "no cloud service is named for this page");
  const L = deviceLimits(lower); // SUCCESSOR_WAIT and SUCCESSOR_ASKED, lowered only
  const K = keptKeys;
  const { wrap, keep } = await pageKeys(storage);
  const carried = carriedStorage(storage);
  let taking = await storage.get("taking");
  taking = taking ? await K.keepOpen(keep, taking) : null;
  if (isObject(taking) && taking.old !== old.dap_id) taking = null;
  // A page closed after the service made the deputy goes on from step 5 with what it kept.
  const made0 = isObject(taking) && isObject(taking.made) ? taking.made : null;
  const kept = made0 ? await carried.get("succession") : await storage.get("succession");
  const cardRec = made0 ? await carried.get("card") : await storage.get("card");
  if (!isObject(kept) || typeof kept.statement !== "string" || !isObject(cardRec) || !cardRec.card) throw deviceError("none", "this device holds no succession");
  const oldCard = cardRec.card instanceof Uint8Array ? cardRec.card : new Uint8Array(cardRec.card);
  if (!made0) {
    // 1: the succession, against the newest card held.
    let body;
    let cardBody;
    try {
      body = await S.takeSuccession(fromBase64(kept.statement), old.public_key);
      const [, b] = await S.verifyStatement(oldCard, "card", S.CARD_MAX, [old.public_key]);
      cardBody = await S.acceptCard(oldCard, old.public_key, Math.min(now(), S.parseTime(b.expires_at)));
    } catch (e) {
      throw deviceError("none", "the succession or the card held is not the old owner's");
    }
    if (body.successor !== identity.public_key) throw deviceError("none", "the succession names another device");
    try {
      S.successionHolds(body, cardBody, now(), askedAt === undefined ? null : askedAt, L.SUCCESSOR_WAIT, L.SUCCESSOR_ASKED);
    } catch (e) {
      if (e instanceof S.Refused) throw deviceError(e.message, "the succession does not hold: " + e.message);
      throw e;
    }
    // 2: the old owner's device kept aside, as it is now.
    for (const n of CARRIED) {
      const v = await storage.get(n);
      if (v !== undefined && v !== null) await carried.put(n, v);
      else await carried.delete(n);
    }
    await carried.put("of", { dap_id: old.dap_id, public_key: old.public_key });
  }
  // 3: the new keys and the first card, made once.
  let newDevice = await storage.get("taking_device");
  let newBox = await storage.get("taking_box");
  if (!isObject(taking) || !isObject(newDevice) || !isObject(newBox)) {
    const device = await makeDeviceIdentity(storage);
    newDevice = { public_key: device.public_key, privateKey: device.privateKey, wrapped: device.wrapped };
    await storage.put("taking_device", newDevice);
    const devSeed = random(32);
    const devBoxPublic = toHex(S.x25519Public(devSeed));
    const devBox = await K.wrapPrivate(wrap, "X25519", devSeed, ["deriveBits"]);
    devSeed.fill(0);
    newBox = { public_key: devBoxPublic, wrapped: devBox.wrapped, key: devBox.key };
    await storage.put("taking_box", newBox);
    const raw = random(32);
    const vw = await K.wrapRaw(wrap, raw);
    raw.fill(0);
    const vk = await K.unwrapVaultKey(wrap, vw);
    const ownerBox0 = await carried.get("box");
    if (!isObject(ownerBox0) || !isHex(ownerBox0.public_key, 64)) throw deviceError("crypto", "the device's box key");
    const signer0 = identityFromKeys(identity.privateKey, identity.public_key);
    const serial = S.nextSerial(null, now());
    const first = await S.makeCard(signer0, ownerBox0.public_key, toHex((await S.sealingKeypairWith(vk))[1]), serial, now(), [], null, null);
    taking = { old: old.dap_id, vault: toBase64(vw), card: toBase64(first), serial, at: now(), made: null };
    await storage.put("taking", await K.keepSeal(keep, taking));
  }
  const vaultWrapped = fromBase64(taking.vault);
  // 4: `make` with the succession.
  let made = made0;
  if (!made) {
    const signer = identityFromKeys(identity.privateKey, identity.public_key);
    const l = await serviceLine({ service, door, identity: signer, WebSocketImpl, openLink, limits: DEVICE_LIMITS });
    try {
      made = await l.post("make", { succession: kept.statement, old: old.dap_id, card: taking.card });
    } catch (e) {
      if (e instanceof DeputyNo) throw deviceError(e.word, "the service said " + e.status + " " + e.word, { status: e.status, word: e.word });
      throw e;
    } finally {
      l.close();
    }
  }
  const dep = isObject(made) && isObject(made.deputy) ? made.deputy : {};
  const relay = isObject(made) && isObject(made.relay) ? made.relay : {};
  if (!isHex(dep.public_key, 64) || dep.dap_id !== fingerprint(dep.public_key) || typeof relay.host !== "string" || !Number.isSafeInteger(relay.port)) throw deviceError("out-of-step", "a deputy that is not its key's");
  if (!made0) {
    taking.made = { deputy: { dap_id: dep.dap_id, public_key: dep.public_key }, relay: { host: relay.host, port: relay.port } };
    await storage.put("taking", await K.keepSeal(keep, taking));
  }
  // 5: the owner's records.
  const ownerBox = await carried.get("box");
  await storage.put("owner_box", { public_key: ownerBox.public_key, wrapped: ownerBox.wrapped, key: ownerBox.key });
  await storage.put("device_identity", newDevice);
  await storage.put("box", newBox);
  const oldVault = await carried.get("vault");
  const at = S.formatTime(now());
  const vkey = await K.unwrapVaultKey(wrap, vaultWrapped);
  const olds = (isObject(oldVault) && Array.isArray(oldVault.keys) ? oldVault.keys : []).map((k) => Object.assign({}, k, { replaced_at: k.replaced_at || at })).slice(0, S.SIGNER_KEYS - 1);
  await storage.put("vault", { serial: null, boxSha: null, keys: [{ wrapped: vaultWrapped, key: vkey, vault_id: toHex(await S.vaultIdWith(vkey)), replaced_at: null }].concat(olds) });
  await storage.put("card", { card: fromBase64(taking.card), serial: taking.serial });
  await storage.put("deputy", { dap_id: dep.dap_id, public_key: dep.public_key, relay: { host: String(relay.host).toLowerCase(), port: relay.port } });
  // The heads as the device held them: written again under the new vault key at the first turn, with `replaces` null.
  const lists = await carried.get("lists");
  const l0 = lists ? await K.keepOpen(keep, lists) : null;
  const hs = {};
  for (const what of ["manifest", "state"]) {
    const h = l0 && isObject(l0.heads) ? l0.heads[what] : null;
    if (isObject(h) && isObject(h.list)) hs[what] = { sha256: null, serial: 0, issued_at: h.issued_at, list: h.list, joined: false, local: true };
  }
  // A take-over carries no friend request (§11.12, 1.12, the successor): they name the old address,
  // which nobody can make a friend any more. How many waited is said once on the new page.
  let requestsLost = 0;
  if (isObject(hs.state)) {
    const l = Object.assign({}, hs.state.list);
    const t = now();
    requestsLost = (Array.isArray(l.requests) ? l.requests : []).filter((r) => isObject(r) && !(Date.parse(r.expires_at) <= t)).length;
    delete l.requests;
    delete l.seen;
    delete l.requests_held;
    hs.state = Object.assign({}, hs.state, { list: l });
  }
  await storage.put("lists", await K.keepSeal(keep, { heads: hs, first: {}, authors: {}, seenDevices: [] }));
  // The keys the device held shut (§10.11: the deputy's list, those it saw listed, the state's), carried
  // into the new owner's state at its first write: a device's shut at the old deputy is not lost by
  // the take-over (second review of 3b-3, 2).
  const shutRec0 = await carried.get("shut");
  const st0 = isObject(hs.state) && isObject(hs.state.list) ? hs.state.list : {};
  const shutOld = [...new Set([].concat(
    isObject(shutRec0) && Array.isArray(shutRec0.deputy) ? shutRec0.deputy.map((r) => (isObject(r) ? r.key : null)) : [],
    isObject(shutRec0) && isObject(shutRec0.seen) ? Object.keys(shutRec0.seen) : [],
    Array.isArray(st0.shut) ? st0.shut : []
  ))].filter((k) => isHex(k, 64)).sort();
  for (const n of ["marks", "mine", "notes", "queue", "shut", "gone", "succession", "of", "always", "invite", "joining", "recovery", "recovery_now", "fetched", "carry"]) await storage.delete(n);
  await storage.put("queue", []);
  await storage.put("owner_state", await K.keepSeal(keep, { rewrite: true, took_over: { old: old.dap_id, old_key: old.public_key, succession: kept.statement, old_card: toBase64(oldCard), shut: shutOld, at: now(), requests_lost: requestsLost } }));
  if (!isHex(await storage.get("install"), 16)) await storage.put("install", randomHex(8));
  await storage.put("owner", { dap_id: fingerprint(identity.public_key), public_key: identity.public_key, wrapped: identity.wrapped, key: identity.privateKey, made_at: now(), took_over: old.dap_id });
  for (const n of ["taking", "taking_device", "taking_box"]) await storage.delete(n);
  const device = identityFromKeys(newDevice.privateKey, newDevice.public_key);
  device.wrapped = newDevice.wrapped;
  return { dap_id: fingerprint(identity.public_key), public_key: identity.public_key, device };
}

/**
 * A take-over the service already made a deputy for and that did not finish writing the owner's
 * records (the tab closed in step 5): the old owner's { dap_id, public_key } it was for, or null.
 * The owner said yes already: the page finishes it with takeOver (which goes on from step 5 with
 * what `taking` kept) before anything else reads the device's records, which step 5 may have
 * begun to replace (review 3b-3, finding 7).
 */
export async function takingMade(storage) {
  const sealed = await storage.get("taking");
  if (!sealed) return null;
  const had = await storage.get("owner");
  if (isObject(had) && isHex(had.public_key, 64)) return null;
  try {
    const { keep } = await pageKeys(storage);
    const taking = await keptKeys.keepOpen(keep, sealed);
    if (!isObject(taking) || !isObject(taking.made)) return null;
    const of = await carriedStorage(storage).get("of");
    if (!isObject(of) || of.dap_id !== taking.old || !isHex(of.public_key, 64)) return null;
    return { dap_id: of.dap_id, public_key: of.public_key };
  } catch (e) {
    return null;
  }
}

/** Whether this page's storage holds an owner (§11.2): its dap_id, or null. */
export async function ownerOf(storage) {
  const o = await storage.get("owner");
  return isObject(o) && isHex(o.public_key, 64) && isKey(o.key) ? { dap_id: fingerprint(o.public_key), public_key: o.public_key } : null;
}

/**
 * The owner's page. `door`: the relay's door for web pages (wss://…); `service`: the cloud
 * service's { dap_id, public_key }, stamped into the page at build (as DAP_SERVICE into the app);
 * `web`: what a pairing code names as the relay (docs/REMOTE.md §2: a host, or a whole address).
 * For tests: `WebSocketImpl`, `openLink`, `listenRelay`, `now`, `limits` (lowered only), `airlock`;
 * `estimate`: the browser's navigator.storage.estimate (null: the browser does not say, §11.12, 3).
 * Gives null when the storage holds no owner.
 */
export async function openOwner({ storage, door, service = null, web = null, WebSocketImpl, openLink = openLinkDefault, listenRelay = listenRelayDefault, now = () => Date.now(), limits: lower = null, airlock, onChange = null, estimate = null } = {}) {
  const rec = await storage.get("owner");
  if (!isObject(rec) || !isHex(rec.public_key, 64) || !isKey(rec.key)) return null;
  const L = ownerLimits(lower);
  const identity = identityFromKeys(rec.key, rec.public_key);
  const owner = { dap_id: fingerprint(rec.public_key), public_key: rec.public_key };
  const tell = () => {
    if (onChange) {
      try {
        onChange();
      } catch (e) {
        /* the page's display */
      }
    }
  };
  // `estimate`: navigator.storage.estimate where the browser has it (owner.js), for the airlock's total (§11.12, 3).
  const opts = { storage, identity, owner, door, role: "owner", WebSocketImpl, openLink, now, limits: lower, onChange: tell, estimate };
  if (airlock) opts.airlock = airlock;
  const core = oneAtATime(createDevice(opts));
  await core.start();

  let invite = (await storage.get("invite")) || null; // { at, status, soon }
  let askedThisOpen = false;
  let lastError = null;

  /* ---- the service (§9.2, §11.2) ---- */

  /** Whether the service is asked now: at the first open, then once a day, or every few minutes for an hour after a friend was added. */
  function mayAsk() {
    if (!askedThisOpen) return true;
    if (!invite) return true;
    const since = now() - invite.at;
    const soon = whole(invite.soon) && now() - invite.soon < L.INVITE_SOON;
    return since >= L.INVITE_AGAIN || (soon && since >= L.INVITE_SOON_EVERY);
  }
  /** One SERVICE_HELLO and `make` (§9.2): the service's answer, or { refused } for its refusal. */
  async function askOnce() {
    const l = await serviceLine({ service, door, identity, WebSocketImpl, openLink, limits: DEVICE_LIMITS });
    try {
      return await l.post("make", {});
    } catch (e) {
      if (e instanceof DeputyNo) {
        invite = e.word === "invite" ? { at: now(), status: e.status, soon: invite && whole(invite.soon) ? invite.soon : null } : null;
        await storage.put("invite", invite);
        tell();
        return { refused: { made: false, status: e.status, word: e.word } };
      }
      throw e;
    } finally {
      l.close();
    }
  }
  /** SERVICE_HELLO and `make` (§9.2): the deputy, or the word it was refused with (403/429 `invite`: *Molnet väntar på en inbjudan* / *på plats*). */
  async function askService() {
    if (!service || !S.isDapId(service.dap_id) || !isHex(service.public_key, 64)) throw deviceError("no-service", "no cloud service is named for this page");
    askedThisOpen = true;
    let made;
    // A session cut on its way (a slow or patchy line) is asked again once, at once, as a turn is (§11.2).
    for (let attempt = 0; ; attempt++) {
      try {
        made = await askOnce();
        break;
      } catch (e) {
        if (attempt > 0 || !e || !LINE_CUTS.has(e.code)) throw e;
      }
    }
    if (made.refused) return made.refused;
    const dep = isObject(made.deputy) ? made.deputy : {};

    const relay = isObject(made.relay) ? made.relay : {};
    if (!isHex(dep.public_key, 64) || dep.dap_id !== fingerprint(dep.public_key) || typeof relay.host !== "string" || !Number.isSafeInteger(relay.port)) throw deviceError("out-of-step", "a deputy that is not its key's");
    await core.setDeputy({ dap_id: dep.dap_id, public_key: dep.public_key, relay: { host: relay.host, port: relay.port } });
    invite = null;
    await storage.put("invite", null);
    tell();
    return { made: true, deputy: dep.dap_id };
  }

  /** One turn: the service while there is no deputy (when it may be asked), then the owner's turn at the deputy (§11.2), then a recovery backup that waits. */
  async function turn() {
    if (!core.view().owner.deputy) {
      if (!mayAsk()) return view();
      const r = await askService();
      if (!r.made) return view();
    }
    try {
      await core.sync();
    } catch (e) {
      // A session cut on its way (a slow or patchy line, §11.2): the turn is tried again once, at
      // once, from what was kept; only a second cut is said on the screen.
      if (!e || !LINE_CUTS.has(e.code)) throw e;
      await core.sync();
    }
    await checkGone();
    // A page that took over (§11.8): the old inbox, on the successor's session with the old deputy.
    try {
      await carryOld();
    } catch (e) {
      lastError = e;
    }
    // A backup that cannot be posted now is posted at a later turn: the turn itself has gone well (§11.7).
    try {
      await postBackup(core.view().owner.recovery_ids);
    } catch (e) {
      lastError = e;
    }
    return view();
  }

  /* ---- the old inbox after a take-over (§11.8) ---- */

  let lastCarry = null;
  /**
   * What friends left at the old deputy, sealed to the old sealing key this page still holds: taken
   * through the old owner's device (carriedStorage) on the successor's session with the old deputy,
   * each file into this page's airlock (sealed there until the owner says yes), at most once a
   * SUCCESSOR_LOOK. Gives { moved, left }, or null when there is nothing to carry.
   */
  async function carryOld() {
    const t = core.tookOver();
    if (!t) return null;
    if (lastCarry !== null && now() - lastCarry < DEVICE_LIMITS_OF.SUCCESSOR_LOOK) return null;
    // Done for good (second review of 3b-3, 8): past the old deputy's ENDED_KEPT_DAYS, or once it has
    // refused this key CARRY_REFUSED looks in a row (the computer came back and its newer card left
    // this phone out, or the old deputy ended). A refusal is no error of the owner's turn.
    const rec = (await storage.get("carry")) || { refused: 0, done: false };
    if (rec.done || (whole(t.at) && now() - t.at > DEVICE_LIMITS_OF.CARRY_DAYS)) return null;
    const cs = carriedStorage(storage);
    const of = await cs.get("of");
    if (!isObject(of) || of.dap_id !== t.old) return null;
    lastCarry = now();
    const old = createDevice({ storage: cs, identity, owner: { dap_id: of.dap_id, public_key: of.public_key }, door, WebSocketImpl, openLink, now, limits: lower, role: "device", airlock: airlock || undefined });
    try {
      const got = await old.carryInbox((x) => core.takeFetched(Object.assign({}, x, { pushed: false })));  // carried, not pushed: never a pause
      if (rec.refused) await storage.put("carry", { refused: 0, done: false });
      return got;
    } catch (e) {
      if (!e || e.code !== "not-owner") throw e;
      const refused = (whole(rec.refused) ? rec.refused : 0) + 1;
      await storage.put("carry", { refused, done: refused >= DEVICE_LIMITS_OF.CARRY_REFUSED });
      return null;
    } finally {
      old.close();
    }
  }
  const DEVICE_LIMITS_OF = deviceLimits(lower);

  /* ---- the recovery code (§11.7) ---- */

  const { keep } = await pageKeys(storage);
  let pendingCode = null; // { code, backup, ask }: shown once, held only in memory until it is typed back
  let backupState = await loadBackup();
  async function loadBackup() {
    const now1 = await storage.get("recovery_now");
    const wait = await storage.get("recovery");
    return { now: now1 ? await keptKeys.keepOpen(keep, now1) : null, waiting: wait ? await keptKeys.keepOpen(keep, wait) : null };
  }

  /**
   * *Gör en återställningskod* (§11.7, Part I §4.4): 16 random bytes R, the backup made from the owner
   * key's and box key's bytes (unwrapped for this moment, then wiped), and the code's 40 characters.
   * Nothing is kept: the code is shown once and the backup waits in memory until two whole groups,
   * picked here, are typed back (confirmCode). R is wiped as soon as the code and the backup are made.
   * Gives { code, groups (eight of five), qr ("DAPREC1-" and the 40), ask: the two groups (1 to 8) to type back }.
   */
  async function makeCode() {
    const ownerRec = await storage.get("owner");
    const boxRec = await storage.get("owner_box");
    if (!isObject(ownerRec) || !isObject(boxRec)) throw deviceError("bad-input", "no owner");
    const { wrap } = await pageKeys(storage);
    const r = random(16);
    const seed = await keptKeys.seedOf(wrap, "Ed25519", ownerRec.wrapped, ["sign"]);
    const boxSeed = await keptKeys.seedOf(wrap, "X25519", boxRec.wrapped, ["deriveBits"]);
    let backup;
    let code;
    try {
      if (toHex(ed25519.getPublicKey(seed)) !== owner.public_key) throw deviceError("crypto", "the owner key does not read back");
      backup = await S.makeRecovery(seed, boxSeed, r, now());
      code = S.recoveryCode(r, owner.dap_id);
    } finally {
      seed.fill(0);
      boxSeed.fill(0);
      r.fill(0);
    }
    const groups = [];
    for (let i = 0; i < 40; i += 5) groups.push(code.slice(i, i + 5));
    const pick = random(2);
    const a = pick[0] % 8;
    let b = pick[1] % 7;
    if (b >= a) b++;
    const ask = [Math.min(a, b) + 1, Math.max(a, b) + 1];
    pendingCode = { code, backup: { rid: backup.rid, box: toBase64(backup.box) }, ask };
    tell();
    return { code, groups, qr: S.RECOVERY_PREFIX + code, ask };
  }

  /**
   * The two groups typed back (§11.7): when both are the code's, the code is taken as noted: the
   * finished backup (never R) is kept sealed in `recovery` until `post recovery` is answered 200, and
   * posted now when the deputy is there. Gives { ok, waiting } (ok false: typed wrong, the code stays
   * shown; waiting true: noted, but not at the deputy yet), and with waiting true also `before` (a
   * code before it holds at the deputy until then) and `cloud` (there is a deputy to post it to).
   */
  async function confirmCode(answers) {
    const p = pendingCode;
    if (!p || !Array.isArray(answers) || answers.length !== 2) return { ok: false };
    const groups = [];
    for (let i = 0; i < 40; i += 5) groups.push(p.code.slice(i, i + 5));
    if (codeText(answers[0]) !== groups[p.ask[0] - 1] || codeText(answers[1]) !== groups[p.ask[1] - 1]) return { ok: false };
    pendingCode = null;
    // Whether a code before this one holds at the deputy until this one is there (what the screen says of it).
    const before = !!((backupState.now && !backupState.now.gone) || (backupState.waiting && backupState.waiting.posted));
    const waiting = { rid: p.backup.rid, box: p.backup.box, old: backupState.now ? backupState.now.rid : backupState.waiting ? backupState.waiting.old : null, posted: false, made_at: now() };
    // A code made while another waited to be posted replaces it: the one before is taken back as well, if it was posted.
    if (backupState.waiting && backupState.waiting.posted && backupState.waiting.rid !== waiting.rid) waiting.also = backupState.waiting.rid;
    backupState.waiting = waiting;
    await storage.put("recovery", await keptKeys.keepSeal(keep, waiting));
    tell();
    try {
      await postBackup();
    } catch (e) {
      lastError = e; // posted at the next turn
    }
    // `waiting`: the new code is not at the deputy yet (no cloud, no line, another install writes);
    // until it is, the backup there (if any) is the one before, and the screen says so (§11.7).
    if (!backupState.waiting) return { ok: true, waiting: false };
    return { ok: true, waiting: true, before, cloud: !!core.view().owner.deputy };
  }
  /** The code shown is let go without being noted: nothing was kept or posted. */
  function cancelCode() {
    pendingCode = null;
    tell();
  }

  /** The id the deputy keeps a backup by, and lists in `get state`: the SHA-256 of the rid's 16 bytes (§11.7). */
  const ridId = async (rid) => toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", fromHex(rid))));

  /**
   * A backup that waits (§11.7) posted: the new one first, then the old one taken back by its rid,
   * and only then is the waiting one forgotten. Only by the install that writes, with a deputy.
   * The deputy keeps at most RECOVERY_KEPT (2): when it is full (a take-back cut on its way left
   * two), every backup but the one before is taken back first, by the id `get state` lists. After
   * the post, every backup the deputy lists but the new one is taken back, by its id: none that
   * this page does not know stays valid. With no backup waiting, a turn takes back every listed
   * backup but this page's own (a page made from a code knows only its own rid, §11.7), and a page
   * whose own is no longer listed (a computer took over with the code, §11.6, or a newer code
   * elsewhere) says so: its code works no more.
   */
  async function postBackup(ids = null) {
    const w = backupState.waiting;
    const v = core.view().owner;
    if (!v.deputy || v.other_install) return false;
    if (!w) {
      // `ids`: what the turn that calls this has just read (never an older list: a code posted since is not in it).
      if (!backupState.now || backupState.now.gone || !Array.isArray(ids)) return false;
      const mine = await ridId(backupState.now.rid);
      if (ids.indexOf(mine) === -1) {
        await markGone();
        return false;
      }
      for (const id of ids) if (id !== mine) await core.postRecovery({ id, box: null });
      return false;
    }
    const kept = await core.recoveryKept();
    const newId = await ridId(w.rid);
    if (!w.posted) {
      if (kept.indexOf(newId) === -1 && kept.length >= RECOVERY_KEPT) {
        const before = typeof w.old === "string" ? await ridId(w.old) : null;
        for (const id of kept) if (id !== before) await core.postRecovery({ id, box: null });
      }
      await core.postRecovery({ rid: w.rid, box: w.box });
      w.posted = true;
      await storage.put("recovery", await keptKeys.keepSeal(keep, w));
    }
    for (const old of [w.old, w.also]) if (typeof old === "string" && old !== w.rid) await core.postRecovery({ rid: old, box: null });
    for (const id of kept) if (id !== newId) await core.postRecovery({ id, box: null });
    backupState = { now: { rid: w.rid, at: w.made_at }, waiting: null };
    if (!(await stillOwner())) return false; // the page left being the owner meanwhile (leaveOwner): nothing of it written again
    await storage.put("recovery_now", await keptKeys.keepSeal(keep, backupState.now));
    await storage.delete("recovery");
    tell();
    return true;
  }
  /** Whether the page is still an owner: leaveOwner (§11.6) may have taken its records while a turn was on its way. */
  async function stillOwner() {
    const o = await storage.get("owner");
    return isObject(o) && isHex(o.public_key, 64);
  }
  /** This page's code is no longer at the deputy (taken back elsewhere): kept as such, so the screen says it works no more. */
  async function markGone() {
    if (!backupState.now || backupState.now.gone) return;
    backupState.now = Object.assign({}, backupState.now, { gone: true });
    if (!(await stillOwner())) return;
    await storage.put("recovery_now", await keptKeys.keepSeal(keep, backupState.now));
    tell();
  }
  /** After a turn that found another install writing (§5.1): whether this page's code is still at the deputy. */
  async function checkGone() {
    const v = core.view().owner;
    const ids = v.recovery_ids;
    if (!v.other_install || !backupState.now || backupState.now.gone || !Array.isArray(ids) || backupState.waiting) return;
    if (ids.indexOf(await ridId(backupState.now.rid)) === -1) await markGone();
  }

  /* ---- a computer joining (§11.6, *A computer later*) ---- */

  /** *Koppla till en dator*: the page waits to be paired to the computer as a remote; it is the owner until the computer's card names it. */
  async function join(on) {
    if (on === false) await storage.delete("joining");
    else await storage.put("joining", { at: now() });
    tell();
  }

  /* ---- a tablet paired to the page (§11.6, docs/REMOTE.md §2 the other way round) ---- */

  let pairing = null; // { token, code, expires, used, listen, ask, timer }
  const reply = (link, id, status, body) => {
    const bytes = enc.encode(JSON.stringify(body));
    link.send(JSON.stringify({ id, status, bytes: bytes.length }));
    for (let o = 0; o < bytes.length; o += 60000) link.sendChunk(bytes.subarray(o, o + 60000));
  };
  function endPairing(why) {
    const p = pairing;
    if (!p) return;
    pairing = null;
    clearTimeout(p.timer);
    if (p.listen) p.listen.close();
    if (p.ask && p.ask.settle) p.ask.settle(why === "declined" ? false : null);
    tell();
  }

  /**
   * *Lägg till en surfplatta* (§11.6): a pairing code (docs/REMOTE.md §2: this page's key, a token,
   * the relay), and the page registered with the relay while it waits. Only with a deputy: the
   * tablet works with the deputy, never with the page. Gives { code, expires_at }.
   */
  async function pair({ via = null } = {}) {
    const v = core.view();
    if (!v.owner.deputy || v.owner.other_install) throw deviceError("no-deputy", "a tablet is paired once the cloud is made");
    if (v.owner.devices.length >= S.SIGNER_DEVICES) throw deviceError("full", "three devices already");
    endPairing("replaced");
    const token = random(16);
    const where = typeof web === "string" && web ? web : door;
    const code = "https://dapshare.app/beta/remote/#1." + b64url(fromHex(owner.public_key)) + "." + b64url(token) + "." + encodeURIComponent(where);
    const p = { token: b64url(token), code, expires: now() + L.PAIR_TOKEN, used: false, listen: null, ask: null, timer: null };
    pairing = p;
    p.timer = unref(setTimeout(() => (pairing === p && !p.ask ? endPairing("expired") : null), L.PAIR_TOKEN));
    try {
      // `via`: the meeting window's registration, which hands this pairing a tablet's OWNER_HELLO
      // (`pairingLine`); one registration for the owner's address at a time (docs/CLOUD.md §11.3).
      p.listen = via ? await via() : await listenRelay({ relay: door, identity, WebSocketImpl, onIncoming: (channel) => incoming(p, channel) });
    } catch (e) {
      if (pairing === p) endPairing("unreachable");
      throw e;
    }
    if (pairing !== p) {
      p.listen.close();
      throw deviceError("cancelled", "stopped");
    }
    p.listen.onClose(() => {
      if (pairing === p && !p.ask) endPairing("unreachable");
    });
    tell();
    return { code, expires_at: Math.floor(p.expires / 1000) };
  }

  async function incoming(p, channel) {
    let link;
    try {
      link = await openLink({ relay: door, accept: channel, dap_id: null, identity, timeoutMs: 20000, WebSocketImpl });
    } catch (e) {
      return;
    }
    try {
      await serve(p, link);
    } catch (e) {
      lastError = e;
    } finally {
      link.close();
    }
  }

  /** A tablet's line handed over by the meeting window's agent, its OWNER_HELLO already read: true when a pairing waits and took it. */
  async function pairingLine(link, firstLine) {
    const p = pairing;
    if (!p || p.used) return false;
    await serve(p, link, firstLine);
    return true;
  }

  /** One tablet's line: OWNER_HELLO with the token, the four digits, the owner's yes, OWNER_OK, then `get device` (§10.3). */
  async function serve(p, link, firstLine = null) {
    const hello = parse(firstLine !== null ? firstLine : await link.read(30000));
    if (!hello || hello.type !== "OWNER_HELLO" || hello.v !== 1) return;
    const peer = link.peer;
    // The token: this pairing's, not used, in time; used up by this attempt whatever comes next (docs/REMOTE.md §2).
    if (pairing !== p || p.used || typeof hello.token !== "string" || hello.token !== p.token || now() > p.expires || peer.public_key === owner.public_key) {
      link.send(JSON.stringify({ type: "OWNER_NO", v: 1, reason: "unknown" }));
      return;
    }
    p.used = true;
    if (core.view().owner.devices.length >= S.SIGNER_DEVICES) {
      link.send(JSON.stringify({ type: "OWNER_NO", v: 1, reason: "full" }));
      return endPairing("full");
    }
    const digits = pairingDigits(link.channelBinding);
    link.send(JSON.stringify({ type: "OWNER_PAIRING", v: 1, digits }));
    const name = String(typeof hello.name === "string" ? hello.name : "").trim().slice(0, 40) || "Telefon";
    const platform = typeof hello.platform === "string" ? hello.platform : null;
    let settle;
    const answered = new Promise((r) => {
      settle = r;
    });
    p.ask = { id: randomHex(8), name, digits, platform, settle };
    tell();
    // A tablet that goes away before the answer is no longer asked about (docs/REMOTE.md §2). (What it
    // says meanwhile is read after the answer: a line that is not the answer's `get device` ends it.)
    const left = new Promise((r) => link.onClose(() => r("left")));
    const late = new Promise((r) => unref(setTimeout(() => r("expired"), L.PAIR_ANSWER)));
    const yes = await Promise.race([answered, left, late]);
    if (yes !== true) {
      if (yes === false) link.send(JSON.stringify({ type: "OWNER_NO", v: 1, reason: "declined" }));
      else if (yes === "expired") link.send(JSON.stringify({ type: "OWNER_NO", v: 1, reason: "expired" }));
      return endPairing(yes === false ? "declined" : "expired");
    }
    await core.addDevice({ public_key: peer.public_key, box_key: isHex(hello.box_key, 64) ? hello.box_key : null, name, platform });
    const meName = core.view().screen ? core.view().screen.me_name : "";
    link.send(JSON.stringify({ type: "OWNER_OK", v: 1, name: meName || "DAP-Share" }));
    p.ask = null;
    tell();
    // What the tablet asks on this line: `get device` only (§10.3); it is a device from then on, always.
    for (;;) {
      const line = await link.read(60000).catch(() => null);
      if (line === null) break;
      const q = parse(line);
      if (!q || !Number.isSafeInteger(q.id)) break;
      if (q.get === "device") {
        const a = await core.deviceAnswer(peer.public_key, { can: q.can, why: q.why, platform: q.platform });
        if (!a) reply(link, q.id, 403, { error: "unknown" });
        else reply(link, q.id, 200, a);
      } else if (typeof q.get === "string") reply(link, q.id, 200, {});
      else {
        // A post carries its body as chunks: read and left (nothing is done here).
        const n = Number.isSafeInteger(q.bytes) ? q.bytes : 0;
        for (let got = 0; got < n; ) {
          const c = await link.readBytes(30000).catch(() => null);
          if (!c) break;
          got += c.length;
        }
        reply(link, q.id, 403, { error: "bara på telefonen som äger DAP-Share" });
      }
    }
    endPairing("done");
  }

  /** The owner's answer to the tablet that waits (§11.6): yes or no. */
  function answer(yes) {
    if (!pairing || !pairing.ask || !pairing.ask.settle) return false;
    const s = pairing.ask.settle;
    pairing.ask.settle = null;
    s(yes === true);
    return true;
  }

  /** What the screen shows of the owner's page (§11.2, §11.6): the cloud's line, the address, the devices, a pairing, when to open again. */
  function view() {
    const v = core.view();
    const o = v.owner;
    let openBefore = null;
    if (o.grants_end) openBefore = o.grants_end;
    return {
      dap_id: owner.dap_id,
      deputy: o.deputy,
      invite: invite ? invite.status : null,
      other_install: o.other_install,
      devices: o.devices,
      pairing: pairing ? { code: pairing.ask ? null : pairing.code, expires_at: Math.floor(pairing.expires / 1000), ask: pairing.ask ? { id: pairing.ask.id, name: pairing.ask.name, digits: pairing.ask.digits, platform: pairing.ask.platform } : null } : null,
      open_before: openBefore,
      warn: !!(openBefore && S.parseTime(openBefore) - now() <= 30 * DAY - L.GRANTS_WARN),
      live: o.live,
      // The recovery code (§11.7): whether a backup is at the deputy, one waits to be posted, a code is shown now.
      // `gone`: this page's code is not at the deputy any more (a computer took over with it, §11.6, or a newer code elsewhere).
      recovery: { kept: !!backupState.now && !backupState.now.gone, waiting: !!backupState.waiting, at: backupState.now ? backupState.now.at : null, showing: !!pendingCode, gone: !!(backupState.now && backupState.now.gone) },
      recovered: rec.recovered === true,
      recovered_at: o.recovered_at,
      took_over: o.took_over,
    };
  }

  return {
    core,
    owner,
    identity,
    storage,
    turn,
    askService,
    mayAsk,
    pair,
    pairingLine,
    answer,
    cancel: () => endPairing("cancelled"),
    view,
    lastError: () => lastError,
    /** A friend added: the service is asked again soon (§11.2: INVITE_SOON after a friend was added). */
    async addFriend(f) {
      await core.addFriend(f);
      if (invite) {
        invite.soon = now();
        await storage.put("invite", invite);
      }
    },
    removeDevice: (key) => core.removeDevice(key),
    makeCode,
    confirmCode,
    cancelCode,
    postBackup,
    join,
    stop() {
      endPairing("stopped");
      core.close();
    },
    limits: L,
  };
}

const whole = (v) => Number.isSafeInteger(v) && v >= 0;
/** The recovery backups the deputy keeps for one owner (deputy.js RECOVERY_KEPT, §11.7). */
const RECOVERY_KEPT = 2;
/** A line's own words for a session that ended on its way (link.js): a turn is tried again once. */
const LINE_CUTS = new Set(["closed", "timeout", "unsent", "bad-line"]);

/** What the owner's core does, one at a time: a turn, a press and a tablet's `get device` never write over each other's heads, cards and grants. */
const SERIAL = ["sync", "add", "resume", "flushHeads", "cancel", "remove", "decide", "check", "letIn", "discard", "fetchEntry", "setDayBytes", "again", "addFriend", "addDevice", "deviceAnswer", "removeDevice", "ownerSet", "setDeputy", "postRecovery", "recoveryKept", "takeFetched", "letInFetched", "discardFetched", "takeFriendCard", "ownerContact", "setFriendGrant", "heldFriendCard", "succeedFriend", "setStrangers"];
function oneAtATime(core) {
  let chain = Promise.resolve();
  let waiting = 0;
  const out = Object.create(core);
  for (const name of SERIAL) {
    if (typeof core[name] !== "function") continue;
    out[name] = (...args) => {
      waiting++;
      const run = chain.then(() => core[name](...args));
      chain = run.then(
        () => undefined,
        () => undefined
      );
      return run.finally(() => {
        waiting--;
      });
    };
  }
  out.waiting = () => waiting;
  return out;
}
