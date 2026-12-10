/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * The owner's phone or tablet as a device of the cloud (docs/CLOUD.md §10): everything a device
 * does that is not the page's own markup. No DOM: its storage is given to it (§10.4), so that Node
 * runs it on a store in memory against the real deputy and the real Python agent, and the page on
 * IndexedDB and the browser's private files. The document is the specification and this file must
 * match it.
 *
 *   const device = createDevice({ storage, identity, owner, door });
 *   await device.start();                      // the keys it keeps, and what it held before
 *   remote: createRemote({ ..., hello: device.helloFields })      // box_key and platform (§10.2)
 *   await device.takeDevice(await remote.ask("GET", "device", device.deviceFields()))   // §10.3
 *   await device.sync();                       // a session with the deputy (§10.5, §10.6)
 *   await device.add({ name, place, data });   // §10.7
 *   await device.remove(id);  await device.decide(kind, members);  await device.shut(key);
 *   device.view();                             // what the screen shows
 *
 * `storage` is { get(name), put(name, value), delete(name), list(prefix), file(name) }, each giving
 * a promise; `file(name)` gives { size(), read(at, n), append(bytes), write(bytes), remove() } for
 * bytes (OPFS in the page). What is kept, and how (§10.4):
 *
 *   wrap, keep    an AES-KW and an AES-GCM CryptoKey, extractable false: every key that is kept as
 *                 bytes is wrapped by `wrap`; everything else that must not lie in clear is sealed
 *                 with `keep`
 *   box           the box key: { public_key, wrapped, key } (key an X25519 CryptoKey)
 *   install       16 hex
 *   vault         { serial, box, keys: [{ wrapped, key (an HKDF CryptoKey), vault_id, replaced_at }] }
 *   card          { card (the signed bytes), serial }
 *   deputy        the deputy the newest card names, and its door
 *   marks, lists, mine, notes   sealed with `keep` (a mark's statement and a list hold file keys)
 *   queue, shut   JSON with no key in it
 *   files         sealing/<job>.part and sealing/<job>.json (§10.7), held/<slot>.sealed and
 *                 held/<slot> (§10.10)
 *
 * Nothing here trusts the deputy: what it says is used only when it is signed or vault-sealed, or
 * to narrow (§5.3). A device decides only what the owner pressed, opens what it fetched only after
 * the checks the computer makes, and runs nothing it received.
 *
 * No optional chaining, no ??, no private fields: this module also loads on an older WebKit.
 */
import { openLink as openLinkDefault, DEPUTY_CHUNK, MAX_QUEUED } from "./link.js";
import { toHex, fromHex, toBase64, fromBase64, fingerprint, identityFromKeys } from "./noise.js";
import { sha256, ed25519 } from "../vendor/noble.js";
import * as S from "./seal.js";
import { grantItems, grantSerial, GRANT_ITEMS_MAX } from "./grants.js";
import { effectiveState, shutSet, decisionWhat, readDecisionDocument, readDecision, decisionBytes, decisionPlan, waitingRequests, stateLevelDown, DECISION_KINDS, DECISION_MAX, PENDING_WIDE, MAX_FRIEND_REQUESTS } from "./decisions.js";
import { letIn as letInRule, friendLevel, effectiveLevel, levelsKnown as levelsKnownIn, LEVEL_DEFAULT } from "./levels.js";
import * as airlockDefault from "./airlock.js";
import { screenProjects, projectEntries, keepPlan, PAGE_PROJECT_MAX, PAGE_PROJECTS_MAX } from "./projects-core.js";

const MiB = 1024 * 1024;
const DAY = 24 * 3600 * 1000;
/** The state list's sealed content is a whole number of these (review 3b-4, finding 2; = dap_cloud.STATE_PAD). */
export const STATE_PAD = 65536;
/** The zero bytes after a state list of n bytes: up to the next whole STATE_PAD (within Part I §3.1's n/8 + 65536). */
export const statePadding = (n) => (STATE_PAD - (n % STATE_PAD)) % STATE_PAD;
/** A device's decision document's body is padded to a whole number of these (review 3b-4). */
export const DECISION_PAD = 16384;
const decisionPadding = (n) => (DECISION_PAD - (n % DECISION_PAD)) % DECISION_PAD;
const CARRIED_KEYS_MAX = 64; // §10.9 `carried_keys`: the keys that wrote what take-overs carried (§11.8)

/** The numbers of docs/CLOUD.md §11.9 and those of Part II a device keeps to; clocks in ms but SERIAL_AHEAD_MAX (s). */
export const LIMITS = Object.freeze({
  DEVICE_RETRY: 30000,
  DEVICE_SETTLE: 120000,
  PAGE_LINES: 3,
  PAGE_ROWS: 32,
  PAGE_INBOX_EVERY: 120000,
  PAGE_HEAD_EVERY: 30000,
  PAGE_FILE_MAX: 200 * MiB,
  // Build step 5 (docs/AGENTS.md §3.8): what a phone keeps of the project files it opened.
  PAGE_PROJECT_MAX,
  PAGE_PROJECTS_MAX,
  PAGE_REVIEW_MAX: 50 * MiB,
  // The owner's page's airlock for what friends and strangers offer (the agents' QUOTAS and expiry, dap_share.can_receive, sweep):
  PAGE_HELD_ITEMS: 20, // files waiting from one sender
  PAGE_HELD_SENDER: 200 * MiB, // bytes waiting from one sender
  // Bytes waiting in all (part 3b-4, docs/CLOUD.md §11.12, 3): the smaller of PAGE_HELD_MAX and half the
  // `quota` navigator.storage.estimate() gives; PAGE_HELD_FLOOR when the browser does not say. Below
  // twice PAGE_HELD_SENDER, one sender's share is half of it. A file is taken only while the reading's
  // `usage` and it stay within `quota` less the larger of PAGE_HELD_RESERVE and a tenth of `quota`.
  PAGE_HELD_MAX: 1024 * MiB,
  PAGE_HELD_FLOOR: 100 * MiB,
  PAGE_HELD_RESERVE: 64 * MiB,
  ESTIMATE_FRESH: 60000, // a reading older than this is taken again before a file is taken
  ESTIMATE_WAIT: 5000, // a reading that has not answered by then: the browser does not say
  PAGE_HELD_DAYS: 7 * DAY, // a file not let in by then is deleted
  PAGE_AUTO_FETCH: 5 * MiB,
  PAGE_DAY_NOTES: 500,
  PAGE_DAY_BYTES: 200 * MiB,
  PAGE_DAY_BYTES_MAX: 2048 * MiB,
  KEEP_BEFORE_END: 7 * DAY,
  GRANT_RENEW_DAYS: 7 * DAY,
  GRANT_DAYS: 30 * DAY,
  GRANT_ITEMS_MAX: GRANT_ITEMS_MAX,
  SERIAL_AHEAD_MAX: 2592000,
  NOTE_DAYS: 30 * DAY,
  NOTE_MAX: 8192,
  NOTE_AHEAD: 48 * 3600 * 1000,
  // A friend request (§7): its statement at most REQUEST_MAX, its life at most REQUEST_DAYS.
  REQUEST_MAX: 2048,
  REQUEST_DAYS: 30 * DAY,
  HEAD_MAX: MiB + 64,
  LIST_MAX: 64 * MiB,
  ANSWER_WAIT: 30000,
  SILENCE: 120000,
  FETCH_TRIES: 3,
  ACK_EVERY: 16,
  BODY_MAX: 256 * 1024,
  ANSWER_MAX: 8 * MiB,
  // The owner's page (§11): a card signed again once it is this old, an old vault key kept this
  // long, a subject's last change remembered this long (§4.1, §4.3, §10.9).
  CARD_RENEW: DAY,
  VAULT_KEY_KEPT: 120 * DAY,
  SUBJECTS_KEPT: 120 * DAY,
  // A successor (§11.8): the old owner's newest card ran out this long ago, a knock for it found no
  // newer card within this, and the page that holds a succession knocks at most this often.
  SUCCESSOR_WAIT: S.SUCCESSOR_WAIT,
  SUCCESSOR_ASKED: S.SUCCESSOR_ASKED,
  SUCCESSOR_LOOK: 3600 * 1000,
  // After a take-over (§11.8): the old inbox is looked at no longer than the old deputy serves the
  // successor (its ENDED_KEPT_DAYS), and no more once it has refused this key CARRY_REFUSED looks in a row.
  CARRY_DAYS: 90 * DAY,
  CARRY_REFUSED: 3,
});

/** The limits a test gives (window.DAP_DEVICE_LIMITS in the page), which may only lower a value (§10.4). */
export function deviceLimits(lower) {
  const out = Object.assign({}, LIMITS);
  if (lower && typeof lower === "object") {
    for (const k of Object.keys(LIMITS)) {
      const v = lower[k];
      if (typeof v === "number" && Number.isFinite(v) && v >= 0 && v < LIMITS[k]) out[k] = v;
    }
  }
  return Object.freeze(out);
}

/** An Error of this module: `code` says what happened, in one word. */
export function deviceError(code, message, more) {
  const e = new Error(message || code);
  e.code = code;
  e.device = true;
  if (more) Object.assign(e, more);
  return e;
}

/** A refusal of the deputy (§5.2): its status and its one word, and the body `stale` carries. */
export class DeputyNo extends Error {
  constructor(status, word, body, what) {
    super("deputy: " + status + " " + word + (what ? " (" + what + ")" : ""));
    this.status = status;
    this.word = word;
    this.body = body === undefined ? null : body;
  }
}

/* --------------------------------- bytes -------------------------------- */

const enc = new TextEncoder();
const dec = new TextDecoder("utf-8", { fatal: true });
const subtle = () => crypto.subtle;
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const randomHex = (n) => toHex(random(n));
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isHex = (v, n) => typeof v === "string" && v.length === n && /^[0-9a-f]+$/.test(v);
const isKey = (v) => typeof CryptoKey !== "undefined" && v instanceof CryptoKey;
const whole = (v) => Number.isSafeInteger(v) && v >= 0;
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const shaHex = (b) => toHex(sha256(b));
function join(parts) {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
const asBytes = (v) => (v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : null);
const parse = (text) => {
  try {
    const v = JSON.parse(text);
    return isObject(v) ? v : null;
  } catch (e) {
    return null;
  }
};
const plain = (v) => JSON.parse(JSON.stringify(v)); // a copy with ordinary objects (readBody gives none with a prototype)

/* ------------------------------ kept keys (§10.4) ------------------------------ */

const PKCS8 = { X25519: fromHex("302e020100300506032b656e04220420"), Ed25519: fromHex("302e020100300506032b657004220420") };

/** `wrap` and `keep`, made once and kept as CryptoKeys that cannot be read out. */
export async function pageKeys(storage) {
  let wrap = await storage.get("wrap");
  let keep = await storage.get("keep");
  if (!isKey(wrap) || !isKey(keep)) {
    wrap = await subtle().generateKey({ name: "AES-KW", length: 256 }, false, ["wrapKey", "unwrapKey"]);
    keep = await subtle().generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    await storage.put("wrap", wrap);
    await storage.put("keep", keep);
  }
  return { wrap, keep };
}

/** 32 bytes wrapped by `wrap` (AES-KW, RFC 3394): what is kept of a vault key or a file key. */
async function wrapRaw(wrap, raw) {
  const tmp = await subtle().importKey("raw", raw, { name: "AES-GCM" }, true, ["encrypt"]);
  return new Uint8Array(await subtle().wrapKey("raw", tmp, wrap, "AES-KW"));
}
/** A vault key taken into WebCrypto as an HKDF key that cannot be read out. */
const unwrapVaultKey = (wrap, wrapped) => subtle().unwrapKey("raw", wrapped, wrap, "AES-KW", { name: "HKDF" }, false, ["deriveBits"]);
/** A file key back as its bytes, for the stream cipher (it is used, never kept, in clear). */
async function unwrapFileKey(wrap, wrapped) {
  const k = await subtle().unwrapKey("raw", wrapped, wrap, "AES-KW", { name: "AES-GCM" }, true, ["encrypt"]);
  return new Uint8Array(await subtle().exportKey("raw", k));
}
/** A private key of `alg` (X25519, Ed25519) from its 32-byte seed: wrapped, and as a CryptoKey that cannot be read out. */
async function wrapPrivate(wrap, alg, seed, usages) {
  const tmp = await subtle().importKey("pkcs8", join([PKCS8[alg], seed]), { name: alg }, true, usages);
  const wrapped = new Uint8Array(await subtle().wrapKey("pkcs8", tmp, wrap, "AES-KW"));
  return { wrapped, key: await unwrapPrivate(wrap, alg, wrapped, usages) };
}
const unwrapPrivate = (wrap, alg, wrapped, usages) => subtle().unwrapKey("pkcs8", wrapped, wrap, "AES-KW", { name: alg }, false, usages);
/**
 * A private key's 32 bytes back from what `wrap` keeps of it, for the one moment a recovery backup
 * is made (§10.4, §11.7: unwrapped for that moment only; the caller wipes them).
 */
async function seedOf(wrap, alg, wrapped, usages) {
  const k = await subtle().unwrapKey("pkcs8", wrapped, wrap, "AES-KW", { name: alg }, true, usages);
  const der = new Uint8Array(await subtle().exportKey("pkcs8", k));
  const head = PKCS8[alg];
  // RFC 8410's form: the 16 bytes before the key are always these; a longer form carries more after it.
  if (der.length < 48 || head.some((b, i) => der[i] !== b)) throw deviceError("crypto", "a key this page cannot read back");
  const out = der.slice(16, 48);
  der.fill(0);
  return out;
}

/** What is not a key but must not lie in clear, sealed with `keep` (AES-GCM, a fresh nonce each time). */
async function keepSeal(keep, value) {
  const iv = random(12);
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv }, keep, enc.encode(JSON.stringify(value))));
  return join([iv, ct]);
}
async function keepOpen(keep, sealed) {
  const b = asBytes(sealed);
  if (!b || b.length < 28) return null;
  try {
    return JSON.parse(dec.decode(new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: b.subarray(0, 12) }, keep, b.subarray(12)))));
  } catch (e) {
    return null;
  }
}

/**
 * A device's own Ed25519 key made by this version (§10.2, §10.4): its seed wrapped by `wrap` (in
 * `wrapped`, which the remote's store keeps beside the CryptoKey), and the CryptoKey made from it.
 * Gives an identity as noise.js makes them, for createRemote's `createIdentity`.
 */
export async function makeDeviceIdentity(storage) {
  const { wrap } = await pageKeys(storage);
  const seed = random(32);
  const public_key = toHex(ed25519.getPublicKey(seed));
  const { wrapped, key } = await wrapPrivate(wrap, "Ed25519", seed, ["sign"]);
  seed.fill(0);
  const id = identityFromKeys(key, public_key);
  id.wrapped = wrapped;
  return id;
}

/* ------------------------------ a deputy session (§5.1, §5.2) ------------------------------ */

/**
 * One secure session to the deputy: DEPUTY_OWNER, its DEPUTY_OK (in `hello`), and the framing of
 * §5.2, one thing at a time. Anything out of step ends it; a refusal is a DeputyNo.
 */
async function deputyLine({ deputy, door, identity, install, WebSocketImpl, openLink, limits, onSent, first = null, ok = "DEPUTY_OK", link: given = null }) {
  const link = given || (await openLink({ relay: door, dap_id: deputy.dap_id, public_key: deputy.public_key, identity, timeoutMs: 20000, WebSocketImpl, deputy: true, chunk: DEPUTY_CHUNK }));
  link.send(JSON.stringify(first || { type: "DEPUTY_OWNER", v: 1, install }));
  const hello = parse(await link.read(20000).catch(() => null));
  if (!hello || hello.type !== ok || hello.v !== 1) {
    link.close();
    throw deviceError("not-owner", "the deputy does not take this device");
  }
  let ids = 0;
  let turn = Promise.resolve();
  const one = (fn) => {
    const run = turn.then(fn);
    turn = run.catch(() => {});
    return run;
  };
  const broken = (why) => {
    link.close();
    return deviceError("out-of-step", why);
  };
  async function headLine(ms) {
    const text = await link.read(ms);
    if (text === null) throw deviceError("closed", "the session ended");
    const v = parse(text);
    // A deputy never sends a `wait` line (§5.2): one that does is out of step.
    if (!v || own(v, "wait")) throw broken("not a head line of §5.2");
    return v;
  }
  async function readBody(n) {
    if (!whole(n) || n > limits.ANSWER_MAX) throw broken("an answer of impossible length");
    const all = new Uint8Array(n);
    let got = 0;
    while (got < n) {
      const c = await link.readBytes(limits.ANSWER_WAIT);
      if (c === null) throw deviceError("closed", "the session ended in an answer");
      if (!c.length || got + c.length > n) throw broken("an answer that does not keep to its length");
      all.set(c, got);
      got += c.length;
    }
    try {
      return JSON.parse(dec.decode(all));
    } catch (e) {
      throw broken("an answer that is not JSON");
    }
  }
  async function answer(id, what) {
    const h = await headLine(limits.ANSWER_WAIT);
    if (h.id !== id || !Number.isInteger(h.status)) throw broken("not the answer to what was asked");
    const body = h.bytes ? await readBody(h.bytes) : undefined;
    if (h.status !== 200) throw new DeputyNo(h.status, typeof h.word === "string" ? h.word : "", body, what);
    return body === undefined ? {} : body;
  }
  const line = {
    hello,
    get closed() {
      return link.closed;
    },
    close: () => link.close(),
    /** A `get` (§5.2): its fields are text fields of the head line. */
    get(name, fields) {
      return one(async () => {
        const id = ++ids;
        const head = { id, get: name };
        for (const k of Object.keys(fields || {})) if (fields[k] !== undefined && fields[k] !== null) head[k] = String(fields[k]);
        link.send(JSON.stringify(head));
        return answer(id, "get " + name);
      });
    },
    /** A `post` with `once` (§5.2): the same press asked again on a new session is not done again. */
    post(name, body, once) {
      return one(async () => {
        const id = ++ids;
        const data = enc.encode(JSON.stringify(body || {}));
        if (data.length > limits.BODY_MAX) throw deviceError("too-big", "a post may carry at most 256 kB");
        link.send(JSON.stringify({ id, post: name, once: once || randomHex(12), bytes: data.length }));
        for (let o = 0; o < data.length; o += DEPUTY_CHUNK) link.sendChunk(data.subarray(o, o + DEPUTY_CHUNK));
        return answer(id, "post " + name);
      });
    },
    /**
     * A file get (§5.2) from byte `from`, each chunk handed to `sink(bytes, at)` (which may answer
     * later), with an ack every ACK_EVERY chunks, every 10 s and at the end. `max`: the longest the
     * file may be; more is out of step. Gives its size.
     */
    fileGet(fields, sink, { from = 0, max = null } = {}) {
      return one(async () => {
        const id = ++ids;
        const head = { id, file: "get" };
        Object.assign(head, fields);
        if (fields.kind === "blob") head.from = from;
        link.send(JSON.stringify(head));
        const h = await headLine(limits.ANSWER_WAIT);
        if (h.id !== id) throw broken("not the answer to what was asked");
        if (h.status !== 200) throw new DeputyNo(h.status, typeof h.word === "string" ? h.word : "", null, "file get " + fields.kind);
        const start = fields.kind === "blob" ? from : 0;
        if (!whole(h.size) || h.from !== start || h.size < start || (max !== null && h.size > max)) throw broken("a size the get cannot have");
        let at = start;
        let chunks = 0;
        let acked = Date.now();
        while (at < h.size) {
          const c = await link.readBytes(limits.SILENCE);
          if (c === null) throw deviceError("cut", "the file was cut", { at });
          if (!c.length || at + c.length > h.size) throw broken("more than was said");
          await sink(c, at);
          at += c.length;
          chunks++;
          if (chunks % limits.ACK_EVERY === 0 || at === h.size || Date.now() - acked >= 10000) {
            link.send(JSON.stringify({ ack: at }));
            acked = Date.now();
          }
        }
        if (h.size === start) link.send(JSON.stringify({ ack: at }));
        const done = await headLine(limits.SILENCE);
        if (done.done !== true) throw broken("no done");
        return h.size;
      });
    },
    /**
     * A file put (§5.2): told `have`, sends from there (`readAt(at, n)` gives the bytes), then
     * `got` (only when bytes were sent) and `commit`. Gives `have`, what the deputy held already.
     */
    filePut(fields, size, readAt) {
      return one(async () => {
        const id = ++ids;
        const head = { id, file: "put", size };
        Object.assign(head, fields);
        link.send(JSON.stringify(head));
        const h = await headLine(limits.ANSWER_WAIT);
        if (h.id !== id) throw broken("not the answer to what was asked");
        if (h.status !== 200) throw new DeputyNo(h.status, typeof h.word === "string" ? h.word : "", null, "file put " + fields.kind);
        if (!whole(h.have) || h.have > size) throw broken("a have the put cannot have");
        const have = h.have;
        if (have < size) {
          // A Blob-like view of the bytes from `have`, which link.js reads a slice at a time.
          const view = {
            size: size - have,
            slice: (a, b) => ({ arrayBuffer: () => readAt(have + a, Math.min(b, size - have) - a).then((x) => x.slice().buffer) }),
            arrayBuffer: () => readAt(have, size - have).then((x) => x.slice().buffer),
          };
          // What has left the phone is not what the deputy holds (a network's buffers take a file at
          // once on a slow line): the progress stops short of the end until the deputy says `got`.
          await link.sendBytes(view, { stallMs: limits.SILENCE, onProgress: onSent ? (n) => onSent(Math.min(have + n, size - 1), size) : null });
          const got = await headLine(limits.SILENCE);
          if (got.id !== id) throw broken("not the answer to what was asked");
          if (own(got, "status") && got.status !== 200) throw new DeputyNo(got.status, typeof got.word === "string" ? got.word : "");
          if (got.got !== size) throw broken("got another length");
        }
        link.send(JSON.stringify({ commit: true }));
        const last = await headLine(limits.SILENCE);
        if (last.id !== id) throw broken("not the answer to what was asked");
        if (last.status !== 200) throw new DeputyNo(last.status, typeof last.word === "string" ? last.word : "");
        if (onSent) onSent(size, size); // the whole file is at the deputy
        return have;
      });
    },
  };
  return line;
}

/**
 * A session to the cloud service (§9.2): SERVICE_HELLO and its SERVICE_OK, then the framing of
 * §5.2, as a deputy's. For the owner's page asking for a deputy (§11.2, owner-core.js).
 */
export function serviceLine({ service, door, identity, WebSocketImpl, openLink = openLinkDefault, limits = LIMITS }) {
  return deputyLine({ deputy: service, door, identity, install: null, WebSocketImpl, openLink, limits, first: { type: "SERVICE_HELLO", v: 1 }, ok: "SERVICE_OK" });
}

/**
 * A friend's session at the deputy of one of the owner's friends (§6.3), on a line a knock with
 * `deputy` opened (link.js `orDeputy`, `viaDeputy`): DEPUTY_HELLO with the page's own card as its
 * first line, then the framing of §5.2. `line.hello` is the deputy's DEPUTY_OK, whoever the page is
 * to it (a stranger is given one too, and the session ends). For the owner's page (agent-friends.js).
 */
export function friendLine({ link, card = null, limits = LIMITS }) {
  const first = { type: "DEPUTY_HELLO", v: 1 };
  if (card) first.card = toBase64(card);
  return deputyLine({ link, first, ok: "DEPUTY_OK", limits });
}

/** What the owner's page uses of the kept keys (owner-core.js, §11.2): the same wrapping as a device's (§10.4). */
export const keptKeys = Object.freeze({ wrapRaw, wrapPrivate, unwrapPrivate, unwrapVaultKey, unwrapFileKey, keepSeal, keepOpen, seedOf });

/**
 * One decision of §10.9's closed list done on a `state` list (§5.4) by the owner key, as the
 * computer does it through its handler (the table's "Done on the computer as"): `st` is changed in
 * place. Gives null when it was done (or was true already), or the word it is refused with (`gone`:
 * the friend, share, file or entry it names is not there; `kind`). `entry(id)`: whether the
 * manifest holds that entry in the share folder or the library; `received(slot)`: whether a file
 * a device let in from that slot is in Received; `now`: ms. The owner's page of an owner with only
 * a phone (§11.6) does its devices' decisions, and its own presses, with this.
 */
export function ownerApply(st, d, { entry = () => true, received = () => true, now = Date.now() } = {}) {
  const who = d.dap_id;
  const fr = isObject(st.friends) ? st.friends : (st.friends = {});
  const asked = isObject(st.asked) ? st.asked : (st.asked = {});
  const blocked = Array.isArray(st.blocked) ? st.blocked : (st.blocked = []);
  const shares = Array.isArray(st.shares) ? st.shares : (st.shares = []);
  const addSorted = (list, x) => {
    if (list.indexOf(x) === -1) list.push(x);
    list.sort(cmp);
  };
  const reqs = Array.isArray(st.requests) ? st.requests : [];
  const waiting = reqs.find((r) => isObject(r) && r.dap_id === who) || null;
  const dropRequest = () => {
    if (!Array.isArray(st.requests)) return;
    st.requests = st.requests.filter((r) => !(isObject(r) && r.dap_id === who));
    if (!st.requests.length) delete st.requests;
  };
  const declined = Array.isArray(st.declined) ? st.declined : [];
  // A block or remove stops that friend's projects in the state at once (THE TABLE OF STEP 5, as
  // decisions.js stopProjectsOf does in the effective state): keep null, so a grant gives the
  // stopped control item until the computer's turn sets keep.
  const stopProjects = () => {
    if (!Array.isArray(st.projects)) return;
    st.projects = st.projects.map((r) => (isObject(r) && r.friend === who && r.state !== "stopped" && r.state !== "declined" ? Object.assign({}, r, { state: "stopped", keep: null }) : r));
  };
  switch (d.kind) {
    case "block":
      delete fr[who];
      delete asked[who];
      addSorted(blocked, who);
      dropRequest();
      stopProjects();
      return null;
    // Part 3b-4 (§11.12, 1.6): *Godta* and *Neka* on a friend request, as the computer's `friends` and `friends/decline`.
    case "accept":
      if (isObject(fr[who])) return fr[who].public_key === d.key ? null : "gone"; // two devices both pressed Godta
      if (blocked.indexOf(who) !== -1 || declined.indexOf(who) !== -1) return "gone";
      if (!waiting || waiting.key !== d.key) return "gone";
      fr[who] = { public_key: d.key, display_name: [...String(waiting.display_name || d.display_name || who)].slice(0, 64).join(""), receive_without_button: true, paused: null };
      delete asked[who];
      dropRequest();
      return null;
    case "decline":
      if (isObject(fr[who]) || !waiting) return "gone"; // the owner key's yes stands; Ta bort is the way
      st.declined = declined.filter((x) => x !== who).concat([who]).slice(-1000);
      dropRequest();
      return null;
    case "unblock":
      if (blocked.indexOf(who) === -1) return "gone";
      blocked.splice(blocked.indexOf(who), 1);
      return null;
    case "remove":
      delete fr[who];
      stopProjects();
      return null;
    case "standing-off":
      if (!isObject(fr[who])) return "gone";
      fr[who] = Object.assign({}, fr[who], { receive_without_button: false, paused: own(d, "paused") ? d.paused : null });
      return null;
    // Levels per friend (docs/AGENTS.md §2.5): only lower, the pause kept, as the computer's friends/level from a device.
    case "level-down":
      if (!isObject(fr[who])) return "gone";
      fr[who] = stateLevelDown(fr[who], d.level);
      return null;
    case "unask":
      delete asked[who];
      return null;
    case "ask":
      if (isObject(fr[who]) || blocked.indexOf(who) !== -1) return "gone";
      if (!isObject(asked[who])) asked[who] = { display_name: d.display_name, public_key: null };
      return null;
    case "share": {
      if (shares.some((x) => x.id === d.id)) return null;
      let until;
      try {
        until = S.parseTime(d.until);
      } catch (e) {
        return "kind";
      }
      if (until <= now) return "gone"; // a share whose `until` has passed (§10.9)
      const items = [];
      for (const it of d.items) {
        if (!entry(it.entry)) return "gone"; // an entry it does not hold
        items.push(own(it, "title") ? { entry: it.entry, title: it.title } : { entry: it.entry });
      }
      shares.push({ id: d.id, to: d.to, items, until: d.until });
      return null;
    }
    case "stop-share":
      st.shares = shares.filter((x) => x.id !== d.id);
      return null;
    case "stop-share-for":
      st.shares = shares.filter((x) => !(x.id === d.id && Array.isArray(x.to) && x.to.length === 1 && x.to[0] === who));
      return null;
    case "discard":
      return null; // the note is dropped by the device that discarded it, or is gone: counts as done (§10.9)
    case "let-in":
      return received(d.slot) ? null : "gone";
  }
  return "kind";
}

/* ------------------------------ lists (§5.4) ------------------------------ */

const num = (v) => (Number.isSafeInteger(v) ? v : -1);

/**
 * Two lists of the manifest joined entry by entry (§5.4), as dap_cloud.py `join_lists`: gives the
 * joined list. Serials are compared only within one line, and no clock is compared.
 */
export function joinLists(la, lb) {
  const aSeen = isObject(la.seen) ? la.seen : {};
  const bSeen = isObject(lb.seen) ? lb.seen : {};
  const byId = (l) => {
    const m = new Map();
    for (const e of Array.isArray(l.entries) ? l.entries : []) if (isObject(e) && !m.has(e.id)) m.set(e.id, e);
    return m;
  };
  const a = byId(la);
  const b = byId(lb);
  const held = (seen, e) => num(own(seen, e.by) ? seen[e.by] : null) >= num(e.head);
  const entries = [];
  const ids = [...a.keys()].concat([...b.keys()].filter((k) => !a.has(k)));
  for (const id of ids) {
    const x = a.get(id);
    const y = b.get(id);
    if (x && y) {
      if (JSON.stringify(sorted(x)) === JSON.stringify(sorted(y))) {
        entries.push(x);
        continue;
      }
      const xOnY = held(aSeen, y) && !held(bSeen, x);
      const yOnX = held(bSeen, x) && !held(aSeen, y);
      let win;
      if (xOnY) win = x;
      else if (yOnX) win = y;
      else if (!!x.removed !== !!y.removed) win = x.removed ? x : y;
      else {
        const kx = [num(x.head), x.sha256 || ""];
        const ky = [num(y.head), y.sha256 || ""];
        win = kx[0] > ky[0] || (kx[0] === ky[0] && kx[1] >= ky[1]) ? x : y;
      }
      entries.push(win);
    } else if (x) {
      if (!held(bSeen, x)) entries.push(x);
    } else if (!held(aSeen, y)) entries.push(y);
  }
  const seen = Object.assign({}, aSeen);
  for (const k of Object.keys(bSeen)) if (num(bSeen[k]) > num(own(seen, k) ? seen[k] : null)) seen[k] = bSeen[k];
  const aRead = isObject(la.read) ? la.read : {};
  const bRead = isObject(lb.read) ? lb.read : {};
  const read = {};
  for (const k of new Set(Object.keys(aRead).concat(Object.keys(bRead)))) {
    const pick = num(own(aSeen, k) ? aSeen[k] : null) >= num(own(bSeen, k) ? bSeen[k] : null) ? aRead : bRead;
    read[k] = own(pick, k) ? pick[k] : own(aRead, k) ? aRead[k] : bRead[k];
  }
  return { v: 1, seen, read, entries };
}

function sorted(o) {
  const out = {};
  for (const k of Object.keys(o).sort(cmp)) out[k] = o[k];
  return out;
}

/** What makes a version of an entry (§10.6): the whole entry but `head`, `removed` read as true or not. */
export function versionOf(e) {
  if (!isObject(e)) return shaHex(enc.encode("null")).slice(0, 32);
  const x = {};
  for (const k of Object.keys(e)) if (k !== "head") x[k] = e[k];
  x.removed = e.removed === true;
  return shaHex(enc.encode(JSON.stringify(sorted(x)))).slice(0, 32);
}
const lineKey = (e) => (typeof e.by === "string" ? e.by.split("/")[0] : "");

/** A file name docs/REMOTE.md §3.2 lets in: one plain name, nothing hidden, no path. */
export function plainName(name) {
  if (typeof name !== "string" || !name || name !== name.trim() || name.startsWith(".")) return false;
  if (enc.encode(name).length > 255 || /[\/\\\u0000-\u001f\u007f]/.test(name)) return false;
  return name !== "." && name !== "..";
}

/** The next free name in a place, as the computer gives one: `name (2).ext`. */
export function freeName(name, taken) {
  if (!taken.has(name)) return name;
  const dot = name.lastIndexOf(".");
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  for (let i = 2; ; i++) {
    const n = stem + " (" + i + ")" + ext;
    if (!taken.has(n)) return n;
  }
}
const codeSlice = (s, n) => [...s].slice(0, n).join("");

/* ------------------------------ the device ------------------------------ */

/**
 * `storage` (see the top); `identity` the device's Ed25519 key (the remote's, §10.4); `owner` the
 * owner's { dap_id, public_key } (the pairing); `door` the relay's door for this page (the pairing's
 * address, docs/REMOTE.md §2), used for the deputy when the card's deputy names no `web` of its
 * own; `platform` what the page says it is (§10.2). For tests: `WebSocketImpl`, `openLink`, `now`,
 * `limits` (lowered only), `airlock`.
 */
/** A program only by its name (airlock.js programByNameOnly): it waits at level 2 without pausing the friend. */
function byNameOnly(res, bytes) {
  try {
    return airlockDefault.programByNameOnly(res, bytes) === true;
  } catch (e) {
    return false;
  }
}

export function createDevice({ storage, identity, owner, door = null, platform = "other", WebSocketImpl, openLink = openLinkDefault, now = () => Date.now(), limits: lower = null, airlock = airlockDefault, onChange = null, role = "device", estimate = null } = {}) {
  if (!storage || typeof storage.get !== "function" || typeof storage.put !== "function" || typeof storage.file !== "function") throw deviceError("bad-input", "storage is { get, put, delete, list, file }");
  if (!identity || !isHex(identity.public_key, 64)) throw deviceError("bad-input", "an identity with a public_key");
  if (!owner || !S.isDapId(owner.dap_id) || !isHex(owner.public_key, 64) || fingerprint(owner.public_key) !== owner.dap_id) throw deviceError("bad-input", "the owner's dap_id and key");
  const limits = deviceLimits(lower);
  const me = identity.public_key;
  const myWhat = decisionWhat(me);
  // An owner with only a phone (docs/CLOUD.md §11): the page holds the owner key itself
  // (`identity` is the owner key, owner-core.js), writes the state, signs the cards and the
  // grants, and does its devices' decisions. Everything else is a device's, read the same way.
  const asOwner = role === "owner";
  if (asOwner && identity.public_key !== owner.public_key) throw deviceError("bad-input", "an owner's page holds the owner key");

  let keys = null; // { wrap, keep }
  let box = null; // { public_key, key, wrapped }
  let install = null;
  let vault = null; // { serial, boxSha, keys: [{ key, vault_id, replaced_at, wrapped }] }
  let card = null; // { bytes, body, serial }
  let lateCard = null; // { bytes, body, serial }: a device's newest card of the owner once it has run out, read by §4.1 at its end (§11.8)
  let takeOverInfo = null; // §11.8: what the last check of the succession this device holds said
  let deputy = null; // { dap_id, public_key, relay, web }
  let marks = {}; // what -> { vault_id, serial, statement (b64) }
  let heads = {}; // what -> { sha256, serial, list, issued_at, joined, over }
  let first = {}; // what -> sha256 named by the box, not yet taken
  let authors = {}; // version -> [keys]
  let seenDevices = []; // every device key a card it accepted under the newest vault key named
  let mine = { next: 1, decisions: [], grants: {}, sha256: null };
  let docs = {}; // device key -> { sha256, decisions, grants, card }
  let queue = [];
  let notes = { seen: {}, did: {}, day: { date: "", bytes: 0, notes: 0 }, dayBytes: null };
  let shutRec = { seen: {}, deputy: [] };
  let gone = null; // why this page is no device any more: "removed"
  const sending = new Map(); // job -> { name, place, size_bytes }: a file sealed here and not yet named by a head (§10.7)
  const due = []; // sealings whose blob is whole at the deputy and whose head waits (PAGE_HEAD_EVERY, §10.7)
  let lastAddHead = 0; // when this device last wrote a head of added files
  let shutInfo = null; // { shut_by, shut_back } while the deputy says this key is shut
  let behind = false; // the card names a sealing key no vault key held gives
  let wantsBox = false; // a first mark the box named is gone at the deputy: a newer box is wanted (§10.3)
  const inbox = new Map(); // slot -> what the page shows of a note
  let reqRows = []; // part 3b-4 (§11.12, 1.5): the friend requests read from the deputy at the last look, opened; never dropped by a device
  let deputyHeld = 0; // the deputy's `requests_held` at the last look (§11.12, 1.4)
  let strangersHere = false; // the deputy says `limits.strangers` (a deputy of 3b-4, §11.12, 1.2)
  const lines = {}; // ask, small, file
  let started = null;
  // The owner's box key is `owner_box`; a device's own is `box` (§10.4, §11.2).
  const boxName = asOwner ? "owner_box" : "box";
  let ownerSt = null; // asOwner: what the owner's page keeps of its own (sealed `owner_state`, ownerDefaults)
  let otherInstall = false; // asOwner: another install wrote last (§5.1): *Använd den här igen*
  let successionKept = null; // { card_serial, issued_at } of the succession `get device` handed this device (§11.8), or null
  let recoveryIds = null; // asOwner: the SHA-256 ids of the recovery backups the deputy listed at the last turn (§11.7), null until a turn read them

  const changed = () => {
    if (onChange) {
      try {
        onChange();
      } catch (e) {
        /* the page's display is not the device */
      }
    }
  };

  /* ---- what is kept ---- */
  const saveSealed = async (name, value) => storage.put(name, await keepSeal(keys.keep, value));
  const loadSealed = async (name) => {
    const v = await storage.get(name);
    return v ? keepOpen(keys.keep, v) : null;
  };
  async function saveVault() {
    await storage.put("vault", vault ? { serial: vault.serial, boxSha: vault.boxSha, keys: vault.keys.map((k) => ({ wrapped: k.wrapped, key: k.key, vault_id: k.vault_id, replaced_at: k.replaced_at })) } : null);
  }
  const saveMarks = () => saveSealed("marks", marks);
  const saveLists = () =>
    Promise.all([
      saveSealed("lists", { heads, first, authors, seenDevices }),
      // In clear, only what the screen shows (§10.4).
      storage.put("view", heads.manifest ? heads.manifest.list.entries.filter((e) => isObject(e) && e.removed === false).map((e) => ({ id: e.id, place: e.place, name: e.name, size_bytes: e.size_bytes, modified: e.modified, kind: e.kind === undefined ? null : e.kind })) : []),
    ]);
  const saveMine = () => saveSealed("mine", { mine, docs });
  const saveQueue = () => storage.put("queue", queue);
  const saveNotes = () => saveSealed("notes", notes);
  const saveShut = () => storage.put("shut", shutRec);

  /** The keys, and everything kept before, taken in again (§10.4). */
  function start() {
    if (!started) {
      started = (async () => {
        keys = await pageKeys(storage);
        box = await storage.get(boxName);
        if (!box || !isKey(box.key) || !isHex(box.public_key, 32 * 2)) {
          const seed = random(32);
          const public_key = toHex(S.x25519Public(seed));
          const { wrapped, key } = await wrapPrivate(keys.wrap, "X25519", seed, ["deriveBits"]);
          seed.fill(0);
          box = { public_key, wrapped, key };
          // The box key goes into OWNER_HELLO only once its write is done (§10.2).
          await storage.put(boxName, box);
        }
        install = await storage.get("install");
        if (!isHex(install, 16)) {
          install = randomHex(8);
          await storage.put("install", install);
        }
        gone = (await storage.get("gone")) || null;
        const v = await storage.get("vault");
        vault = v && Array.isArray(v.keys) && v.keys.length ? { serial: v.serial, boxSha: v.boxSha, keys: v.keys } : null;
        const c = await storage.get("card");
        if (c && c.card) {
          try {
            const body = await S.acceptCard(asBytes(c.card), owner.public_key, now());
            card = { bytes: asBytes(c.card), body, serial: body.serial };
          } catch (e) {
            card = null; // run out: the next state gives a newer one
            // … but a device keeps it, read at its end: what a succession is checked against (§11.8).
            if (!asOwner) lateCard = await cardAtEnd(asBytes(c.card), null, null);
          }
        }
        deputy = (await storage.get("deputy")) || null;
        const kept = await storage.get("succession");
        successionKept = kept && typeof kept.statement === "string" ? { card_serial: kept.card_serial, issued_at: kept.issued_at } : null;
        marks = (await loadSealed("marks")) || {};
        const l = await loadSealed("lists");
        if (l) {
          heads = l.heads || {};
          first = l.first || {};
          authors = l.authors || {};
          seenDevices = l.seenDevices || [];
        }
        const m = await loadSealed("mine");
        if (m) {
          mine = m.mine;
          docs = m.docs || {};
        }
        queue = (await storage.get("queue")) || [];
        notes = (await loadSealed("notes")) || notes;
        shutRec = (await storage.get("shut")) || shutRec;
        if (asOwner) ownerSt = Object.assign(ownerDefaults(), (await loadSealed("owner_state")) || {});
        // What was held for the owner to look at is not kept past a start (§10.6, §10.10).
        for (const name of await listFiles("held/")) await storage.file(name).remove();
        // The files sealed here whose head is not in yet: the screen says they wait to be sent.
        for (const name of await listFiles("sealing/")) {
          if (!name.endsWith(".json")) continue;
          try {
            const f = storage.file(name);
            const j = JSON.parse(dec.decode(await f.read(0, await f.size())));
            if (j.state !== "put") continue;
            const meta = await keepOpen(keys.keep, fromBase64(j.meta));
            const sealed = await keepOpen(keys.keep, fromBase64(j.sealed));
            sending.set(name.slice("sealing/".length, -".json".length), { name: meta.name, place: meta.place, size_bytes: sealed.size_bytes });
          } catch (e) {
            /* a sealing that cannot be read is dealt with by resume() */
          }
        }
        await refreshBehind();
      })().catch((e) => {
        started = null;
        throw e;
      });
    }
    return started;
  }
  const listFiles = async (prefix) => (typeof storage.list === "function" ? (await storage.list(prefix)) || [] : []);

  /* ---- the card and the vault key (§10.3) ---- */
  /** The line this page writes in the manifest (§5.4): a device's key; the owner key and its install, as the computer writes it. */
  const lineId = () => (asOwner ? me + "/" + install : me);
  const onCard = () => (asOwner ? !!card : !!card && card.body.devices.some((d) => d.public_key === me));
  const cardDevices = () => (card ? card.body.devices.map((d) => d.public_key) : []);
  /**
   * The keys that vouch for a version (§10.6, §10.8): the devices on the card, and on an owner's
   * page that took over (§11.8) also the old owner key and the devices of the old card at its end,
   * which wrote every version carried over from the old vault. None of them can write at the new
   * address (they are on no card of it), so only carried versions are theirs; a key shut in the
   * state carried with them stays shut (grantItems leaves out every shut author).
   */
  let carriedVouch = null;
  function vouchers() {
    // The state's `carried_keys` (written by the owner key that took over, kept by every write after
    // it): what a page recovered from a code, a tablet of that owner and a computer that joins read
    // of it (second review of 3b-3, 6).
    const st = heads.state ? stateList() : null;
    const out = cardDevices().concat(st && Array.isArray(st.carried_keys) ? st.carried_keys.filter((k) => isHex(k, 64)) : []);
    const t = tookOverRecord();
    if (!t) return [...new Set(out)];
    if (!carriedVouch || carriedVouch.of !== t.old_card) {
      let keys = [];
      try {
        const b = S.readBody(fromBase64(t.old_card).subarray(96));
        keys = (Array.isArray(b.devices) ? b.devices : []).map((d) => (isObject(d) ? d.public_key : null)).filter((k) => isHex(k, 64));
      } catch (e) {
        keys = [];
      }
      if (isHex(t.old_key, 64)) keys.push(t.old_key);
      carriedVouch = { of: t.old_card, keys };
    }
    return [...new Set(out.concat(carriedVouch.keys))];
  }
  const tookOverRecord = () => (asOwner && ownerSt && isObject(ownerSt.took_over) ? ownerSt.took_over : null);
  /**
   * `carried_keys` as the owner key writes it in the state (§10.9, §11.8): those the state held, and
   * after a take-over this page's old owner key and old card's devices; sorted, at most
   * CARRIED_KEYS_MAX, the take-over's own first.
   */
  function carriedKeysFor(st) {
    const had = Array.isArray(st.carried_keys) ? st.carried_keys.filter((k) => isHex(k, 64)) : [];
    const t = tookOverRecord();
    if (t) vouchers(); // fills carriedVouch from the record
    const mine = t && carriedVouch ? carriedVouch.keys : [];
    return [...new Set(mine.concat(had))].slice(0, CARRIED_KEYS_MAX).sort(cmp);
  }
  async function vaultSealing() {
    if (!vault) return null;
    return toHex((await S.sealingKeypairWith(vault.keys[0].key))[1]);
  }
  async function refreshBehind() {
    behind = !!(card && vault) && (await vaultSealing()) !== card.body.sealing_key;
  }

  /**
   * A card of the owner's read by §4.1 at the moment it ran out (§11.8): every rule but the clock
   * holds. Gives { bytes, body, serial } only for one that has run out by now, else null.
   */
  async function cardAtEnd(bytes, highestSerial, highestBytes) {
    try {
      const [, b] = await S.verifyStatement(bytes, "card", S.CARD_MAX, [owner.public_key]);
      const end = S.parseTime(b.expires_at);
      if (end >= now()) return null;
      const body = await S.acceptCard(bytes, owner.public_key, end, highestSerial, highestBytes);
      return { bytes, body, serial: body.serial };
    } catch (e) {
      return null;
    }
  }
  /** The newest card of the owner this device holds, run out or not (§11.8). */
  const newestCard = () => (lateCard && (!card || lateCard.serial > card.serial) ? lateCard : card);

  /** A card the owner key signed (§4.1), taken when it is newer; one that no longer names this device is a removal (§10.3). */
  async function takeCard(bytes) {
    if (asOwner) return takeOwnCard(bytes);
    let body;
    try {
      body = await S.acceptCard(bytes, owner.public_key, now(), card ? card.serial : null, card ? card.bytes : null);
    } catch (e) {
      if (e instanceof S.Refused && e.message === "serial") return false; // older than the one held
      if (e instanceof S.Refused && e.message === "time") {
        // Run out: a deputy serves a device after its owner's card ran out (§4.1). It is kept, read at
        // its end, when it is newer than every card held: what a succession is checked against (§11.8).
        const held = newestCard();
        const late = await cardAtEnd(bytes, held ? held.serial : null, held ? held.bytes : null);
        if (!late || (held && late.serial === held.serial)) return false;
        lateCard = late;
        card = null;
        await storage.put("card", { card: bytes, serial: late.serial });
        changed();
        return true;
      }
      throw e;
    }
    if (card && body.serial === card.serial) return false;
    lateCard = null;
    // Removed only when it was a device: a card that never named this phone (the cloud on, the phone not made a device yet) is no removal (§10.3).
    const was = onCard() || !!vault;
    card = { bytes, body, serial: body.serial };
    await storage.put("card", { card: bytes, serial: body.serial });
    if (body.deputy) {
      const d = { dap_id: fingerprint(body.deputy.public_key), public_key: body.deputy.public_key, relay: { host: body.deputy.host, port: body.deputy.port } };
      if (typeof body.deputy.web === "string") d.web = body.deputy.web;
      deputy = d;
      await storage.put("deputy", deputy);
    }
    for (const k of cardDevices()) if (seenDevices.indexOf(k) === -1) seenDevices.push(k);
    if (onCard() && gone === "removed") {
      // Made a device again on the computer (§10.2): it takes the vault key it is handed from here.
      gone = null;
      await storage.delete("gone");
    }
    if (!onCard()) {
      if (was) await removed();
      changed();
      return true;
    }
    await refreshBehind();
    changed();
    return true;
  }

  /** Removed from the card (§10.3): stops, forgets every vault key and list, keeps its pairing. */
  async function removed() {
    gone = "removed";
    closeLines();
    vault = null;
    marks = {};
    heads = {};
    first = {};
    authors = {};
    mine = { next: mine.next, decisions: [], grants: {}, sha256: null };
    docs = {};
    queue = [];
    inbox.clear();
    sending.clear();
    await storage.put("gone", gone);
    await storage.delete("vault");
    for (const n of ["marks", "lists", "mine", "notes"]) await storage.delete(n);
    await storage.put("queue", []);
    await storage.put("view", []);
    for (const name of (await listFiles("sealing/")).concat(await listFiles("held/"))) await storage.file(name).remove();
    changed();
  }

  /**
   * A vault-key box (§4.3, §10.3), from `get device` (`channel`) or the deputy's `get box`: every
   * check of §4.3 against the newest card held, and the serial: no lower one, the same only as the
   * same bytes (a box over the owner's channel is taken whatever the deputy last gave). Its `heads`
   * are the first marks when the vault key is new.
   */
  async function takeBox(bytes, from) {
    if (!card || !onCard()) return false;
    const got = await S.takeVaultKey(bytes, { privateKey: box.key, public_key: box.public_key }, me, owner.dap_id, card.body);
    const serial = got.body.serial;
    const digest = shaHex(bytes);
    if (vault && from !== "channel") {
      const older = !whole(serial) || (whole(vault.serial) && serial < vault.serial) || (serial === vault.serial && digest !== vault.boxSha);
      if (older) {
        // A first mark from a box over the owner's channel that the deputy no longer keeps (§10.3,
        // `wants_box`): the deputy's own box, under the same vault key, names heads it keeps. It is
        // taken for where reading starts and for nothing else (no key, no serial): from there the
        // chain is followed to the newest head, as from any mark (the build's decision, §10.4).
        if (wantsBox && got.keys.length) {
          const raw = Uint8Array.from(got.keys[0][0]);
          const id = toHex(await S.vaultIdWith(await unwrapVaultKey(keys.wrap, await wrapRaw(keys.wrap, raw))));
          raw.fill(0);
          for (const [r] of got.keys) r.fill(0);
          const h = isObject(got.body.heads) ? got.body.heads : {};
          if (id === vault.keys[0].vault_id) {
            for (const what of ["manifest", "state"]) if (S.isHex32(h[what]) && !heads[what] && first[what] !== h[what]) first[what] = h[what];
            wantsBox = false;
            await saveLists();
          }
        }
        return false;
      }
    }
    if (vault && digest === vault.boxSha) return false;
    const taken = [];
    for (const [raw, replaced] of got.keys) {
      const wrapped = await wrapRaw(keys.wrap, raw);
      const key = await unwrapVaultKey(keys.wrap, wrapped);
      taken.push({ wrapped, key, vault_id: toHex(await S.vaultIdWith(key)), replaced_at: replaced });
      raw.fill(0);
    }
    const newKey = !vault || vault.keys[0].vault_id !== taken[0].vault_id;
    vault = { serial: whole(serial) ? Math.max(serial, vault && whole(vault.serial) ? vault.serial : 0) : vault ? vault.serial : null, boxSha: digest, keys: taken };
    await saveVault();
    const h = isObject(got.body.heads) ? got.body.heads : {};
    if (newKey) {
      // A new vault key starts every count again (§5.5): its heads are the first marks.
      first = {};
      seenDevices = cardDevices();
    }
    // A head the box names is a first mark for a `what` this device holds no head of yet: the newest
    // box's (one over the owner's channel is never posted, so the deputy need not keep the heads it
    // names past HEADS_KEPT; a box the deputy holds names heads it keeps, §10.3).
    for (const what of ["manifest", "state"]) if (S.isHex32(h[what]) && (newKey || !heads[what])) first[what] = h[what];
    if (newKey) {
      heads = {};
    }
    await saveLists();
    await refreshBehind();
    changed();
    return true;
  }

  /** `get device` over the owner's channel (§10.3): the card, the box, the deputy. Gives { device, vault }. */
  async function takeDevice(answer) {
    await start();
    const a = answer && isObject(answer.body) ? answer.body : answer;
    if (!isObject(a)) throw deviceError("bad-input", "not an answer of get device");
    if (typeof a.card === "string") await takeCard(fromBase64(a.card));
    if (gone) return { device: false, vault: false };
    if (isObject(a.deputy) && S.isDapId(a.deputy.dap_id) && deputy && a.deputy.dap_id === deputy.dap_id && typeof a.deputy.web === "string") {
      deputy.web = a.deputy.web;
      await storage.put("deputy", deputy);
    }
    let took = false;
    if (typeof a.vault === "string") took = await takeBox(fromBase64(a.vault), "channel");
    if ("succession" in a) await takeSuccessionOf(a.succession);
    return { device: a.device === true, vault: took || !!vault };
  }

  /**
   * The succession statement `get device` hands the phone the newest card names as `successor`
   * (§11.8): kept when the owner key signed it, it names this device, and the card this page holds
   * names this device at a serial no lower than its card_serial; null, or one that does not, takes
   * the kept one away when the card no longer names this device. What the page does with it (the
   * take-over) is part 3b-3's last third; here it is kept, and the view says so.
   */
  async function takeSuccessionOf(b64) {
    const held = newestCard();
    const named = held && held.body.successor === me;
    if (typeof b64 === "string" && named) {
      try {
        const bytes = fromBase64(b64);
        const body = await S.takeSuccession(bytes, owner.public_key);
        if (body.successor === me && held.body.serial >= body.card_serial) {
          await storage.put("succession", { statement: b64, card_serial: body.card_serial, issued_at: body.issued_at });
          successionKept = { card_serial: body.card_serial, issued_at: body.issued_at };
          changed();
          return;
        }
      } catch (e) {
        /* not base64, or refused: not one to keep */
      }
    }
    if (!named && successionKept) {
      await storage.delete("succession");
      successionKept = null;
      changed();
    }
  }

  /**
   * "When a succession holds" (§11.8), checked by the page before it offers anything: the statement
   * `get device` handed this device, against the newest card it holds of the old owner, run out or
   * not. The knock for the old address is made now, with `deputy` (the deputy's `get state`, whose
   * card is taken as any newer card is) and without (the old address itself: an agent that answers
   * is the computer, alive). Gives { holds, word, since, asked_at, checked_at }: `word` is null when
   * it holds, else why not (`none`: no succession kept; `alive`: the computer answered; `unreachable`:
   * a knock could not be made; or Part I's word: `names`, `serial`, `early`, `asked`); `since` is
   * when the computer last signed (the newest card's issued_at), for *Datorn har inte hörts av
   * sedan <datum>*. A page with no succession kept, or whose newest card has not run out
   * SUCCESSOR_WAIT ago, knocks for nobody.
   */
  async function takeOverCheck() {
    await start();
    const out = (word, more) => {
      const held = newestCard();
      takeOverInfo = Object.assign({ holds: word === null, word, since: held ? held.body.issued_at : null, asked_at: null, checked_at: now() }, more || {});
      changed();
      return Object.assign({}, takeOverInfo);
    };
    const kept = asOwner || gone ? null : await storage.get("succession");
    if (!kept || typeof kept.statement !== "string") return out("none");
    let body;
    try {
      body = await S.takeSuccession(fromBase64(kept.statement), owner.public_key);
    } catch (e) {
      return out("none");
    }
    if (body.successor !== me) return out("none");
    const ahead = () => {
      const held = newestCard();
      if (!held) return "serial";
      try {
        // Asked with a knock made now, so that only the card and the clock can say no yet. One reading
        // of the clock: a second one a millisecond later is "ahead" of the first (`asked`).
        const t = now();
        S.successionHolds(body, held.body, t, t, limits.SUCCESSOR_WAIT, limits.SUCCESSOR_ASKED);
        return null;
      } catch (e) {
        return e instanceof S.Refused ? e.message : "serial";
      }
    };
    // Nobody is knocked for while what the page holds already says no (`early`, `serial`).
    const before = ahead();
    if (before !== null) return out(before);
    // The knock with `deputy`: the newest card the deputy holds.
    try {
      const st = await on("ask", (l) => l.get("state"));
      if (typeof st.card === "string") await takeCard(fromBase64(st.card));
    } catch (e) {
      return out("unreachable");
    }
    // … and without: the old address's own agent.
    let alive = false;
    try {
      const l = await openLink({ relay: doorOf(), dap_id: owner.dap_id, identity, timeoutMs: limits.ANSWER_WAIT, WebSocketImpl });
      alive = true;
      l.close();
    } catch (e) {
      if (!e || e.code !== "offline") return out("unreachable");
    }
    if (alive) return out("alive");
    const asked = now();
    const held = newestCard();
    try {
      S.successionHolds(body, held.body, now(), asked, limits.SUCCESSOR_WAIT, limits.SUCCESSOR_ASKED);
    } catch (e) {
      return out(e instanceof S.Refused ? e.message : "serial");
    }
    return out(null, { asked_at: asked });
  }

  /**
   * The old inbox after a take-over (§11.8), on this device's session with the old deputy (which
   * serves the successor's key for it): every note judged as §10.10 judges it; one that will never
   * be taken is dropped; one taken is fetched, opened and checked as *Granska* does, and its file
   * handed to `take` (the new owner's page's airlock, sealed there until the owner says yes), and
   * then dropped here. A note held (too big for a phone, the day's ceilings, a check that cannot
   * run, a friend not on the list) stays at the old deputy for a later turn. Gives { moved, left }.
   */
  async function carryInbox(take) {
    await start();
    if (asOwner || typeof take !== "function") throw deviceError("bad-input", "a device's old inbox, and where its files go");
    if (!vault || !heads.state) return { moved: 0, left: 0 };
    const rows = await pages("inbox", "notes", "slot");
    const drops = [];
    let moved = 0;
    let left = 0;
    for (const row of rows) {
      if (!isObject(row) || !isHex(row.slot, 16) || typeof row.note !== "string") continue;
      const j = await judge(row);
      if (j.what === "drop") {
        drops.push(row.slot);
        continue;
      }
      if (j.what !== "take") {
        left++;
        continue;
      }
      inbox.set(row.slot, Object.assign({ slot: row.slot, from: row.from, until: row.until, colour: null, checked: false }, j));
      const n = await check(row.slot);
      if (!n.checked) {
        left++;
        continue;
      }
      const f = effective().friends[j.body.from];
      const held = storage.file("held/" + row.slot);
      const bytes = await held.read(0, await held.size());
      try {
        await take({ from: j.body.from, display_name: isObject(f) && typeof f.display_name === "string" ? f.display_name : "", item: plain(j.body.item), bytes, standing: j.friendKey === true, via: "deputy" });
      } catch (e) {
        if (!e || e.code !== "room") throw e;
        left++; // the page's airlock is full: it stays at the old deputy for now
        await held.remove();
        inbox.delete(row.slot);
        continue;
      }
      await held.remove();
      await storage.file("held/" + row.slot + ".sealed").remove();
      inbox.delete(row.slot);
      drops.push(row.slot);
      moved++;
    }
    if (drops.length) await on("small", (l) => l.post("drop", { blobs: [], notes: drops, requests: [] }));
    changed();
    return { moved, left };
  }

  /** What a page says it can do in `get device` (§10.2): it runs this, so it has the keys it needs. */
  function deviceFields() {
    return { can: "1", platform };
  }
  async function helloFields() {
    await start();
    return { box_key: box.public_key, platform };
  }

  /* ---- sessions (§10.5) ---- */
  function doorOf() {
    if (deputy && typeof deputy.web === "string") return deputy.web;
    if (door) return door;
    return "wss://" + deputy.relay.host;
  }
  const busy = {}; // kind -> calls running on that session
  /** Every session let go; with `keepBusy`, one with a call running is left to finish it (a turn does not cut a file on its way, §11.3). */
  function closeLines(keepBusy = false) {
    for (const k of Object.keys(lines)) {
      if (keepBusy === true && busy[k] > 0) continue;
      const l = lines[k];
      delete lines[k];
      Promise.resolve(l)
        .then((x) => x.close())
        .catch(() => {});
    }
  }
  /** One of the page's three sessions (`ask`, `small`, `file`), opened when needed (PAGE_LINES). */
  function line(kind) {
    if (gone) return Promise.reject(deviceError("removed", "this phone was removed from the cloud"));
    if (!deputy) return Promise.reject(deviceError("no-deputy", "no deputy yet"));
    const had = lines[kind];
    if (had) {
      return had.then((l) => {
        if (!l.closed) return l;
        delete lines[kind];
        return line(kind);
      });
    }
    const opening = deputyLine({ deputy, door: doorOf(), identity, install, WebSocketImpl, openLink, limits, onSent: kind === "file" ? (n, t) => sent(n, t) : null }).then(
      (l) => {
        const said = l.hello;
        if (said.shut === true) {
          shutInfo = { shut_by: typeof said.shut_by === "string" ? said.shut_by : null, shut_at: typeof said.shut_at === "string" && !isNaN(Date.parse(said.shut_at)) ? said.shut_at : null, shut_back: said.shut_back === true };
          l.close();
          delete lines[kind];
          changed();
          throw deviceError("shut", "this phone is shut out of the cloud");
        }
        if (shutInfo) {
          shutInfo = null;
          changed();
        }
        return l;
      },
      (e) => {
        delete lines[kind];
        throw e;
      }
    );
    lines[kind] = opening;
    return opening;
  }
  /** A call on a session; a session that broke under it is let go, so the next call opens another. */
  async function on(kind, fn) {
    const l = await line(kind);
    busy[kind] = (busy[kind] || 0) + 1;
    try {
      return await fn(l);
    } catch (e) {
      if (!(e instanceof DeputyNo)) {
        l.close();
        if (lines[kind]) delete lines[kind];
      } else if (e.status === 403 && e.word === "owner") {
        // A key shut while its session was open is served nothing more (§10.11): every session is
        // let go, and a new one's DEPUTY_OK says whether this key is shut.
        closeLines();
        await line(kind); // throws `shut` when it is
      }
      throw e;
    } finally {
      busy[kind]--;
    }
  }
  let progress = null;
  const sent = (n, t) => {
    if (progress) {
      try {
        progress(n, t);
      } catch (e) {
        /* the page's display */
      }
    }
  };

  /** Every row of a list the deputy pages (§10.5: `max`, PAGE_ROWS), page by page. */
  async function pages(name, member, key) {
    const rows = [];
    let after = null;
    const max = Math.max(1, Math.min(limits.PAGE_ROWS, MAX_QUEUED));
    for (let i = 0; i < 4096; i++) {
      const page = await on("ask", (l) => l.get(name, after ? { after, max } : { max }));
      const got = Array.isArray(page[member]) ? page[member] : [];
      for (const r of got) rows.push(r);
      if (!page.more || !got.length) break;
      const next = got[got.length - 1][key];
      if (typeof next !== "string" || next === after) break;
      after = next;
    }
    return rows;
  }

  /* ---- heads (§5.4, §10.6) ---- */
  const allowed = (what) => (what === "state" ? [owner.public_key] : what === "manifest" ? [owner.public_key].concat(cardDevices()) : cardDevices().filter((k) => decisionWhat(k) === what));

  /** A file got whole into memory (a head, a list), at most `max` bytes. */
  async function fetchAll(fields, max) {
    const parts = [];
    await on(fields.kind === "blob" ? "file" : "ask", (l) => l.fileGet(fields, (c) => void parts.push(c), { from: 0, max }));
    return join(parts);
  }

  /**
   * A head opened as §3.3 says, by who may write it (§10.6): under the newest vault key with the
   * mark taken under it; under an older kept key only from a mark taken under that key. `base`:
   * the mark ({ vault_id, serial, statement }) or null for a first mark.
   */
  async function openHead(what, sha, base) {
    const data = await fetchAll({ kind: "head", what, sha256: sha }, limits.HEAD_MAX);
    if (shaHex(data) !== sha) throw new S.Refused("blob");
    let refused = null;
    for (let i = 0; i < vault.keys.length; i++) {
      const k = vault.keys[i];
      const at = base && base.vault_id === k.vault_id;
      if (i > 0 && !at) continue;
      try {
        const got = await S.openVaultDocument(k.key, what, data, allowed(what), at ? base.serial : null, at ? fromBase64(base.statement) : null);
        if (got.serial > Math.floor(now() / 1000) + limits.SERIAL_AHEAD_MAX) throw new S.Refused("serial"); // §5.5
        return { signer: toHex(got.signer), body: got.body, serial: got.serial, statement: got.statement, vault_id: k.vault_id };
      } catch (e) {
        if (!(e instanceof S.Refused)) throw e;
        refused = refused || e;
      }
    }
    throw refused || new S.Refused("key");
  }

  /** The list a head names, fetched and unsealed against what the head says (§5.4). */
  async function readList(ref) {
    if (!isObject(ref) || !S.isHex32(ref.blob) || !S.isHex32(ref.key) || !whole(ref.blob_bytes) || ref.blob_bytes > S.sealedLength(limits.LIST_MAX) + 65536) throw new S.Refused("shape");
    const data = await fetchAll({ kind: "blob", blob: ref.blob }, ref.blob_bytes);
    const body = S.readBody(await S.unsealStream(data, fromHex(ref.key), ref.size_bytes, ref.sha256, ref.blob_bytes, ref.blob));
    if (body.v !== 1) throw new S.Refused("shape");
    return plain(body);
  }

  const markOf = (got) => ({ vault_id: got.vault_id, serial: got.serial, statement: toBase64(got.statement) });

  /** For each version of `list` not seen before, its authors (§10.6): the signer of the first head that holds it, the line its `by` names, and `extra`. */
  function noteAuthors(list, signer, extra) {
    const keep = {};
    for (const e of Array.isArray(list.entries) ? list.entries : []) {
      if (!isObject(e)) continue;
      const v = versionOf(e);
      if (own(authors, v)) keep[v] = authors[v];
      else keep[v] = [...new Set([signer, lineKey(e)].concat(extra || []))].filter((k) => k).sort(cmp);
    }
    authors = keep;
  }

  /** The heads after this device's own up to the newest, oldest first, each opened and replacing the one before; null when they cannot be followed. */
  async function chainTo(what, mine0, theirs) {
    const list = [];
    let since = mine0.sha256;
    for (let i = 0; i < 64; i++) {
      let got;
      try {
        got = await on("ask", (l) => l.get("heads", { what, since }));
      } catch (e) {
        if (e instanceof DeputyNo) return null;
        throw e;
      }
      if (got.gone || !Array.isArray(got.heads)) return null;
      const page = got.heads.filter((h) => isObject(h) && S.isHex32(h.sha256));
      let reached = false;
      for (const h of page) {
        list.push(h);
        if (h.sha256 === theirs.sha256) {
          reached = true;
          break;
        }
      }
      if (reached || !page.length) break;
      since = page[page.length - 1].sha256;
    }
    if (!list.length || list[list.length - 1].sha256 !== theirs.sha256) return null;
    const out = [];
    let base = marks[what] || null;
    let prev = mine0.sha256;
    try {
      for (const h of list) {
        const got = await openHead(what, h.sha256, base);
        if (got.body.replaces !== prev) return null;
        const lst = isObject(got.body.list) ? await readList(got.body.list) : null;
        out.push({ got, list: lst, sha256: h.sha256 });
        base = markOf(got);
        prev = h.sha256;
      }
    } catch (e) {
      if (e instanceof S.Refused || e instanceof DeputyNo) return null;
      throw e;
    }
    return out;
  }

  /** The keys that could have written a head this device never saw (§10.6): the owner key and every device a card it held under this vault key named. */
  const gapKeys = () => [...new Set([owner.public_key].concat(seenDevices, cardDevices()))].sort(cmp);

  function setHead(what, got, list, sha, joined) {
    heads[what] = { sha256: sha, serial: got.serial, issued_at: got.body.issued_at, list, joined: !!joined };
    marks[what] = markOf(got);
  }

  /**
   * The newest head of `what` taken (§5.4, §10.6): from the first mark the box named, then by the
   * chain from this device's own mark; a chain it cannot follow is joined (manifest) or taken as the
   * owner key wrote it (state). A join is written only when the device writes anyway (§10.6).
   */
  async function takeHead(what, theirs) {
    if (!vault) return;
    if (first[what]) {
      const sha = first[what];
      try {
        const got = await openHead(what, sha, null);
        const list = await readList(got.body.list);
        if (what === "manifest") noteAuthors(list, got.signer);
        setHead(what, got, list, sha, false);
        delete first[what];
        wantsBox = false;
        await saveMarks();
        await saveLists();
      } catch (e) {
        if (e instanceof DeputyNo && e.status === 404) {
          // `gone` (a box over the owner's channel names heads the deputy need not keep): reads
          // nothing, and asks for a newer box (`get box`, and `get device` while the computer answers, §10.3).
          wantsBox = true;
          return;
        }
        throw e;
      }
    }
    const held = heads[what];
    if (asOwner && !first[what] && isObject(theirs) && S.isHex32(theirs.sha256) && (!held || (held.local && !held.sha256))) {
      // The owner's page holds no head of `what` while the deputy does (§11.2, §11.7): it posted one
      // and was closed before it kept it (the first turn after the cloud was made, or a recovered
      // page's first turn between its vault key and its first marks). The deputy's newest is taken
      // as the place to start, as a device takes the first mark its box names: opened by the vault
      // key and signed by a key that may write it, nothing else is believed of it. Otherwise every
      // write would go out with `replaces` null, be `stale` and never be taken, for good.
      const got = await openHead(what, theirs.sha256, null);
      const list = await readList(got.body.list);
      if (what === "manifest") noteAuthors(list, got.signer, gapKeys());
      setHead(what, got, list, theirs.sha256, false);
      await saveMarks();
      await saveLists();
      changed();
      return;
    }
    if (!held || !isObject(theirs) || !S.isHex32(theirs.sha256) || theirs.sha256 === held.sha256) return;
    const chain = await chainTo(what, held, theirs);
    if (chain) {
      for (const c of chain) if (what === "manifest") noteAuthors(c.list, c.got.signer);
      const last = chain[chain.length - 1];
      setHead(what, last.got, last.list, last.sha256, false);
    } else {
      let got;
      try {
        got = await openHead(what, theirs.sha256, marks[what] || null);
      } catch (e) {
        if (e instanceof S.Refused && e.message === "serial") {
          // Older than this device's mark (the deputy's store was put back, §5.4): its own next head goes on top.
          heads[what].over = theirs.sha256;
          await saveLists();
          return;
        }
        throw e;
      }
      const list = await readList(got.body.list);
      if (what === "manifest") {
        const joined = joinLists(held.list, list);
        noteAuthors(joined, got.signer, gapKeys());
        setHead(what, got, joined, theirs.sha256, true);
      } else setHead(what, got, list, theirs.sha256, false);
    }
    await saveMarks();
    await saveLists();
    changed();
  }

  /* ---- the state, the documents, the shut set (§10.9, §10.11) ---- */
  const stateList = () => (heads.state ? heads.state.list : {});
  const stateSerial = () => (heads.state ? heads.state.serial : 0);
  const appliedFor = (key) => {
    const a = stateList().applied;
    return isObject(a) && whole(a[key]) ? a[key] : 0;
  };

  async function takeDocuments() {
    let rows;
    try {
      rows = await pages("decisions", "heads", "device");
    } catch (e) {
      if (e instanceof DeputyNo && (e.status === 400 || e.status === 404)) return;
      throw e;
    }
    const devices = cardDevices();
    for (const h of rows) {
      const key = h.device;
      if (!S.isHex32(key) || !S.isHex32(h.sha256) || devices.indexOf(key) === -1) continue;
      if (key === me) {
        if (!mine.sha256) mine.sha256 = h.sha256;
        continue;
      }
      if (docs[key] && docs[key].sha256 === h.sha256) continue;
      const what = decisionWhat(key);
      try {
        const got = await openHead(what, h.sha256, marks[what] || null);
        const doc = readDecisionDocument(got.body, key);
        if (!doc) continue;
        docs[key] = { sha256: h.sha256, decisions: plain(doc.decisions), grants: plain(doc.grants), card: doc.card };
        marks[what] = markOf(got);
      } catch (e) {
        if (e instanceof S.Refused || (e instanceof DeputyNo && e.status === 404)) continue; // not taken: what was taken stands
        throw e;
      }
    }
    for (const key of Object.keys(docs)) if (devices.indexOf(key) === -1) delete docs[key];
    await saveMarks();
    await saveMine();
  }

  async function takeShut() {
    try {
      const got = await on("ask", (l) => l.get("shut"));
      shutRec.deputy = Array.isArray(got.shut) ? got.shut.filter((r) => isObject(r) && S.isHex32(r.key)).map((r) => ({ key: r.key, by: r.by, at: r.at })) : [];
    } catch (e) {
      if (!(e instanceof DeputyNo)) throw e;
    }
    const s = shutSet(shutRec.deputy, stateList().shut, shutRec.seen, stateSerial());
    shutRec.seen = s.seen;
    await saveShut();
  }
  const shutKeys = () => {
    const got = shutSet(shutRec.deputy, stateList().shut, shutRec.seen, stateSerial()).shut;
    // After a take-over (§11.8): the keys the device held shut, until the first state the owner key writes holds them.
    const t = tookOverRecord();
    const more = t && Array.isArray(t.shut) ? t.shut.filter((k) => isHex(k, 64) && got.indexOf(k) === -1) : [];
    return more.length ? got.concat(more).sort(cmp) : got;
  };

  function documents() {
    const out = Object.keys(docs).map((k) => ({ device: k, decisions: docs[k].decisions }));
    out.push({ device: me, decisions: mine.decisions });
    return out;
  }
  /** The effective state (§10.9): the owner key's state, every document of a device on the card, the shut set. */
  function effective() {
    const st = stateList();
    const eff = effectiveState(st, documents(), shutKeys(), { devices: cardDevices() }, { parseTime: S.parseTime });
    eff.live = st.live === true;
    return eff;
  }

  /* ---- writing the manifest (§10.7) ---- */

  /** The next serial of a vault document of `what`: above every one written or taken under the newest vault key (§5.5). */
  function nextSerialOf(what) {
    const m = marks[what];
    const last = m && vault && m.vault_id === vault.keys[0].vault_id ? m.serial : null;
    return S.nextSerial(last, now());
  }

  /**
   * A sealed stream of `bytes` put whole (a list): its reference as a head names it. `pad`: the state
   * list, padded with Part I §3.1's zero bytes to a whole number of STATE_PAD, so that the deputy
   * cannot tell from its length who was taken in, refused or answered (review 3b-4, finding 2).
   */
  async function putSealed(bytes, pad = false) {
    const s = new S.StreamSealer(null, null, pad ? statePadding : 0);
    const out = join([s.update(bytes), s.finish()]);
    await on("file", (l) => l.filePut({ kind: "blob", blob: s.blob }, out.length, (at, n) => Promise.resolve(out.subarray(at, at + n))));
    return { blob: s.blob, blob_bytes: s.blob_bytes, size_bytes: s.size_bytes, sha256: s.sha256, key: toHex(s.key) };
  }

  /** A head of `what` put and posted on the small-posts session (§5.2); gives its SHA-256, or throws DeputyNo (`stale` carries the newest). */
  async function postHead(what, sealed, replaces, listBlob, blobs) {
    const sha = shaHex(sealed);
    await on("small", async (l) => {
      await l.filePut({ kind: "head", what, sha256: sha }, sealed.length, (at, n) => Promise.resolve(sealed.subarray(at, at + n)));
      let body = { what, sha256: sha, replaces, list: listBlob, blobs };
      if (enc.encode(JSON.stringify(body)).length > 200 * 1024) {
        const names = enc.encode(JSON.stringify({ blobs }));
        await l.filePut({ kind: "names", sha256: shaHex(names) }, names.length, (at, n) => Promise.resolve(names.subarray(at, at + n)));
        body = { what, sha256: sha, replaces, list: listBlob, names: shaHex(names) };
      }
      return l.post("head", body);
    });
    return sha;
  }

  const blobsOf = (list) => [...new Set(list.entries.filter((e) => isObject(e) && e.removed === false && S.isHex32(e.blob)).map((e) => e.blob))];

  /**
   * One write of the manifest (§10.7): `edit(list, serial)` changes a copy of the list held; the
   * list and the head are sealed, put and posted with `replaces` the head held. On `stale` the newest
   * head is taken (by the chain, or joined) and the edit made again on it; a second `stale` waits
   * DEVICE_RETRY and starts again from the head.
   */
  async function writeManifest(edit, { first = false } = {}) {
    let stale = 0;
    for (let attempt = 0; attempt < 6; attempt++) {
      // The owner's page writes the first head itself when the deputy holds none (§11.2).
      // (Also when its first turn was cut before it: a head the deputy already holds makes this one `stale`, and that head is taken, takeHead.)
      const base = heads.manifest || ((first || deputy) && asOwner ? { list: { v: 1, seen: {}, read: {}, entries: [] }, serial: 0, sha256: null } : null);
      if (!base) throw deviceError("no-mark", "the device holds no head of the manifest yet: waits for the computer");
      if (behind) throw deviceError("behind", "the device waits for the new vault key");
      const serial = Math.max(nextSerialOf("manifest"), base.serial + 1);
      const next = edit(plain(base.list), serial);
      const seen = Object.assign({}, isObject(next.seen) ? next.seen : {});
      seen[lineId()] = serial;
      const read = Object.assign({}, isObject(next.read) ? next.read : {});
      read[lineId()] = Object.assign({}, seen);
      const list = { v: 1, seen, read, entries: next.entries };
      for (const k of Object.keys(next)) if (["v", "seen", "read", "entries"].indexOf(k) === -1) list[k] = next[k];
      const ref = await putSealed(S.writeBody(list));
      const replaces = base.over || base.sha256;
      const sealed = await S.sealVaultDocument(vault.keys[0].key, "manifest", identity, serial, now(), { replaces, list: ref });
      try {
        const sha = await postHead("manifest", sealed, replaces, ref.blob, blobsOf(list));
        const statement = await S.vaultOpenWith(vault.keys[0].key, "manifest", sealed);
        noteAuthors(list, me);
        heads.manifest = { sha256: sha, serial, issued_at: S.formatTime(now()), list, joined: false };
        marks.manifest = { vault_id: vault.keys[0].vault_id, serial, statement: toBase64(statement) };
        await saveMarks();
        await saveLists();
        changed();
        return list;
      } catch (e) {
        if (!(e instanceof DeputyNo) || e.word !== "stale") throw e;
        stale++;
        if (stale >= 2) {
          await sleep(limits.DEVICE_RETRY);
          stale = 0;
        }
        const newest = e.body && isObject(e.body.head) ? e.body.head : null;
        if (newest) {
          if (heads.manifest && heads.manifest.over) delete heads.manifest.over;
          await takeHead("manifest", newest);
        }
      }
    }
    throw deviceError("stale", "the manifest could not be written");
  }

  /* ---- adding a file (§10.7) ---- */
  const KINDS = ["DOCUMENT", "IMAGE", "VIDEO", "AUDIO", "ARCHIVE", "CONTACT_CARD", "LINK"];
  async function sliceOf(data, at, n) {
    if (data instanceof Uint8Array) return data.subarray(at, at + n);
    return new Uint8Array(await data.slice(at, at + n).arrayBuffer());
  }

  /**
   * Adds a file (§10.7, steps 1 to 5): `data` is bytes or a Blob, `place` share or library. Sealed
   * into sealing/<job>.part with a new file key and salt kept wrapped and sealed in
   * sealing/<job>.json, put from `have`, then written in a head; the sealing is deleted when the
   * head is in. A put that was cut goes on with the same bytes from `resume()`. Gives the entry.
   */
  async function add({ name, place = "share", data, modified = null, onProgress = null }) {
    await start();
    if (["share", "library"].indexOf(place) === -1) throw deviceError("bad-input", "a place is share or library");
    if (!plainName(name)) throw deviceError("name", "not a file name a remote may use");
    const size = data instanceof Uint8Array ? data.length : data && typeof data.size === "number" ? data.size : -1;
    if (size < 0) throw deviceError("bad-input", "the file is bytes or a Blob");
    if (size > limits.PAGE_FILE_MAX) throw deviceError("too-big", "at most 200 MiB from a page");
    // The owner's page with a deputy writes the first head itself (§11.2): a file added before its first turn is done is not refused.
    // An owner's page with no deputy yet has no cloud to put a file in (§11.2): said as such, not as a head it waits for.
    if (asOwner && !deputy) throw deviceError("no-deputy", "the cloud is not made yet");
    if (!heads.manifest && !(asOwner && deputy && vault)) throw deviceError("no-mark", "the device holds no head of the manifest yet");
    const st = await on("ask", (l) => l.get("state"));
    if (whole(st.storage) && whole(st.used) && S.sealedLength(size) > st.storage - st.used) throw deviceError("full", "Molnet är fullt");
    const job = randomHex(8);
    const fileKey = random(32);
    const salt = random(32);
    const head = await sliceOf(data, 0, 8192);
    const sn = airlock.sniff(head, name);
    const kind = sn && !sn.executable && !airlockDefault.programName(name) ? KINDS.find((k) => sn.kinds.indexOf(k) !== -1) || null : null;
    const meta = { name, place, kind, title: codeSlice(name, 120), modified: whole(modified) ? modified : Math.floor(now() / 1000) };
    const json = storage.file("sealing/" + job + ".json");
    // The file key wrapped by `wrap` and the salt sealed with `keep` (§10.4), once: the key's bytes are wiped once the sealer has them.
    const kept = { job, key: toBase64(await wrapRaw(keys.wrap, fileKey)), salt: toBase64(await keepSeal(keys.keep, toHex(salt))), meta: toBase64(await keepSeal(keys.keep, meta)) };
    const writeJson = (more) => json.write(enc.encode(JSON.stringify(Object.assign({}, kept, more))));
    await writeJson({ state: "sealing" });
    const part = storage.file("sealing/" + job + ".part");
    await part.write(new Uint8Array(0));
    const sealer = new S.StreamSealer(fileKey, salt);
    fileKey.fill(0);
    for (let at = 0; at < size; at += 16 * S.PIECE) await part.append(sealer.update(await sliceOf(data, at, Math.min(16 * S.PIECE, size - at))));
    await part.append(sealer.finish());
    const sealed = { blob: sealer.blob, blob_bytes: sealer.blob_bytes, size_bytes: sealer.size_bytes, sha256: sealer.sha256 };
    await writeJson({ state: "put", sealed: toBase64(await keepSeal(keys.keep, sealed)) });
    sending.set(job, { name: meta.name, place: meta.place, size_bytes: sealed.size_bytes });
    return putJob(job, onProgress);
  }

  /**
   * A sealing put from `have` (§10.7, step 4), then written in a head (step 5): at once when this
   * device wrote no head of added files in the last PAGE_HEAD_EVERY, otherwise with the others that
   * wait (`due`), in one head when that time is up (`flushHeads`) or at once when the page goes to
   * the background. Its files are deleted once the head that names its blob is in. Gives the entry,
   * or `{later: true, …}` for a file whose head waits.
   */
  async function putJob(job, onProgress) {
    const json = storage.file("sealing/" + job + ".json");
    const j = JSON.parse(dec.decode(await json.read(0, await json.size())));
    if (j.state !== "put") {
      // Sealed only in part (the page closed while sealing): the file is no longer in hand.
      sending.delete(job);
      await json.remove();
      await storage.file("sealing/" + job + ".part").remove();
      return null;
    }
    const sealed = await keepOpen(keys.keep, fromBase64(j.sealed));
    const meta = await keepOpen(keys.keep, fromBase64(j.meta));
    const part = storage.file("sealing/" + job + ".part");
    progress = onProgress;
    try {
      await on("file", (l) => l.filePut({ kind: "blob", blob: sealed.blob }, sealed.blob_bytes, (at, n) => part.read(at, n)));
    } finally {
      progress = null;
    }
    if (due.indexOf(job) === -1) due.push(job);
    if (limits.PAGE_HEAD_EVERY > 0 && now() - lastAddHead < limits.PAGE_HEAD_EVERY) {
      changed();
      return { later: true, job, place: meta.place, name: meta.name, size_bytes: sealed.size_bytes };
    }
    const named = await nameDue();
    return named.find((e) => e.blob === sealed.blob) || null;
  }

  /** Every file whose blob is whole and whose head waits, written in one head (§10.7, step 5); their sealings deleted once it is in. */
  async function nameDue() {
    const jobs = due.slice();
    if (!jobs.length) return [];
    const rows = [];
    for (const job of jobs) {
      const json = storage.file("sealing/" + job + ".json");
      let j = null;
      try {
        j = JSON.parse(dec.decode(await json.read(0, await json.size())));
      } catch (e) {
        j = null;
      }
      if (!j || j.state !== "put") continue;
      rows.push({ job, sealed: await keepOpen(keys.keep, fromBase64(j.sealed)), meta: await keepOpen(keys.keep, fromBase64(j.meta)), key: toHex(await unwrapFileKey(keys.wrap, fromBase64(j.key))) });
    }
    const out = [];
    const before = grantsNow();
    if (rows.length) {
      await writeManifest((list, serial) => {
        out.length = 0;
        for (const r of rows) {
          const taken = new Set(list.entries.filter((e) => isObject(e) && e.removed === false && e.place === r.meta.place).map((e) => e.name));
          const entry = { id: randomHex(8), place: r.meta.place, name: freeName(r.meta.name, taken), size_bytes: r.sealed.size_bytes, sha256: r.sealed.sha256, modified: r.meta.modified, blob: r.sealed.blob, blob_bytes: r.sealed.blob_bytes, key: r.key, kind: airlockDefault.programName(r.meta.name) ? null : r.meta.kind, title: r.meta.title, by: lineId(), head: serial, removed: false };
          list.entries.push(entry);
          out.push(entry);
        }
        return list;
      });
      lastAddHead = now();
    }
    for (const job of jobs) {
      due.splice(due.indexOf(job), 1);
      sending.delete(job);
      await storage.file("sealing/" + job + ".json").remove();
      await storage.file("sealing/" + job + ".part").remove();
    }
    if (rows.length) await regrant(before);
    changed();
    return out;
  }

  /**
   * The head of the files that wait (§10.7, step 5): written when PAGE_HEAD_EVERY has passed since
   * this device's last head of added files, or at once with `now` (the page going to the
   * background: `visibilitychange` to hidden, `pagehide`). Gives the entries written.
   */
  async function flushHeads({ now: atOnce = false } = {}) {
    await start();
    if (!due.length) return [];
    if (!atOnce && limits.PAGE_HEAD_EVERY > 0 && now() - lastAddHead < limits.PAGE_HEAD_EVERY) return [];
    return nameDue();
  }
  /** Milliseconds until the head of the files that wait is due, or null when none waits. */
  const headDue = () => (due.length ? Math.max(0, lastAddHead + limits.PAGE_HEAD_EVERY - now()) : null);

  /** Every sealing whose put was cut, put again from `have` with the same bytes (§10.7, step 4); gives the entries written in a head now. */
  async function resume() {
    await start();
    const out = [];
    for (const name of await listFiles("sealing/")) {
      if (!name.endsWith(".json")) continue;
      const job = name.slice("sealing/".length, -".json".length);
      if (due.indexOf(job) !== -1) continue; // whole at the deputy: waits for its head
      const e = await putJob(job, null);
      if (e && !e.later) out.push(e);
    }
    return out.concat(await flushHeads());
  }

  /** *Avbryt* on a file going up: `drop` of its blob (which deletes the part at the deputy, §10.5), and the sealing deleted. */
  async function cancel(job) {
    const json = storage.file("sealing/" + job + ".json");
    const j = JSON.parse(dec.decode(await json.read(0, await json.size())));
    if (j.sealed) {
      const sealed = await keepOpen(keys.keep, fromBase64(j.sealed));
      try {
        await on("small", (l) => l.post("drop", { blobs: [sealed.blob], notes: [], requests: [] }));
      } catch (e) {
        if (!(e instanceof DeputyNo)) throw e;
      }
    }
    if (due.indexOf(job) !== -1) due.splice(due.indexOf(job), 1);
    sending.delete(job);
    await json.remove();
    await storage.file("sealing/" + job + ".part").remove();
  }

  /* ---- removing a file (§10.7) ---- */
  async function remove(id) {
    await start();
    const base = heads.manifest;
    const e = base ? base.list.entries.find((x) => isObject(x) && x.id === id && x.removed === false) : null;
    if (!e) throw deviceError("gone", "no such file");
    const before = grantsNow();
    const blob = e.blob;
    // 1. The withdrawal first, on the small-posts session (§5.6).
    try {
      await on("small", (l) => l.post("withdraw", { blobs: [blob] }));
    } catch (err) {
      if (err instanceof DeputyNo) throw err;
      queue.push({ op: "withdraw", blobs: [blob] }, { op: "remove", id });
      await saveQueue();
      return { later: true };
    }
    // 2. Every grant that named it signed again, from the list with the removal in it (it only narrows).
    const without = plain(base.list);
    for (const x of without.entries) if (isObject(x) && x.id === id) x.removed = true;
    await regrant(before, { list: without });
    // 3. The removal written (`blob` and `key` kept).
    await writeManifest((list, serial) => {
      for (const x of list.entries) if (isObject(x) && x.id === id && x.removed === false) Object.assign(x, { removed: true, by: lineId(), head: serial });
      return list;
    });
    // 4. Once the head is in, the blob to the dropped place.
    let freed = true;
    try {
      await on("small", (l) => l.post("drop", { blobs: [blob], notes: [], requests: [] }));
    } catch (err) {
      // 507 `storage` (the device's share of the dropped place is full), or 403 `owner` (something
      // at the deputy still names the blob: a grant this device could not sign again, §10.5): the
      // room comes back when the computer is on. *Frigörs i molnet när datorn är på*.
      if (!(err instanceof DeputyNo)) throw err;
      freed = false;
    }
    return { later: false, freed };
  }

  /** What waits in `queue` posted, withdrawals first (§10.4, §10.7). */
  async function postQueue() {
    queue.sort((a, b) => (a.op === "withdraw" ? 0 : 1) - (b.op === "withdraw" ? 0 : 1));
    let wrote = false; // one document holds every decision pending: written once a round
    while (queue.length) {
      const q = queue[0];
      if (q.op === "withdraw") await on("small", (l) => l.post("withdraw", { blobs: q.blobs }, q.once));
      else if (q.op === "remove") {
        queue.shift();
        await saveQueue();
        const base = heads.manifest;
        if (base && base.list.entries.some((x) => isObject(x) && x.id === q.id && x.removed === false)) await remove(q.id);
        continue;
      } else if (q.op === "document") {
        if (!wrote) await writeDocument();
        wrote = true;
        // A narrowing decision pressed while the deputy could not be reached is carried out now, as
        // it would have been at once (§10.9): kept sealed in `mine.carry` until it is.
        const c = whole(q.n) && isObject(mine.carry) && own(mine.carry, String(q.n)) ? mine.carry[String(q.n)] : null;
        if (c) {
          await carryOut(c.d, c);
          delete mine.carry[String(q.n)];
          await saveMine();
        }
      }
      queue.shift();
      await saveQueue();
    }
  }

  /* ---- grants (§10.8) ---- */
  function authorsById(list) {
    const out = {};
    for (const e of list.entries) if (isObject(e) && typeof e.id === "string") out[e.id] = own(authors, versionOf(e)) ? authors[versionOf(e)] : [owner.public_key, lineKey(e)].filter((k) => k);
    return out;
  }
  function itemsFor(friend, eff, list) {
    return grantItems({ list, authors: authorsById(list), state: eff, friend, now: now(), shut: shutKeys(), card: { owner: owner.public_key, devices: vouchers() }, itemsMax: limits.GRANT_ITEMS_MAX }, { parseTime: S.parseTime, formatTime: S.formatTime });
  }
  /** What each friend may have now, by §10.8's function: { friend: JSON of items and left_out }. */
  function grantsNow(list) {
    const out = {};
    if (!heads.manifest || !heads.state) return out;
    const eff = effective();
    for (const f of Object.keys(eff.friends)) out[f] = JSON.stringify(itemsFor(f, eff, list || heads.manifest.list));
    return out;
  }
  /**
   * Signs again the grant of every friend whose items changed since `before` (§10.8: only for the
   * friends that change); `list`: the list the grants are made from, when it is not the one held
   * (a removal not written yet).
   */
  async function regrant(before, { afterShut = false, only = null, list = null } = {}) {
    const after = grantsNow(list);
    const friends = only || Object.keys(after).filter((f) => before[f] !== after[f]);
    const signed = [];
    for (const f of friends) if (await signGrant(f, { afterShut, list })) signed.push(f);
    if (signed.length) {
      if (asOwner) await writeState(null);
      else await writeDocument();
    }
    return signed;
  }

  let friendCards = null;
  /**
   * A friend's newest card, read by §4.1 with the key held for the friend: the deputy's (`get
   * cards`, what the friend's own agent handed it, §6.1) and, on the owner's page, the one the page
   * took in a meeting (ownerSt.cards), the one with the higher serial.
   */
  async function cardOfFriend(friend, key) {
    let best = null;
    const tryCard = async (b64) => {
      try {
        const body = await S.acceptCard(fromBase64(b64), key, now());
        if (!best || body.serial > best.serial) best = body;
      } catch (e) {
        /* not a card §4.1 takes with this key */
      }
    };
    if (asOwner && ownerSt && isObject(ownerSt.cards) && isObject(ownerSt.cards[friend]) && typeof ownerSt.cards[friend].card === "string") await tryCard(ownerSt.cards[friend].card);
    if (deputy) {
      try {
        if (!friendCards) friendCards = await pages("cards", "cards", "dap_id");
      } catch (e) {
        if (!asOwner || !best) throw e;
        friendCards = null;
      }
      const row = (friendCards || []).find((r) => isObject(r) && r.dap_id === friend);
      if (row && typeof row.card === "string") await tryCard(row.card);
    }
    return best;
  }

  /** The highest grant serial for `friend` this device knows (§10.8): the state's, every document's, its own. */
  function lastGrantSerial(friend) {
    const st = stateList();
    const all = [isObject(st.grants) ? st.grants[friend] : null, isObject(mine.grants[friend]) ? mine.grants[friend].serial : null];
    for (const k of Object.keys(docs)) {
      const g = docs[k].grants;
      if (isObject(g) && isObject(g[friend])) all.push(g[friend].serial);
    }
    const ok = all.filter(whole);
    return ok.length ? Math.max.apply(null, ok) : null;
  }

  /** One friend's grant signed by this device's key, boxed to the friend's sealing key, put and posted (§6.4, §10.8). */
  async function signGrant(friend, { afterShut = false, list = null } = {}) {
    const eff = effective();
    const f = eff.friends[friend];
    if (!isObject(f) || !isHex(f.public_key, 64) || !heads.manifest) return false;
    const fc = await cardOfFriend(friend, f.public_key);
    if (!fc) return false; // an older DAP-Share, or no card yet: no grant (§6.4)
    const { items, left_out } = itemsFor(friend, eff, list || heads.manifest.list);
    const t = now();
    const serial = grantSerial(lastGrantSerial(friend), t, afterShut, limits.SERIAL_AHEAD_MAX, { nextSerial: S.nextSerial });
    const expires_at = S.formatTime(t + limits.GRANT_DAYS);
    const body = { v: 1, owner: owner.dap_id, friend, serial, issued_at: S.formatTime(t), expires_at, left_out, items };
    const statement = await S.signStatement(identity, "grant", S.writeBody(body));
    let boxed;
    try {
      boxed = S.boxSeal(fromHex(fc.sealing_key), S.context("grant", owner.dap_id, friend), statement);
    } catch (e) {
      return false;
    }
    try {
      await on("small", async (l) => {
        await l.filePut({ kind: "grant", friend }, boxed.length, (at, n) => Promise.resolve(boxed.subarray(at, at + n)));
        await l.post("grant", { friend, sha256: shaHex(boxed), blobs: items.map((i) => ({ id: i.blob, until: i.until === undefined ? null : i.until })), serial_hint: serial });
      });
    } catch (e) {
      if (e instanceof DeputyNo && e.word === "friends") return false; // not on the deputy's list
      throw e;
    }
    mine.grants[friend] = { serial, expires_at };
    if (asOwner) {
      ownerSt.grants[friend] = { serial, expires_at, digest: JSON.stringify([items, left_out]), card: card.serial, at: t, blobs: items.map((i) => i.blob) };
      await saveOwner();
    }
    await saveMine();
    return true;
  }

  /** A friend's grant signed again when the newest it knows of ends within GRANT_RENEW_DAYS (§10.8), by its end, never its serial. */
  async function renewGrants() {
    if (!heads.manifest || !heads.state) return [];
    const st = stateList();
    const due = [];
    for (const friend of Object.keys(effective().friends)) {
      const ends = [];
      if (isObject(st.grants_end) && typeof st.grants_end[friend] === "string") ends.push(st.grants_end[friend]);
      if (isObject(mine.grants[friend])) ends.push(mine.grants[friend].expires_at);
      for (const k of Object.keys(docs)) if (isObject(docs[k].grants) && isObject(docs[k].grants[friend])) ends.push(docs[k].grants[friend].expires_at);
      let end = null;
      for (const e of ends) {
        try {
          const v = S.parseTime(e);
          if (end === null || v > end) end = v;
        } catch (x) {
          /* not a time */
        }
      }
      if (end !== null && end - now() < limits.GRANT_RENEW_DAYS) due.push(friend);
    }
    return due.length ? regrant({}, { only: due }) : [];
  }

  /* ---- the decision document (§10.9) ---- */
  const pendingWide = () => mine.decisions.filter((d) => DECISION_KINDS[d.kind][0] === "wide").length;

  /** This device's decision document written and posted on the small-posts session (§10.9). */
  async function writeDocument() {
    if (!vault || !card) throw deviceError("no-vault", "no vault key yet");
    const applied = appliedFor(me);
    mine.decisions = mine.decisions.filter((d) => d.n > applied);
    for (let attempt = 0; attempt < 3; attempt++) {
      const serial = nextSerialOf(myWhat);
      const replaces = mine.sha256 || null;
      const body = { replaces, device: me, card: card.serial, decisions: mine.decisions, next: mine.next, grants: mine.grants };
      // Padded to a whole DECISION_PAD with a member every reader leaves alone (§10.9 reads only its
      // own), so that the deputy cannot tell a yes from a no by the document's length (review 3b-4).
      body.pad = " ".repeat(decisionPadding(S.writeBody(Object.assign({ pad: "" }, body)).length));
      const sealed = await S.sealVaultDocument(vault.keys[0].key, myWhat, identity, serial, now(), body);
      try {
        const sha = await postHead(myWhat, sealed, replaces, null, []);
        const statement = await S.vaultOpenWith(vault.keys[0].key, myWhat, sealed);
        mine.sha256 = sha;
        marks[myWhat] = { vault_id: vault.keys[0].vault_id, serial, statement: toBase64(statement) };
        await saveMarks();
        await saveMine();
        return sha;
      } catch (e) {
        if (!(e instanceof DeputyNo) || e.word !== "stale") throw e;
        mine.sha256 = e.body && isObject(e.body.head) ? e.body.head.sha256 : null;
      }
    }
    throw deviceError("stale", "the decision document could not be written");
  }

  /** The deputy's friends list less `dap_id` (and its `asked` less it), from the list it just read (§10.5). */
  async function narrowFriends(dapId, { asked = true, friends = true } = {}) {
    for (let i = 0; i < 4; i++) {
      const g = await on("ask", (l) => l.get("friends"));
      const fs = Array.isArray(g.friends) ? g.friends : [];
      const as = Array.isArray(g.asked) ? g.asked : [];
      if (!(friends && fs.some((f) => f.dap_id === dapId)) && !(asked && as.indexOf(dapId) !== -1)) return;
      try {
        await on("small", (l) => l.post("friends", { friends: friends ? fs.filter((f) => f.dap_id !== dapId) : fs, asked: asked ? as.filter((x) => x !== dapId) : as, seq: g.seq }));
        return;
      } catch (e) {
        if (!(e instanceof DeputyNo) || e.word !== "stale") throw e;
      }
    }
  }

  /**
   * A decision the owner pressed (§10.9), of the closed list. A narrowing one is carried out at the
   * deputy at once (a friend blocked or removed off its list, a share stopped withdrawn and its
   * grants signed again); `share` is carried out by signing grants; `unblock` and `ask` wait for
   * the computer. Gives the decision.
   */
  async function decide(kind, members) {
    await start();
    if (asOwner) return ownerDecide(kind, members);
    if (!own(DECISION_KINDS, kind)) throw deviceError("kind", "not a decision kind");
    // `accept` and `decline` (part 3b-4) only when the newest state says the owner key does them
    // (`answers`, §11.12, 1.2): a computer of 3b-3 would refuse them `kind`.
    if ((kind === "accept" || kind === "decline") && !(heads.state && isObject(stateList()) && stateList().answers === 1)) throw deviceError("kind", "the owner key does not answer requests from devices yet");
    const d = Object.assign({ n: mine.next, issued_at: S.formatTime(now()), basis: stateSerial(), kind }, members);
    if (readDecision(d, { parseTime: S.parseTime }) === null || decisionBytes(d) > DECISION_MAX) throw deviceError("kind", "not a decision of the closed list");
    const way = DECISION_KINDS[kind][0];
    if (way === "wide" && pendingWide() >= PENDING_WIDE) throw deviceError("too-many", "Telefonen har för många beslut som väntar på datorn");
    const sh0 = heads.state ? effective().shares.find((x) => x.id === d.id) : null;
    // What carrying it out at the deputy needs, taken before the decision is in the effective state.
    const c = { d: plain(d), before: grantsNow(), entries: sh0 ? sh0.items.map((it) => it.entry) : [] };
    mine.decisions.push(d);
    mine.next++;
    await saveMine();
    try {
      await writeDocument();
    } catch (e) {
      if (e instanceof DeputyNo || e.code === "removed" || e.code === "shut") throw e;
      // Not reached: the document and what it narrows wait together, the narrowing sealed with
      // `keep` in `mine` (the grants' items name blobs), and are done when the deputy answers again.
      if (!isObject(mine.carry)) mine.carry = {};
      mine.carry[String(d.n)] = c;
      await saveMine();
      queue.push({ op: "document", n: d.n });
      await saveQueue();
      return d;
    }
    await carryOut(d, c);
    return d;
  }

  /** A decision carried out at the deputy (§10.9): a friend off its list, a share withdrawn, the grants signed again. */
  async function carryOut(d, c) {
    const kind = d.kind;
    if (kind === "block" || kind === "remove") await narrowFriends(d.dap_id, { asked: kind === "block" });
    else if (kind === "unask") await narrowFriends(d.dap_id, { friends: false });
    else if (kind === "stop-share" || kind === "stop-share-for") {
      const after = grantsNow();
      const still = new Set();
      for (const f of Object.keys(after)) for (const i of JSON.parse(after[f]).items) still.add(i.blob);
      const blobs = [];
      if (heads.manifest) for (const id of c.entries || []) {
        const e = heads.manifest.list.entries.find((x) => isObject(x) && x.id === id);
        if (e && S.isHex32(e.blob) && !still.has(e.blob) && blobs.indexOf(e.blob) === -1) blobs.push(e.blob);
      }
      if (blobs.length) await on("small", (l) => l.post("withdraw", { blobs }));
    }
    if (DECISION_KINDS[kind][0] !== "record") await regrant(c.before || {});
  }

  /* ---- shut (§10.11) ---- */
  /** *Stäng ute <namn>*: `post shut`, the `shut` decision, and the grants the shut key had posted signed again above its marks. */
  async function shut(key) {
    await start();
    if (asOwner) throw deviceError("bad-input", "the owner key shuts nobody: it takes a device off the card (§11.6)");
    if (cardDevices().indexOf(key) === -1 || key === me) throw deviceError("bad-input", "a device on the card, not this one");
    await on("small", (l) => l.post("shut", { key }));
    await decide("shut", { key });
    await takeShut();
    // The friends whose grant the deputy deleted (it was the shut key's) get one at once (§10.8).
    const have = new Set((await pages("grants", "grants", "friend")).map((g) => g.friend));
    const due = Object.keys(effective().friends).filter((f) => !have.has(f));
    return regrant({}, { afterShut: true, only: due });
  }
  /** The shut cover's one answer (§10.11): `post shut` of the key that shut this one, once, on the owner's press. */
  async function shutBack() {
    if (asOwner || !shutInfo || !shutInfo.shut_back || !S.isHex32(shutInfo.shut_by)) throw deviceError("bad-input", "no shut back to give");
    const l = await deputyLine({ deputy, door: doorOf(), identity, install, WebSocketImpl, openLink, limits });
    try {
      await l.post("shut", { key: shutInfo.shut_by });
    } finally {
      l.close();
    }
    // Its decision cannot be posted while this key is shut: it waits in `mine`.
    const d = { n: mine.next, issued_at: S.formatTime(now()), basis: stateSerial(), kind: "shut", key: shutInfo.shut_by };
    mine.decisions.push(d);
    mine.next++;
    await saveMine();
    shutInfo = Object.assign({}, shutInfo, { shut_back: false });
    changed();
    return d;
  }

  /* ---- the inbox (§10.10) ---- */
  const today = () => S.formatTime(now()).slice(0, 10);
  function dayCount() {
    if (notes.day.date !== today()) notes.day = { date: today(), bytes: 0, notes: 0 };
    return notes.day;
  }
  const dayBytes = () => (whole(notes.dayBytes) ? Math.min(notes.dayBytes, limits.PAGE_DAY_BYTES_MAX) : limits.PAGE_DAY_BYTES);

  async function sealingPrivates() {
    const out = [];
    for (const k of vault.keys) out.push((await S.sealingKeypairWith(k.key))[0]);
    return out;
  }

  /** One note judged in §10.10's order: held for the computer, dropped, or taken. */
  async function judge(row) {
    const hold = (why) => ({ what: "hold", why });
    const drop = (why) => ({ what: "drop", why });
    let statement;
    try {
      statement = await S.boxOpenWith(await sealingPrivates(), S.context("delivery", row.from, owner.dap_id), fromBase64(row.note), limits.NOTE_MAX);
    } catch (e) {
      return hold("box"); // it may be sealed to a newer vault key
    }
    let signer;
    let body;
    try {
      [signer, body] = await S.verifyStatement(statement, "delivery", limits.NOTE_MAX);
    } catch (e) {
      return drop("signature");
    }
    signer = toHex(signer);
    if (body.v !== 1 || body.to !== owner.dap_id || body.from !== row.from) return drop("names");
    let issued;
    let expires;
    try {
      issued = S.parseTime(body.issued_at);
      expires = S.parseTime(body.expires_at);
    } catch (e) {
      return drop("time");
    }
    const t = now();
    if (issued > t + limits.NOTE_AHEAD || expires <= issued || expires > issued + limits.NOTE_DAYS || expires <= t) return drop("time");
    if (!isObject(body.item) || !isHex(body.note, 32) || !S.isHex32(body.blob) || !S.isHex32(body.key) || !whole(body.blob_bytes)) return drop("shape");
    // A blob whose length is not the sealed length of the file it names never opens: held for the
    // computer (only the owner key drops a note because it would not open), never fetched (§10.10).
    if (!whole(body.item.size_bytes) || body.blob_bytes !== S.sealedLength(body.item.size_bytes)) return hold("shape");
    const eff = effective();
    const f = eff.friends[body.from];
    if (!isObject(f)) return hold("friend");
    if (signer !== f.public_key) {
      friendCards = null;
      const fc = await cardOfFriend(body.from, f.public_key);
      if (!fc || !fc.devices.some((d) => d.public_key === signer)) return hold("signer");
    }
    if (own(notes.seen, body.note) && notes.seen[body.note] !== row.slot) return hold("seen");
    return { what: "take", body: plain(body), statement, signer, friendKey: signer === f.public_key };
  }

  /** The inbox read (§10.10), a page at a time; notes judged, dropped when no later state can change them, and fetched to be checked within the day's ceilings. */
  async function readInbox() {
    if (!vault || !heads.state) return;
    const rows = await pages("inbox", "notes", "slot");
    const slots = new Set(rows.map((r) => r.slot));
    for (const k of [...inbox.keys()]) {
      if (slots.has(k)) continue;
      inbox.delete(k);
      // A note gone from the inbox (let in or dropped by another device or the computer): what was held of it goes too.
      await storage.file("held/" + k).remove();
      await storage.file("held/" + k + ".sealed").remove();
    }
    const drops = [];
    for (const row of rows) {
      if (!isObject(row) || !isHex(row.slot, 16) || typeof row.note !== "string") continue;
      const did = notes.did[row.slot];
      if (did === "let-in" || did === "discarded" || did === "dropped") continue;
      if (inbox.has(row.slot) && inbox.get(row.slot).what === "take") continue;
      const j = await judge(row);
      if (j.what === "drop") {
        drops.push(row.slot);
        notes.did[row.slot] = "dropped";
        continue;
      }
      if (j.what === "take") notes.seen[j.body.note] = row.slot;
      inbox.set(row.slot, Object.assign({ slot: row.slot, from: row.from, until: row.until, colour: null, checked: false }, j));
    }
    if (drops.length) {
      try {
        await on("small", (l) => l.post("drop", { blobs: [], notes: drops, requests: [] }));
      } catch (e) {
        if (!(e instanceof DeputyNo)) throw e;
      }
    }
    await saveNotes();
    // What is fetched by itself (§10.10): at most PAGE_AUTO_FETCH, or from a friend at level 2 or 3 (not paused); in the order of issued_at.
    const eff = effective();
    const taken = [...inbox.values()].filter((n) => n.what === "take" && !n.checked).sort((a, b) => cmp(a.body.issued_at, b.body.issued_at));
    for (const n of taken) {
      const f = eff.friends[n.body.from];
      const standing = isObject(f) && effectiveLevel(f) >= 2;
      // A note that would not open (or could not be fetched) is not fetched again by itself: only on *Granska*.
      if (n.held === "open" || n.held === "fetch" || notes.did[n.slot] === "unopened") continue;
      if (Math.max(n.body.item.size_bytes, n.body.blob_bytes) <= limits.PAGE_AUTO_FETCH || standing) await check(n.slot, { auto: true });
    }
    await standingYes();
    changed();
  }

  /* ---- friend requests (§7, part 3b-4: §11.12, 1.5 to 1.12) ---- */

  /**
   * Every row of `get requests`, opened as §7, *How a device reads one*, says: the box with the
   * sealing keys, the signer the fingerprint of `from`, a key held for that dap_id the signer too,
   * the statement and its names, its times. A row that passes is { slot, dap_id, key, display_name,
   * id, issued_at, expires_at, at, card } (`card` the SHA-256 of the asker's card the deputy keeps,
   * or null); any other is { slot } alone, which the one function refuses. Gives { rows, cards }
   * (`cards`: dap_id -> the card as base64). A deputy from before step 3 has no list: none.
   */
  async function readRequests() {
    let raw;
    try {
      raw = await pages("requests", "requests", "slot");
    } catch (e) {
      if (e instanceof DeputyNo && (e.status === 400 || e.status === 404)) return { rows: [], cards: {} };
      throw e;
    }
    const cards = {};
    if (raw.length) {
      friendCards = null;
      let cs = [];
      try {
        cs = await pages("cards", "cards", "dap_id");
      } catch (e) {
        if (!(e instanceof DeputyNo)) throw e;
      }
      for (const c of cs) if (isObject(c) && S.isDapId(c.dap_id) && typeof c.card === "string") cards[c.dap_id] = c.card;
    }
    const privs = await sealingPrivates();
    const eff = heads.state ? effective() : null;
    const t = now();
    const rows = [];
    for (const r of raw) {
      if (!isObject(r) || !isHex(r.slot, 16)) continue;
      try {
        const from = r.from;
        if (!S.isDapId(from) || typeof r.request !== "string") throw new S.Refused("names");
        const box = fromBase64(r.request);
        if (box.length > limits.REQUEST_MAX + 64) throw new S.Refused("shape");
        const statement = await S.boxOpenWith(privs, S.context("request", from, owner.dap_id), box, limits.REQUEST_MAX);
        if (statement.length < 96) throw new S.Refused("shape");
        const signer = toHex(statement.subarray(0, 32));
        if (fingerprint(signer) !== from) throw new S.Refused("signer");
        const heldKey = eff && isObject(eff.friends[from]) ? eff.friends[from].public_key : null;
        if (heldKey && heldKey !== signer) throw new S.Refused("signer");
        const [, body] = await S.verifyStatement(statement, "request", limits.REQUEST_MAX, [fromHex(signer)]);
        if (body.v !== 1 || body.from !== from || body.to !== owner.dap_id || !isHex(body.id, 32)) throw new S.Refused("names");
        const issued = S.parseTime(body.issued_at);
        const expires = S.parseTime(body.expires_at);
        if (issued > t + limits.NOTE_AHEAD || expires <= issued || expires > issued + limits.REQUEST_DAYS || expires <= t) throw new S.Refused("time");
        S.parseTime(r.at);
        const name = airlockDefault.cleanName(body.display_name, 64, "");
        if (!name) throw new S.Refused("shape");
        rows.push({ slot: r.slot, dap_id: from, key: signer, display_name: name, id: body.id, issued_at: body.issued_at, expires_at: body.expires_at, at: r.at, card: own(cards, from) ? shaHex(fromBase64(cards[from])) : null });
      } catch (e) {
        if (e instanceof DeputyNo) throw e;
        rows.push({ slot: r.slot });
      }
    }
    return { rows, cards };
  }

  /** The one function's answer (§11.12, 1.5) on what this device holds now: the newest state, every document, the shut set, the card, the rows. */
  function requestsNow(rows) {
    return waitingRequests(stateList(), documents(), shutKeys(), { owner: owner.public_key, devices: cardDevices() }, rows || [], S.formatTime(now()), { parseTime: S.parseTime });
  }

  /** A device's look (§11.12, 1.5, 1.7): the rows read and kept in memory for the screen; no slot is ever dropped from here (1.6). */
  async function lookAtRequests() {
    if (!vault || !heads.state) return;
    const got = await readRequests();
    reqRows = got.rows;
    changed();
  }

  /**
   * The owner key's take (§11.12, 1.8, 1.12): the rows read, the one function's `take` into the
   * state's `requests` and `seen` (its ceilings and ends applied), a `yes` of somebody asked a friend
   * now, the askers' cards kept in `owner_state` `cards` while their row is in the state; then, once
   * the state head that holds them is at the deputy, every slot read dropped alike, `at_once`.
   */
  async function takeRequests() {
    const got = await readRequests();
    const w = requestsNow(got.rows);
    let cardsChanged = false;
    for (const n of w.take) {
      const b64 = got.cards[n.dap_id];
      if (typeof b64 === "string") {
        try {
          if (await takeFriendCard(n.dap_id, n.key, fromBase64(b64))) {
            ownerSt.cards[n.dap_id].asker = true;
            cardsChanged = true;
          }
        } catch (e) {
          /* a card §4.1 does not take with the key the request proved: none kept */
        }
      }
    }
    const before = grantsNow();
    const yes = w.yes.filter((n) => {
      const a = stateList().asked;
      return isObject(a) && isObject(a[n.dap_id]);
    });
    await writeState((st) => {
      if (w.requests.length) st.requests = plain(w.requests);
      else delete st.requests;
      if (w.seen.length) st.seen = plain(w.seen);
      else delete st.seen;
      for (const n of yes) {
        if (isObject(st.friends[n.dap_id]) || (st.blocked || []).indexOf(n.dap_id) !== -1) continue;
        const a = isObject(st.asked) ? st.asked[n.dap_id] : null;
        st.friends[n.dap_id] = { public_key: n.key, display_name: [...String((a && a.display_name) || n.display_name)].slice(0, 64).join(""), receive_without_button: true, paused: null };
        if (isObject(st.asked)) delete st.asked[n.dap_id];
      }
    });
    for (const n of yes) subjectChanged("friend:" + n.dap_id, null, null);
    // The askers' cards are kept while their row is in the state, and while they are friends.
    const keep = new Set((stateList().requests || []).map((r) => r.dap_id).concat(Object.keys(stateList().friends || {})));
    for (const id of Object.keys(ownerSt.cards))
      if (ownerSt.cards[id].asker === true && !keep.has(id)) {
        delete ownerSt.cards[id];
        cardsChanged = true;
      }
    // Kept only when something changed: a turn with no request writes nothing more than before 3b-4.
    if (cardsChanged || yes.length) await saveOwner();
    if (yes.length) await carryOutOwner(before);
    const slots = w.take.map((n) => n.slot).concat(w.yes.map((n) => n.slot), w.refused.filter((x) => typeof x === "string"));
    reqRows = [];
    if (!slots.length) return;
    await on("small", (l) => l.post("drop", { blobs: [], notes: [], requests: slots, at_once: true }));
  }

  /** What every device shows of friend requests (§11.12, 1.5): the one function on the state, the documents and the rows of the last look. */
  function requestsView() {
    if (!heads.state) return null;
    const w = requestsNow(asOwner ? [] : reqRows);
    const st = stateList();
    const held = isObject(st.requests_held) && whole(st.requests_held.n) && typeof st.requests_held.at === "string" ? st.requests_held : null;
    let stateHeld = 0;
    try {
      if (held && now() - S.parseTime(held.at) < 3600 * 1000) stateHeld = held.n;
    } catch (e) {
      stateHeld = 0;
    }
    const pick = (r) => ({ dap_id: r.dap_id, key: r.key, display_name: r.display_name, at: r.at || null });
    // MAX_ASKED over the effective state and every device's pending `ask` (§11.12, 1.9), each dap_id once.
    const asked = new Set(Object.keys(isObject(effective().asked) ? effective().asked : {}));
    for (const d of documents()) for (const x of d.decisions) if (isObject(x) && x.kind === "ask" && whole(x.n) && x.n > appliedFor(d.device) && S.isDapId(x.dap_id)) asked.add(x.dap_id);
    return {
      answers: st.answers === 1,
      asked: [...asked].sort(),
      waiting: w.waiting.map(pick),
      answered: w.answered.map((r) => ({ dap_id: r.dap_id, key: r.key, display_name: r.display_name })),
      yes: w.yes.map(pick),
      held: deputyHeld + stateHeld,
      strangers_here: strangersHere,
    };
  }

  /**
   * *Granska*: the note's file fetched into held/ (going on from what came before), unsealed and
   * checked by the airlock (§10.10). A note that cannot be checked here is held for the computer.
   */
  async function check(slot, { auto = false } = {}) {
    const n = inbox.get(slot);
    if (!n || n.what !== "take") throw deviceError("gone", "no such note");
    if (n.checked) return n;
    const holdFor = (why) => {
      n.held = why;
      changed();
      return n;
    };
    if (!airlock.checksBy(stateList().rules)) return holdFor("rules");
    const size = n.body.item.size_bytes;
    if (!whole(size) || size > limits.PAGE_REVIEW_MAX) return holdFor("big");
    const day = dayCount();
    // The day's ceilings hold for a fetch by itself and for the owner's *Granska* alike (§10.10, "in either case").
    if (day.bytes + n.body.blob_bytes > dayBytes() || day.notes + 1 > limits.PAGE_DAY_NOTES) return holdFor("day");
    const part = storage.file("held/" + slot + ".sealed");
    let tries = n.tries || 0;
    for (;;) {
      try {
        const have = await part.size();
        if (have < n.body.blob_bytes) await on("file", (l) => l.fileGet({ kind: "blob", blob: n.body.blob }, (c) => part.append(c), { from: have, max: n.body.blob_bytes }));
        break;
      } catch (e) {
        n.tries = ++tries;
        if (e instanceof DeputyNo || tries >= limits.FETCH_TRIES) return holdFor("fetch");
      }
    }
    day.bytes += n.body.blob_bytes;
    day.notes += 1;
    await saveNotes();
    let bytes;
    try {
      const size2 = await part.size();
      const chunks = async function* () {
        for (let at = 0; at < size2; at += 16 * S.PIECE) yield await part.read(at, Math.min(16 * S.PIECE, size2 - at));
      };
      bytes = await S.unsealStream(chunks(), fromHex(n.body.key), n.body.item.size_bytes, n.body.item.sha256, n.body.blob_bytes, n.body.blob);
    } catch (e) {
      await part.remove();
      notes.did[slot] = "unopened";
      await saveNotes();
      return holdFor("open"); // only the owner key drops a note because it would not open
    }
    await part.remove();
    const item = Object.assign({}, n.body.item);
    const res = await airlock.checkFile(item, bytes);
    if (res.hold) return holdFor("rules");
    n.checked = true;
    if (res.refused) {
      n.colour = "red";
      n.findings = [];
      n.refusedName = true;
    } else {
      n.colour = res.colour;
      n.filename = res.filename;
      n.executable = res.executable;
      n.findings = res.findings;
      n.notes = res.notes;
      n.nameOnly = byNameOnly(res, bytes);
    }
    // The file the owner may open, held while the owner looks at it (§10.10).
    const held = storage.file("held/" + slot);
    await held.write(bytes);
    changed();
    return n;
  }

  /**
   * *Släpp in* on the phone (§10.10): a `let-in` decision with the colour shown, a `received` entry
   * naming the note's blob with the signed delivery, both heads posted at once; then `adopt`.
   */
  async function letIn(slot, { decision = true, by = null } = {}) {
    const n = inbox.get(slot);
    if (!n || !n.checked) throw deviceError("gone", "no checked note");
    // A program never lands on a phone, at any level (docs/AGENTS.md §2.3): it stays sealed until the computer takes it.
    if (n.executable) throw deviceError("program", "a program is never let in on a phone");
    // Red goes in only unseen at level 3, and only while the friend's level, read now, says "in"
    // (§2.3, §2.7); the owner's own press on red is unchanged.
    const unseen = by === "level3" && !decision && letInNow(n.body.from, n.colour, n.executable, n.friendKey === true) === "in";
    if (n.colour !== "green" && n.colour !== "yellow" && !unseen) throw deviceError("colour", "only green and yellow are let in");
    // The owner key lets in by its own word: no decision (§11.5).
    if (decision && !asOwner) await decide("let-in", { slot, note: n.body.note, colour: n.colour });
    await writeManifest((list, serial) => {
      list.entries.push({ id: randomHex(8), place: "received", name: n.filename, size_bytes: n.body.item.size_bytes, sha256: n.body.item.sha256, modified: Math.floor(now() / 1000), blob: n.body.blob, blob_bytes: n.body.blob_bytes, key: n.body.key, kind: typeof n.body.item.kind === "string" ? n.body.item.kind : null, title: codeSlice(typeof n.body.item.title === "string" && n.body.item.title ? n.body.item.title : n.filename, 120), by: lineId(), head: serial, removed: false, delivery: toBase64(n.statement), slot });
      return list;
    });
    let full = false;
    try {
      await on("small", (l) => l.post("adopt", { slot }));
    } catch (e) {
      if (!(e instanceof DeputyNo) || e.word !== "storage") throw e;
      full = true; // *Molnet är fullt; filen finns kvar till <datum>*
    }
    notes.did[slot] = "let-in";
    inbox.delete(slot);
    // The plaintext held while the owner looked at it goes once the file is let in (§10.4, §10.10).
    await storage.file("held/" + slot).remove();
    await storage.file("held/" + slot + ".sealed").remove();
    await saveNotes();
    changed();
    return { full, until: n.until };
  }

  /** *Kasta* (after the screen's five seconds for Ångra, §10.10): `drop` of the note and a `discard` decision. */
  async function discard(slot) {
    const n = inbox.get(slot);
    if (!n) throw deviceError("gone", "no such note");
    let freed = true;
    try {
      await on("small", (l) => l.post("drop", { blobs: [], notes: [slot], requests: [] }));
    } catch (e) {
      if (!(e instanceof DeputyNo) || e.word !== "storage") throw e;
      freed = false; // *Frigörs i molnet när datorn är på*: the decision discards it all the same
    }
    if (n.body && !asOwner) await decide("discard", { slot, note: n.body.note });
    notes.did[slot] = "discarded";
    inbox.delete(slot);
    await storage.file("held/" + slot).remove();
    await storage.file("held/" + slot + ".sealed").remove();
    await saveNotes();
    changed();
    return { freed };
  }

  /**
   * The standing yes on a phone (§10.10, the owner's choice C): a green file that is not a program,
   * from a note the friend's own key signed, let in on the phone without a press, in the order of
   * the notes' issued_at, no decision and no adopt (the computer lets the same files in), but for a
   * note whose end is within KEEP_BEFORE_END. A red or yellow one writes `standing-off` with `paused`.
   */
  async function standingYes() {
    const byFriend = {};
    for (const n of inbox.values()) if (n.what === "take") (byFriend[n.body.from] = byFriend[n.body.from] || []).push(n);
    for (const from of Object.keys(byFriend)) {
      const list = byFriend[from].sort((a, b) => cmp(a.body.issued_at, b.body.issued_at));
      for (const n of list) {
        if (!n.checked) break; // an earlier note not reviewed yet: nothing after it enters by itself
        // The friend's level read for each file, now (docs/AGENTS.md §2.7): a lowering between two files counts for the second.
        const what = letInNow(from, n.colour, n.executable, n.friendKey === true);
        if (what !== "in") {
          // Something not green at level 2 pauses that friend, as the standing yes did (docs/SCREEN.md §4.3).
          // A program only by its name waits without pausing the friend (AIRLOCK_RULES 4's review).
          if (what === "wait-pause" && n.nameOnly !== true) await decide("standing-off", { dap_id: from, paused: { colour: n.colour, at: S.formatTime(now()) } });
          break;
        }
        if (n.inByStanding) continue;
        n.inByStanding = true;
        let end = null;
        try {
          end = S.parseTime(n.body.expires_at);
        } catch (e) {
          end = null;
        }
        // On a device the computer lets the same file in later; the owner's page is the owner key, and keeps it now (§11.5).
        if (asOwner || (end !== null && end - now() <= limits.KEEP_BEFORE_END)) await letIn(n.slot, { decision: false, by: effectiveLevel(effective().friends[from]) === 3 ? "level3" : "standing_yes" });
      }
    }
  }

  /**
   * let_in (docs/AGENTS.md §2.2, levels.js) for one file from a friend, with the friend's level as
   * the effective state says it now: this device's own lowering acts at once, before the computer
   * follows (§2.6). Outside projects; a file not from a friend waits.
   */
  function letInNow(from, colour, executable, ownKey, overLimit = false) {
    const f = heads.state ? effective().friends[from] : null;
    if (!isObject(f)) return "wait";
    // Closed: a program check that did not say exactly false (a refused name has none) counts as a program.
    return letInRule(effectiveLevel(f), colour, executable !== false, ownKey === true, false, overLimit);
  }

  /* ---- the owner's page: an owner with only a phone (§11.2, §11.5, §11.6) ---- */

  /** What the owner's page keeps of its own, sealed with `keep` as `owner_state`. */
  function ownerDefaults() {
    return {
      posted: null, // the SHA-256 of the newest card the deputy took
      boxes: {}, // key -> the card and vault key a box was posted for
      box_serial: null, // the highest vault-key serial signed (§10.3)
      devices: [], // [{ public_key, box_key, name, platform, can, why, added }]: tablets paired to this page (§11.6)
      knew: [], // device keys handed the newest vault key (§4.3)
      applied: {}, // device key -> n done or refused (§10.9)
      refused: [], // [{ by, n, word, what }]
      subjects: {}, // subject -> [state serial, at, by|null, kind|null] (§10.9)
      grants: {}, // friend -> { serial, expires_at, digest, card, at, blobs }
      friends_posted: null, // what `friends` last posted
      limits_posted: false,
      rewrite: false, // a new vault key: both heads are written again under it
      recovered: false, // a page made from a recovery code, whose first turn takes the card, the vault keys and the state (§11.7)
      recovered_at: null, // when that turn was done: the screen says *Välkommen tillbaka*
      cards: {}, // friend dap_id -> { card (base64), serial }: the friends' cards taken in meetings (§6.1), read again by §4.1 at every use
      friend_grants: {}, // friend dap_id -> { marks: { signer: serial }, grant (base64 statement) }: the grants taken from friends' deputies (§6.3, 4)
      took_over: null, // §11.8: { old, old_key, succession, old_card, at } when this page took over from a computer that is gone
      restore: null, // the deputy's put-back count at the last turn (§9.5): a higher one is a put-back, and everything is posted again
    };
  }
  const saveOwner = () => saveSealed("owner_state", ownerSt);
  const stateMark = () => !!(heads.state && marks.state && vault && marks.state.vault_id === vault.keys[0].vault_id);

  /** The owner's own card as the deputy holds it, or as this page signed it (§4.1): taken when it is newer. */
  async function takeOwnCard(bytes) {
    let body;
    try {
      body = await S.acceptCard(bytes, owner.public_key, now(), card ? card.serial : null, card ? card.bytes : null);
    } catch (e) {
      if (e instanceof S.Refused) return false; // older than the one held, or not the owner key's
      throw e;
    }
    if (card && body.serial === card.serial) return false;
    card = { bytes, body, serial: body.serial };
    await storage.put("card", { card: bytes, serial: body.serial });
    await refreshBehind();
    changed();
    return true;
  }

  /** The keys a card of this owner carries but its devices' (§4.1 rule 3): none of them may be a device's too. */
  async function ownKeys() {
    const out = new Set([owner.public_key, box.public_key]);
    for (const k of vault ? vault.keys : []) out.add(toHex((await S.sealingKeypairWith(k.key))[1]));
    if (deputy) out.add(deputy.public_key);
    return out;
  }
  /** Whether a tablet's box key may stand on a card (§10.2): 64 hex, below 2^255 − 19, not a key of the card's already. */
  function boxKeyShape(k) {
    if (!isHex(k, 64)) return false;
    const b = fromHex(k);
    let hi = b[31] & 0x7f;
    if (hi < 0x7f) return true;
    for (let i = 30; i >= 1; i--) if (b[i] !== 0xff) return true;
    return b[0] < 0xed;
  }
  /** The devices the next card names (§10.2, §11.6): each paired tablet that can be one, at most SIGNER_DEVICES, none that breaks rule 3. */
  async function wantedDevices() {
    const taken = await ownKeys();
    const out = [];
    for (const d of ownerSt.devices) {
      if (d.can !== true || !boxKeyShape(d.box_key) || d.public_key === d.box_key) continue;
      if (taken.has(d.public_key) || taken.has(d.box_key) || out.length >= S.SIGNER_DEVICES) continue;
      taken.add(d.public_key);
      taken.add(d.box_key);
      out.push({ public_key: d.public_key, box_key: d.box_key });
    }
    return out;
  }
  const cardDeputy = () => (deputy && deputy.relay ? { public_key: deputy.public_key, host: deputy.relay.host, port: deputy.relay.port } : null);

  /**
   * The card signed again when something on it changes, when it was issued more than CARD_RENEW
   * ago, or is dated ahead of the clock (§4.1, §11.2). Gives true when a card was signed now.
   */
  async function ownerCard({ force = false } = {}) {
    const devices = await wantedDevices();
    const sealing = await vaultSealing();
    const dep = cardDeputy();
    if (card && !force) {
      const b = card.body;
      const had = b.deputy ? { public_key: b.deputy.public_key, host: b.deputy.relay.host, port: b.deputy.relay.port } : null;
      const same =
        JSON.stringify(had) === JSON.stringify(dep) &&
        b.sealing_key === sealing &&
        b.owner.box_key === box.public_key &&
        JSON.stringify(b.devices.map((d) => ({ public_key: d.public_key, box_key: d.box_key }))) === JSON.stringify(devices);
      const issued = S.parseTime(b.issued_at);
      if (same && now() - issued <= limits.CARD_RENEW && issued <= now()) return false;
    }
    const serial = S.nextSerial(card ? card.serial : null, now());
    const bytes = await S.makeCard(identity, box.public_key, sealing, serial, now(), devices, dep, null);
    await takeOwnCard(bytes);
    return true;
  }

  /** The vault keys as bytes, newest first, for the moment a vault-key statement is made (§10.4: unwrapped for that moment only). */
  async function rawVaultKeys() {
    const out = [];
    for (const k of vault.keys) out.push([await unwrapFileKey(keys.wrap, k.wrapped), k.replaced_at]);
    return out;
  }

  /** A new vault key (§4.3): when a device that knew the newest one leaves the card. The old ones are kept VAULT_KEY_KEPT. */
  async function newVaultKey() {
    const raw = random(32);
    const wrapped = await wrapRaw(keys.wrap, raw);
    raw.fill(0);
    const key = await unwrapVaultKey(keys.wrap, wrapped);
    const at = S.formatTime(now());
    const kept = vault.keys
      .map((k) => Object.assign({}, k, { replaced_at: k.replaced_at || at }))
      .filter((k) => now() - S.parseTime(k.replaced_at) < limits.VAULT_KEY_KEPT)
      .slice(0, S.SIGNER_KEYS - 1);
    vault = { serial: vault.serial, boxSha: null, keys: [{ wrapped, key, vault_id: toHex(await S.vaultIdWith(key)), replaced_at: null }].concat(kept) };
    await saveVault();
    ownerSt.knew = [];
    ownerSt.boxes = {};
    ownerSt.rewrite = true;
    await saveOwner();
  }

  /** A vault-key box (§4.3, §10.3) for `to` (a device on the card, or the owner key itself, §11.7), with the first marks. */
  async function vaultBox(to, boxKey) {
    const raw = await rawVaultKeys();
    ownerSt.box_serial = S.nextSerial(ownerSt.box_serial, now());
    const h = { manifest: heads.manifest ? heads.manifest.sha256 : null, state: heads.state ? heads.state.sha256 : null };
    try {
      const statement = await S.makeVaultKeyStatement(identity, owner.dap_id, to, now(), raw, { heads: h, serial: ownerSt.box_serial });
      return S.boxSeal(fromHex(boxKey), S.context("vault-key", owner.dap_id, to), statement);
    } finally {
      for (const [r] of raw) r.fill(0);
      await saveOwner();
    }
  }
  const boxStamp = () => shaHex(card.bytes) + "/" + vault.keys[0].vault_id;

  /** With every card and every vault key, a box for the owner key and for each device on the card, once the heads it names are under the newest key (§10.3, §11.7). */
  async function postBoxes() {
    if (!heads.manifest || !heads.state || ownerSt.rewrite || ownerSt.posted !== shaHex(card.bytes)) return;
    const stamp = boxStamp();
    const shut = new Set(shutKeys());
    const to = [{ key: owner.public_key, box: box.public_key }].concat(card.body.devices.filter((d) => !shut.has(d.public_key)).map((d) => ({ key: d.public_key, box: d.box_key })));
    for (const t of to) {
      if (ownerSt.boxes[t.key] === stamp) continue;
      const b = await vaultBox(t.key, t.box);
      await on("small", (l) => l.post("box", { to: t.key, box: toBase64(b), heads: [heads.manifest.sha256, heads.state.sha256] }));
      ownerSt.boxes[t.key] = stamp;
      if (t.key !== owner.public_key && ownerSt.knew.indexOf(t.key) === -1) ownerSt.knew.push(t.key);
      await saveOwner();
    }
  }

  /** The card posted when the deputy does not hold it; a deputy that holds a newer one is gone on from (§4.1). */
  async function postCard() {
    const sha = shaHex(card.bytes);
    if (ownerSt.posted === sha) return;
    try {
      await on("small", (l) => l.post("card", { card: toBase64(card.bytes) }));
    } catch (e) {
      if (!(e instanceof DeputyNo) || e.word !== "serial") throw e;
      const st = await on("ask", (l) => l.get("state"));
      if (typeof st.card === "string") await takeOwnCard(fromBase64(st.card));
      await ownerCard({ force: true });
      await on("small", (l) => l.post("card", { card: toBase64(card.bytes) }));
    }
    ownerSt.posted = shaHex(card.bytes);
    await saveOwner();
  }

  /** A state list as the owner's page starts it (§10.9): nobody, nothing shared, the live folder not asked yet. */
  function freshState() {
    return { v: 1, friends: {}, blocked: [], declined: [], asked: {}, notes: [], grants: {}, shares: [], live: null, devices: {}, me: { display_name: "" }, rules: airlock.AIRLOCK_RULES || 1, applied: {}, grants_end: {}, shut: [], refused: [], cards: {} };
  }
  /** The members the owner key writes from what it keeps (§10.9): applied, refused, grants, the devices' names, the shut set. */
  function stateWith(base, edit) {
    const st = plain(base);
    if (edit) edit(st);
    const sortedOf = (o) => {
      const out = {};
      for (const k of Object.keys(o).sort(cmp)) out[k] = o[k];
      return out;
    };
    st.applied = sortedOf(Object.assign({}, ownerSt.applied));
    st.refused = ownerSt.refused.slice(-64);
    const g = {};
    const ge = {};
    for (const f of Object.keys(ownerSt.grants)) {
      g[f] = ownerSt.grants[f].serial;
      ge[f] = ownerSt.grants[f].expires_at;
    }
    st.grants = sortedOf(g);
    st.grants_end = sortedOf(ge);
    const names = {};
    for (const d of ownerSt.devices) if (card && card.body.devices.some((x) => x.public_key === d.public_key)) names[d.public_key] = { name: d.name || "Telefon" };
    st.devices = sortedOf(names);
    const cards = {};
    for (const k of Object.keys(docs)) if (whole(docs[k].card)) cards[k] = docs[k].card;
    st.cards = sortedOf(cards);
    st.shut = heads.state ? shutKeys() : [];
    // Never below what the state said (AIRLOCK_RULES 4's review): a page of older rules that writes
    // the state does not lower the rules a newer computer or page set, so no reader of older rules
    // takes it as checking by its own (checksBy).
    st.rules = Math.max(Number.isSafeInteger(st.rules) ? st.rules : 1, airlock.AIRLOCK_RULES || 1);
    // Part 3b-4 (§10.9, §11.12, 1.2): this owner key does `accept` and `decline`.
    st.answers = 1;
    const carried = carriedKeysFor(st);
    if (carried.length) st.carried_keys = carried;
    else delete st.carried_keys;
    return st;
  }

  /**
   * One write of the `state` (§5.4, §10.9), the owner key's alone: `edit(list)` changes a copy of
   * the list held (null: only the members the page keeps, written when they changed). On `stale`
   * (another install wrote) the newest is taken and the edit made again on it.
   */
  async function writeState(edit, { force = false } = {}) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const base = heads.state;
      const next = stateWith(base ? base.list : freshState(), edit);
      if (base && !base.local && !force && !ownerSt.rewrite && JSON.stringify(sorted(next)) === JSON.stringify(sorted(base.list)) && stateMark()) return base.list;
      if (!deputy) {
        // No deputy yet (§11.2: a friend is met before the cloud is made, and is its invitation): the
        // state is kept on the page, sealed with `keep`, and is the first head written at the deputy.
        heads.state = { sha256: null, serial: 0, issued_at: S.formatTime(now()), list: next, joined: false, local: true };
        await saveLists();
        changed();
        return next;
      }
      const serial = Math.max(nextSerialOf("state"), base ? base.serial + 1 : 0);
      const ref = await putSealed(S.writeBody(next), true);
      const replaces = base && !base.local ? base.over || base.sha256 : null;
      const sealed = await S.sealVaultDocument(vault.keys[0].key, "state", identity, serial, now(), { replaces, list: ref });
      try {
        const sha = await postHead("state", sealed, replaces, ref.blob, []);
        const statement = await S.vaultOpenWith(vault.keys[0].key, "state", sealed);
        heads.state = { sha256: sha, serial, issued_at: S.formatTime(now()), list: next, joined: false };
        marks.state = { vault_id: vault.keys[0].vault_id, serial, statement: toBase64(statement) };
        await saveMarks();
        await saveLists();
        changed();
        return next;
      } catch (e) {
        if (!(e instanceof DeputyNo) || e.word !== "stale") throw e;
        const newest = e.body && isObject(e.body.head) ? e.body.head : null;
        if (heads.state && heads.state.over) delete heads.state.over;
        if (newest) await takeHead("state", newest);
      }
    }
    throw deviceError("stale", "the state could not be written");
  }

  /** The friends the deputy lets in, and those asked (§5.3), from the effective state: posted when they changed. */
  async function postFriends({ force = false } = {}) {
    const eff = effective();
    const friends = Object.keys(eff.friends)
      .filter((id) => eff.blocked.indexOf(id) === -1 && isObject(eff.friends[id]) && isHex(eff.friends[id].public_key, 64) && fingerprint(eff.friends[id].public_key) === id)
      .slice(0, 500)
      .map((id) => ({ dap_id: id, public_key: eff.friends[id].public_key }));
    const asked = Object.keys(isObject(eff.asked) ? eff.asked : {})
      .filter((id) => id !== owner.dap_id && !friends.some((f) => f.dap_id === id) && eff.blocked.indexOf(id) === -1)
      .slice(0, 50);
    const body = { friends, asked };
    const digest = JSON.stringify(body);
    if (!force && ownerSt.friends_posted === digest) return;
    await on("small", (l) => l.post("friends", body));
    ownerSt.friends_posted = digest;
    friendCards = null;
    await saveOwner();
  }
  /** What friends may leave (§7): the Mac's quotas, once (the deputy keeps its own when they are lower). */
  async function postLimits() {
    // Part 3b-4 (§11.12, 1.2): the owner key's word on strangers' requests, to a deputy that says the
    // member (an older one is not sent it), from *Vänförfrågningar när allt är av* (on unless turned off).
    const want = strangersHere ? (ownerSt.strangers === false ? "off" : "on") : true;
    if (ownerSt.limits_posted === want) return;
    const body = { file: 50 * MiB, sender_bytes: 200 * MiB, sender_notes: 500, total: 1024 * MiB };
    if (strangersHere) body.strangers = ownerSt.strangers !== false;
    await on("small", (l) => l.post("limits", body));
    ownerSt.limits_posted = want;
    await saveOwner();
  }
  /** *Vänförfrågningar när allt är av* (§11.12, 1.2) on the owner's page: kept, and posted at the next turn. */
  async function setStrangers(on) {
    await start();
    if (!asOwner) throw deviceError("kind", "the owner's word");
    ownerSt.strangers = on === true;
    await saveOwner();
    changed();
    return ownerSt.strangers;
  }

  /**
   * Every friend's grant (§6.4, §10.8): withdrawals first (what a grant named and no grant names
   * now), then each grant signed again where its items changed, where the card it was signed under
   * is not the newest (`all`: every one, GRANT_BEHIND_CARD), or once CARD_RENEW has passed.
   */
  async function ownerGrants({ all = false } = {}) {
    if (!heads.manifest || !heads.state) return [];
    const eff = effective();
    const plans = {};
    friendCards = null;
    for (const f of Object.keys(eff.friends)) {
      const fr = eff.friends[f];
      if (eff.blocked.indexOf(f) !== -1 || !isObject(fr) || !isHex(fr.public_key, 64)) continue;
      if (!(await cardOfFriend(f, fr.public_key))) continue; // an older DAP-Share, or no card yet (§6.4)
      plans[f] = itemsFor(f, eff, heads.manifest.list);
    }
    const now1 = new Set();
    for (const f of Object.keys(plans)) for (const i of plans[f].items) now1.add(i.blob);
    const before = new Set();
    for (const f of Object.keys(ownerSt.grants)) for (const b of ownerSt.grants[f].blobs || []) before.add(b);
    const out = [...before].filter((b) => !now1.has(b)).sort(cmp);
    if (out.length) await on("small", (l) => l.post("withdraw", { blobs: out }));
    for (const f of Object.keys(ownerSt.grants)) if (!own(plans, f)) delete ownerSt.grants[f];
    const signed = [];
    for (const f of Object.keys(plans).sort(cmp)) {
      const had = ownerSt.grants[f];
      const digest = JSON.stringify([plans[f].items, plans[f].left_out]);
      const fresh = had && had.digest === digest && had.card === card.serial && now() - had.at < limits.CARD_RENEW;
      if (!all && fresh) continue;
      if (await signGrant(f)) signed.push(f);
    }
    await saveOwner();
    return signed;
  }

  /* -- the owner key does what was decided: its own presses and its devices' decisions (§10.9, §11.6) -- */

  /** One decision done on the state list `st` by the owner key (ownerApply), against this page's manifest and clock. */
  function doOn(st, d) {
    const list = heads.manifest ? heads.manifest.list.entries : [];
    return ownerApply(st, d, {
      entry: (id) => list.some((x) => isObject(x) && x.id === id && x.removed === false && (x.place === "share" || x.place === "library")),
      received: (slot) => list.some((x) => isObject(x) && x.removed === false && x.place === "received" && x.slot === slot),
      now: now(),
    });
  }
  const subjectOf = (d) => (d.kind === "let-in" || d.kind === "discard" ? "note:" + d.note : d.kind === "share" || d.kind === "stop-share" || d.kind === "stop-share-for" ? "share:" + d.id : typeof d.dap_id === "string" ? "friend:" + d.dap_id : null);
  function subjectsNow() {
    const out = {};
    for (const k of Object.keys(ownerSt.subjects)) {
      const v = ownerSt.subjects[k];
      if (!Array.isArray(v) || now() - v[1] >= limits.SUBJECTS_KEPT) continue;
      out[k] = v[2] === null ? v[0] : v[3] ? [v[0], v[2], v[3]] : [v[0], v[2]];
    }
    return out;
  }
  function subjectChanged(subject, by, kind) {
    if (!subject) return;
    for (const k of Object.keys(ownerSt.subjects)) if (now() - ownerSt.subjects[k][1] >= limits.SUBJECTS_KEPT) delete ownerSt.subjects[k];
    ownerSt.subjects[subject] = [nextSerialOf("state"), now(), by || null, kind || null];
  }

  /**
   * A let-in from a device checked again by the owner key (§10.10, §11.6): the file the device let
   * in, fetched and looked at with this page's airlock. Null when its colour is the one the
   * device showed or greener; `colour` when it is redder; `gone` when there is no such file.
   */
  async function recheck(d) {
    const e = heads.manifest ? heads.manifest.list.entries.find((x) => isObject(x) && x.removed === false && x.place === "received" && x.slot === d.slot) : null;
    if (!e) return "gone";
    if (!whole(e.size_bytes) || e.size_bytes > limits.PAGE_REVIEW_MAX || !airlock.checksBy(stateList().rules)) return "colour";
    let bytes;
    try {
      bytes = await fetchEntry(e.id);
    } catch (x) {
      if (x instanceof DeputyNo || x instanceof S.Refused) return "colour";
      throw x;
    }
    const res = await airlock.checkFile({ filename: e.name, size_bytes: e.size_bytes, sha256: e.sha256, kind: e.kind }, bytes);
    const rank = { green: 0, yellow: 1, red: 2 };
    if (res.hold || res.refused || res.executable || !own(rank, res.colour) || rank[res.colour] > rank[d.colour]) return "colour";
    return null;
  }

  /**
   * Step 4 of the owner's turn (§10.9, §11.6): every pending decision of its devices once, in the
   * order `decisionPlan` gives (the same function, and the same vectors, as the computer's), each
   * done on the state by doOn; `applied` raised for each signer, `refused` a line for one not done.
   * A file let in on a device that this page finds redder is taken out of Received again.
   */
  async function applyDecisions() {
    const ds = Object.keys(docs).sort(cmp).map((k) => ({ device: k, decisions: docs[k].decisions }));
    if (!ds.some((x) => x.decisions.length)) return false;
    const plan = decisionPlan(stateList(), ds, shutKeys(), { owner: owner.public_key, devices: cardDevices() }, stateSerial(), subjectsNow(), ownerSt.applied, { parseTime: S.parseTime });
    const found = {};
    for (const x of ds) for (const d of x.decisions) if (isObject(d) && whole(d.n) && !own(found, x.device + "/" + d.n)) found[x.device + "/" + d.n] = d;
    const done = [];
    const takeOut = [];
    for (const row of plan) {
      if (row.do === "held") continue;
      const d = found[row.by + "/" + row.n];
      let word = row.do === "do" || row.do === "done" ? null : row.do;
      if (row.do === "do") {
        const r = readDecision(d, { parseTime: S.parseTime });
        if (r === null) word = "kind";
        else {
          if (r.kind === "let-in") word = await recheck(r);
          if (!word) {
            const probe = plain(stateList());
            word = doOn(probe, r);
            if (!word && r.kind !== "shut") done.push([r, row.by]);
          }
          if (word === "colour") takeOut.push(r.slot);
        }
      }
      ownerSt.applied[row.by] = Math.max(whole(ownerSt.applied[row.by]) ? ownerSt.applied[row.by] : 0, row.n);
      if (word) ownerSt.refused = ownerSt.refused.concat([{ by: row.by, n: row.n, word, what: JSON.stringify(d).slice(0, DECISION_MAX) }]).slice(-64);
    }
    for (const [r, by] of done) subjectChanged(subjectOf(r), by, r.kind);
    await saveOwner();
    const before = grantsNow();
    if (takeOut.length) await takeOutReceived(takeOut);
    await writeState((st) => {
      for (const [r] of done) doOn(st, r);
    });
    await carryOutOwner(before);
    return true;
  }

  /** Files a device let in that the owner key refused `colour`: written removed, their blobs dropped (§10.10). */
  async function takeOutReceived(slots) {
    const blobs = [];
    await writeManifest((list, serial) => {
      for (const x of list.entries)
        if (isObject(x) && x.removed === false && x.place === "received" && slots.indexOf(x.slot) !== -1) {
          blobs.push(x.blob);
          Object.assign(x, { removed: true, by: lineId(), head: serial });
        }
      return list;
    });
    if (blobs.length) {
      try {
        await on("small", (l) => l.post("drop", { blobs, notes: [], requests: [] }));
      } catch (e) {
        if (!(e instanceof DeputyNo)) throw e;
      }
    }
  }

  /** What a change of the state means at the deputy (§5.6, §10.9): the friends list, what no grant names withdrawn, the grants that changed signed again. */
  async function carryOutOwner(before) {
    if (!deputy) return; // posted at the first turn with a deputy
    await postFriends();
    const after = grantsNow();
    const changedFor = Object.keys(after).filter((f) => before[f] !== after[f]);
    const gone1 = Object.keys(before).filter((f) => !own(after, f));
    if (changedFor.length || gone1.length) await ownerGrants();
  }

  /**
   * A press on the owner's own screen (§11): the decision of §10.9's closed list done at once on the
   * state by the owner key, as the computer does a press of its own screen, and carried out at the
   * deputy. Gives { n: 0, done: true } or throws a deviceError with the word it was refused with.
   */
  async function ownerDecide(kind, members) {
    if (!own(DECISION_KINDS, kind) || kind === "shut") throw deviceError("kind", "not a decision the owner presses");
    const d = Object.assign({ n: 1, issued_at: S.formatTime(now()), basis: stateSerial(), kind }, members);
    if (readDecision(d, { parseTime: S.parseTime }) === null) throw deviceError("kind", "not a decision of the closed list");
    if (kind === "let-in") throw deviceError("kind", "the owner lets in with letIn");
    const word = doOn(plain(stateList()), d);
    if (word) throw deviceError(word, word === "gone" ? "finns inte längre" : word);
    subjectChanged(subjectOf(d), null, null);
    await saveOwner();
    const before = grantsNow();
    await writeState((st) => {
      doOn(st, d);
    });
    await carryOutOwner(before);
    return Object.assign({ done: true }, d, { n: 0 });
  }

  /**
   * The owner's own settings that are not decisions (§11): the standing yes turned on, a friend's
   * level (docs/AGENTS.md §2.6: up to 3 only here, the owner page of an owner with only a phone, or
   * on the computer's own screen), the live folder, the name. `standing` is the alias of `level`:
   * on is 2, off is 1. The owner's own choice clears a pause.
   */
  async function ownerSet({ standing = null, level = null, live = null, name = null } = {}) {
    if (level !== null && !(isObject(level) && (level.level === 1 || level.level === 2 || level.level === 3) && S.isDapId(level.dap_id))) throw deviceError("bad-input", "nivån är 1, 2 eller 3");
    const lv = level !== null ? level : standing ? { dap_id: standing.dap_id, level: standing.on === true ? LEVEL_DEFAULT : 1 } : null;
    const before = grantsNow();
    await writeState((st) => {
      if (lv && isObject(st.friends[lv.dap_id])) st.friends[lv.dap_id] = Object.assign({}, st.friends[lv.dap_id], { level: lv.level, receive_without_button: lv.level >= 2, paused: null });
      if (live !== null) st.live = live === true;
      if (name !== null) st.me = { display_name: [...String(name).trim()].slice(0, 64).join("") };
    });
    if (lv) subjectChanged("friend:" + lv.dap_id, null, null);
    await saveOwner();
    await carryOutOwner(before);
  }

  /**
   * A friend put in the state by the owner key (§11.3): what part 3b-2's meeting, a share with a
   * code and a friend request call once the person is met; here only that hook, and its test.
   */
  async function addFriend({ dap_id, public_key, display_name }) {
    if (!S.isDapId(dap_id) || !isHex(public_key, 64) || fingerprint(public_key) !== dap_id || dap_id === owner.dap_id) throw deviceError("bad-input", "a friend's dap_id and key");
    // A friend already, with this key: the standing yes and its pause stay as they are. A second
    // "accepted" (a meeting that was on its way when the first one made them friends) never undoes
    // what the owner pressed since, such as the standing yes turned off.
    const before = grantsNow();
    await writeState((st) => {
      st.blocked = (st.blocked || []).filter((x) => x !== dap_id);
      if (isObject(st.asked)) delete st.asked[dap_id];
      // A request that waited from them is answered by this (§11.12, 1.13): one friend, no request left.
      if (Array.isArray(st.requests)) {
        st.requests = st.requests.filter((r) => !(isObject(r) && r.dap_id === dap_id));
        if (!st.requests.length) delete st.requests;
      }
      const was = st.friends[dap_id];
      const same = isObject(was) && was.public_key === public_key;
      st.friends[dap_id] = { public_key, display_name: [...String(display_name || dap_id)].slice(0, 64).join(""), receive_without_button: same ? was.receive_without_button === true : true, paused: same && isObject(was.paused) ? was.paused : null };
      // The level kept as it was for the same key (a second "accepted" never undoes a press); a new friend is 2 (docs/AGENTS.md §2.5).
      st.friends[dap_id].level = same ? friendLevel(was) : LEVEL_DEFAULT;
    });
    subjectChanged("friend:" + dap_id, null, null);
    ownerSt.invite_soon = now(); // a friend added: the service is asked again soon (§11.2)
    await saveOwner();
    await carryOutOwner(before);
  }

  /* -- devices of the owner's page (§11.6) -- */

  /** A tablet the owner said yes to (§11.6): kept, unused on the card until it says it can be a device. */
  async function addDevice({ public_key, box_key = null, name = "", platform = null }) {
    await start();
    if (!isHex(public_key, 64) || public_key === owner.public_key) throw deviceError("bad-input", "a device's key");
    const had = ownerSt.devices.find((d) => d.public_key === public_key);
    if (!had && ownerSt.devices.length >= S.SIGNER_DEVICES) throw deviceError("full", "three devices already");
    const row = had || { public_key, box_key: null, name: "", platform: null, can: null, why: null, added: Math.floor(now() / 1000) };
    if (box_key !== null) row.box_key = boxKeyShape(box_key) && !(await ownKeys()).has(box_key) ? box_key : row.box_key;
    row.name = [...String(name || "").trim()].slice(0, 40).join("") || row.name || "Telefon";
    if (typeof platform === "string" && ["ios", "android", "mac", "windows", "linux", "other"].indexOf(platform) !== -1) row.platform = platform;
    if (!had) ownerSt.devices.push(row);
    await saveOwner();
    changed();
    return row;
  }

  /**
   * `get device` from a tablet paired to this page (§10.3, §11.6): what it can do taken, the card
   * signed with it when it can be a device, and its vault-key box with the first marks. `always`:
   * the tablet is a device always; there is no computer to be a remote of (§11.6).
   */
  async function deviceAnswer(key, fields) {
    await start();
    const d = ownerSt.devices.find((x) => x.public_key === key);
    if (!d) return null;
    const f = isObject(fields) ? fields : {};
    d.can = f.can === "1";
    d.why = f.can === "1" ? null : ["home", "crypto", "again"].indexOf(f.why) !== -1 ? f.why : "again";
    if (typeof f.platform === "string" && ["ios", "android", "mac", "windows", "linux", "other"].indexOf(f.platform) !== -1) d.platform = f.platform;
    await saveOwner();
    if (await ownerCard()) grantsDue = true; // with every card every friend's grant again (§11.2)
    // The deputy takes the tablet's sessions only once it holds a card naming it (§10.5).
    if (deputy && !otherInstall) await postCard();
    const on1 = card.body.devices.some((x) => x.public_key === key);
    let vaultB = null;
    if (on1 && heads.manifest && heads.state && !ownerSt.rewrite) {
      vaultB = toBase64(await vaultBox(key, d.box_key));
      if (ownerSt.knew.indexOf(key) === -1) ownerSt.knew.push(key);
      await saveOwner();
    }
    const dep = deputy ? { dap_id: deputy.dap_id, public_key: deputy.public_key, relay: deputy.relay } : null;
    changed();
    return { card: toBase64(card.bytes), vault: vaultB, deputy: dep, device: true, succession: null, always: true };
  }
  let grantsDue = false;

  /** *Ta bort* on a device of this page (§4.2, §11.6): what it left pending refused `card`, a new vault key, a card without it. */
  async function removeDevice(key) {
    await start();
    const at = ownerSt.devices.findIndex((d) => d.public_key === key);
    if (at === -1) return false;
    ownerSt.devices.splice(at, 1);
    const doc = docs[key];
    if (doc) {
      const floor = whole(ownerSt.applied[key]) ? ownerSt.applied[key] : 0;
      for (const d of doc.decisions) {
        if (!isObject(d) || !whole(d.n) || d.n <= floor) continue;
        ownerSt.refused = ownerSt.refused.concat([{ by: key, n: d.n, word: "card", what: JSON.stringify(d).slice(0, DECISION_MAX) }]).slice(-64);
        ownerSt.applied[key] = Math.max(ownerSt.applied[key] || 0, d.n);
      }
    }
    const knew = ownerSt.knew.indexOf(key) !== -1 || Object.keys(ownerSt.boxes).indexOf(key) !== -1;
    delete ownerSt.boxes[key];
    await saveOwner();
    if (knew) await newVaultKey();
    await ownerCard({ force: true });
    grantsDue = true;
    changed();
    return true;
  }

  /** *Använd den här igen* (§5.1): this install writes from now on. */
  async function again() {
    await start();
    const l = await deputyLine({ deputy, door: doorOf(), identity, install, WebSocketImpl, openLink, limits });
    try {
      await l.post("again", {});
    } finally {
      l.close();
    }
    closeLines();
    otherInstall = false;
    changed();
  }

  /**
   * The first turn of a page recovered by its code (§11.7): it holds the owner key and the owner's
   * box key, and nothing else. Its card is the deputy's (signed by the owner key, naming the deputy
   * that answered the code: else it is not this owner's deputy and nothing is done), and its vault
   * keys come from `get box` (the box to the owner's own box key). The devices on that card are kept
   * as this page's own, so that the next card names them as before; their names come with the state.
   */
  async function recoveredStart() {
    const st = await on("ask", (l) => l.get("state"));
    if (typeof st.card !== "string") throw deviceError("out-of-step", "the deputy holds no card of this owner");
    await takeOwnCard(fromBase64(st.card));
    const dep = card ? card.body.deputy : null;
    if (!dep || dep.public_key !== deputy.public_key || !isObject(dep.relay)) throw deviceError("out-of-step", "the card names another deputy than the one that answered");
    if (!deputy.relay || deputy.relay.host !== dep.relay.host || deputy.relay.port !== dep.relay.port) {
      deputy = Object.assign({}, deputy, { relay: { host: dep.relay.host, port: dep.relay.port } });
      await storage.put("deputy", deputy);
    }
    if (!vault) {
      const b = await on("ask", (l) => l.get("box"));
      if (typeof b.box === "string") await takeBox(fromBase64(b.box), "deputy");
      if (!vault) throw deviceError("no-box", "the deputy holds no vault key for the owner key");
    }
    if (!ownerSt.devices.length) {
      const at = Math.floor(now() / 1000);
      ownerSt.devices = card.body.devices.map((d) => ({ public_key: d.public_key, box_key: d.box_key, name: "", platform: null, can: true, why: null, added: at }));
      ownerSt.knew = card.body.devices.map((d) => d.public_key);
      await saveOwner();
    }
  }
  /** … and once its state is taken: what the owner key wrote of its own (§10.9) is this page's again, the devices' names with it. */
  async function recoveredState() {
    if (!heads.state || heads.state.local) return;
    const st = stateList();
    if (isObject(st.applied)) for (const k of Object.keys(st.applied)) if (whole(st.applied[k])) ownerSt.applied[k] = Math.max(ownerSt.applied[k] || 0, st.applied[k]);
    if (Array.isArray(st.refused)) ownerSt.refused = st.refused.slice(-64);
    const names = isObject(st.devices) ? st.devices : {};
    for (const d of ownerSt.devices) if (isObject(names[d.public_key]) && typeof names[d.public_key].name === "string") d.name = [...names[d.public_key].name].slice(0, 40).join("");
    ownerSt.recovered = false;
    ownerSt.recovered_at = now();
    await saveOwner();
    changed();
  }
  /** `post recovery` (§11.7): a backup, or `box: null` to take one back. Only while this install writes. */
  async function postRecovery(body) {
    await start();
    if (!asOwner || !deputy || otherInstall) throw deviceError("no-deputy", "a backup is posted to the deputy by the install that writes");
    return on("small", (l) => l.post("recovery", body));
  }
  /** The SHA-256 ids of the recovery backups the deputy keeps (§11.7: `get state` lists them to the owner key). */
  async function recoveryKept() {
    await start();
    if (!asOwner || !deputy || otherInstall) throw deviceError("no-deputy", "a backup is posted to the deputy by the install that writes");
    const st = await on("small", (l) => l.get("state"));
    return Array.isArray(st.recovery) ? st.recovery.filter((x) => S.isHex32(x)) : [];
  }

  /**
   * The owner's page's turn with its deputy (§11.2; the computer's turn of §10.7 less its folders):
   * the card, the heads (the first ones when there are none), its devices' documents and their
   * decisions, the friends list and the limits, the grants, the state, the boxes, and the inbox.
   */
  async function ownerTurn() {
    if (!deputy) return view();
    friendCards = null;
    // A session of its own for each turn: its DEPUTY_OK says now whether another install wrote last (§5.1).
    // A file on its way on the file session (serving/, leaving/) is not cut: that session is let go when it is done.
    closeLines(true);
    const opened = await line("small");
    otherInstall = opened.hello.other_install === true;
    // A page recovered by its code (§11.7) first reads the deputy's card, which must name the very
    // deputy that answered the code (else nothing is done, and nothing pressed), and takes its vault
    // keys; only then, a new install, it presses *Använd den här igen* for itself.
    if (ownerSt.recovered) await recoveredStart();
    if (otherInstall && ownerSt.recovered) {
      await opened.post("again", {});
      otherInstall = false;
    }
    if (otherInstall) {
      // Another install wrote last: nothing is written from here until *Använd den här igen* (§5.1).
      // What the deputy keeps of recovery is read all the same, so the screen can say whether this
      // page's code was taken back (a computer that took over with it, §11.6, or a newer code).
      const seen = await opened.get("state").catch(() => null);
      if (seen && Array.isArray(seen.recovery)) recoveryIds = seen.recovery.filter((x) => S.isHex32(x));
      changed();
      return view();
    }
    // A put-back of the deputy's store (§9.5): its DEPUTY_OK says a higher `restore`. Everything the
    // page posted is posted again (the card, the friends list, the limits, every grant, the boxes),
    // and a head the deputy no longer holds is written again (§5.4, "a device shown a head older than
    // its own writes a new head on top"); a page that took over writes again what is missing (§11.8).
    const restored = whole(opened.hello.restore) ? opened.hello.restore : null;
    const putBack = restored !== null && whole(ownerSt.restore) && restored > ownerSt.restore;
    if (restored !== null && restored !== ownerSt.restore) {
      ownerSt.restore = restored;
      if (putBack) {
        ownerSt.posted = null;
        ownerSt.boxes = {};
        ownerSt.friends_posted = null;
        ownerSt.limits_posted = false;
        grantsDue = true;
      }
      await saveOwner();
    }
    await postQueue();
    const signed = await ownerCard();
    const st = await on("ask", (l) => l.get("state"));
    recoveryIds = Array.isArray(st.recovery) ? st.recovery.filter((x) => S.isHex32(x)) : [];
    if (typeof st.card === "string" && (await takeOwnCard(fromBase64(st.card)))) await ownerCard({ force: true });
    // The deputy holds another card than the newest this page signed (a put-back, §9.5): posted again.
    if (typeof st.card !== "string" || shaHex(fromBase64(st.card)) !== shaHex(card.bytes)) ownerSt.posted = null;
    await postCard();
    await takeShut();
    const hs = isObject(st.heads) ? st.heads : {};
    // A head this page wrote that the deputy no longer holds at all (put back to before it): written
    // again with `replaces` null, as the first one was.
    for (const what of ["state", "manifest"]) if (!isObject(hs[what]) && heads[what] && !heads[what].local && heads[what].sha256 && !first[what]) {
      heads[what] = Object.assign({}, heads[what], { sha256: null, local: true });
      delete heads[what].over;
      await saveLists();
    }
    if (isObject(hs.state)) await takeHead("state", hs.state);
    if (isObject(hs.manifest)) await takeHead("manifest", hs.manifest);
    if (ownerSt.recovered) await recoveredState();
    if (!heads.state || heads.state.local || heads.state.over) await writeState(null, { force: true });
    if (!heads.manifest) await writeManifest((list) => list, { first: true });
    else if (!ownerSt.rewrite && (heads.manifest.local || heads.manifest.over)) await writeManifest((list) => list);
    if (ownerSt.rewrite) {
      // A new vault key: both heads again under it, at once, before any box names them (§10.3).
      await writeManifest((list) => list);
      ownerSt.rewrite = false;
      await saveOwner();
      await writeState(null, { force: true });
    }
    await takeDocuments();
    await takeShut();
    // The deputy's requests taken in before the devices' answers are done (§11.12, 1.6: step 4 after
    // the rows are in), so a tablet's yes to a request still at the deputy finds it waiting.
    deputyHeld = whole(st.requests_held) ? st.requests_held : 0;
    strangersHere = isObject(st.limits) && typeof st.limits.strangers === "boolean";
    await takeRequests();
    await applyDecisions();
    await postFriends();
    await postLimits();
    await ownerGrants({ all: signed || grantsDue });
    grantsDue = false;
    await writeState(null);
    await postBoxes();
    await readInbox();
    return view();
  }

  /** What the owner's screen shows of the page itself (§11.2, §11.6). */
  function ownerView() {
    let ends = null;
    for (const f of Object.keys(ownerSt.grants)) if (ends === null || ownerSt.grants[f].expires_at < ends) ends = ownerSt.grants[f].expires_at;
    return {
      other_install: otherInstall,
      deputy: !!deputy,
      card_devices: cardDevices(),
      devices: ownerSt.devices.map((d) => ({ public_key: d.public_key, name: d.name, platform: d.platform, can: d.can, why: d.why, added: d.added, on_card: cardDevices().indexOf(d.public_key) !== -1 })),
      grants_end: ends,
      live: heads.state ? stateList().live : null,
      recovered: ownerSt.recovered === true,
      recovered_at: whole(ownerSt.recovered_at) ? ownerSt.recovered_at : null,
      recovery_ids: recoveryIds ? recoveryIds.slice() : null,
      took_over: isObject(ownerSt.took_over) ? { old: ownerSt.took_over.old, at: ownerSt.took_over.at, requests_lost: whole(ownerSt.took_over.requests_lost) ? ownerSt.took_over.requests_lost : 0 } : null,
    };
  }

  /* ---- one session's round (§10.5, §10.6) ---- */

  /**
   * At the start of every session and every PAGE_INBOX_EVERY: the box, the state (and a newer
   * card), the shut set, every device's document, the newest heads by the chain from the marks,
   * what waits in `queue`, grants that run out, and the inbox.
   */
  async function sync() {
    await start();
    if (asOwner) return ownerTurn();
    if (gone) throw deviceError("removed", "this phone was removed from the cloud");
    friendCards = null;
    try {
      const b = await on("ask", (l) => l.get("box"));
      if (typeof b.box === "string") {
        try {
          await takeBox(fromBase64(b.box), "deputy");
        } catch (e) {
          if (!(e instanceof S.Refused)) throw e; // a box this device does not take changes nothing
        }
      }
      const st = await on("ask", (l) => l.get("state"));
      if (typeof st.card === "string") await takeCard(fromBase64(st.card));
      if (gone) return view();
      if (!vault || behind) return view();
      await takeShut();
      const hs = isObject(st.heads) ? st.heads : {};
      await takeHead("state", hs.state);
      await takeHead("manifest", hs.manifest);
      await takeDocuments();
      await takeShut();
      await postQueue();
      if (!heads.manifest || !heads.state) return view();
      await renewGrants();
      await readInbox();
      deputyHeld = whole(st.requests_held) ? st.requests_held : 0;
      strangersHere = isObject(st.limits) && typeof st.limits.strangers === "boolean";
      await lookAtRequests();
      return view();
    } catch (e) {
      if (e && e.code === "shut") return view();
      throw e;
    }
  }

  /**
   * A version a device wrote that no head of the computer's has seen yet: its row says *Görs när
   * datorn är på* (§10.12). The computer's line is the owner key's (`<key>/<install>`), and what it
   * has seen is the highest serial its `seen` names.
   */
  function laterOf(list, e) {
    if (asOwner || lineKey(e) === owner.public_key) return false;
    let top = -1;
    const seen = isObject(list.seen) ? list.seen : {};
    for (const k of Object.keys(seen)) if (k.split("/")[0] === owner.public_key && whole(seen[k])) top = Math.max(top, seen[k]);
    return !(whole(e.head) && top >= e.head);
  }

  /** What the screen shows (§10.12); no file key, no vault key, no byte of a received file. */
  /* ---- the owner's page toward friends (§11.3, part 3b-2; agent-friends.js) ---- */

  /** A friend's card taken in a meeting (§6.1): kept when §4.1 takes it with the key held for that friend, and newer than the one kept. */
  async function takeFriendCard(dapId, key, bytes) {
    await start();
    if (!asOwner || !S.isDapId(dapId) || !isHex(key, 64) || !(bytes instanceof Uint8Array)) return false;
    const had = isObject(ownerSt.cards[dapId]) ? ownerSt.cards[dapId] : null;
    let body;
    try {
      body = await S.acceptCard(bytes, key, now(), had && had.key === key ? had.serial : null, had && had.key === key ? fromBase64(had.card) : null);
    } catch (e) {
      return false;
    }
    if (body.owner.dap_id !== dapId) return false;
    ownerSt.cards[dapId] = { card: toBase64(bytes), serial: body.serial, key };
    await saveOwner();
    return true;
  }
  /**
   * The body of the newest card the owner's page holds of `dapId` with `key`, whether or not it has
   * run out: what a succession is checked against (§11.8, agent-friends.js). `given`, a card handed
   * with the succession (by the old deputy or the new page), is taken first when it is newer: read by
   * §4.1 at the moment it ran out, so that every other rule holds.
   */
  async function heldFriendCard(dapId, key, given = null) {
    await start();
    if (!asOwner || !S.isDapId(dapId) || !isHex(key, 64)) return null;
    const had = () => (isObject(ownerSt.cards[dapId]) && ownerSt.cards[dapId].key === key ? ownerSt.cards[dapId] : null);
    if (given instanceof Uint8Array) {
      try {
        const [, b] = await S.verifyStatement(given, "card", S.CARD_MAX, [key]);
        const h = had();
        const body = await S.acceptCard(given, key, S.parseTime(b.expires_at), h ? h.serial : null, h ? fromBase64(h.card) : null);
        if (body.owner.dap_id === dapId) {
          ownerSt.cards[dapId] = { card: toBase64(given), serial: body.serial, key };
          await saveOwner();
        }
      } catch (e) {
        /* not a card of that key's */
      }
    }
    const h = had();
    if (!h) return null;
    try {
      const bytes = fromBase64(h.card);
      await S.verifyStatement(bytes, "card", S.CARD_MAX, [key]);
      return S.readBody(bytes.subarray(96));
    } catch (e) {
      return null;
    }
  }
  /**
   * *Godta* to a friend's new address (§11.8, `friends/succeed`): in the owner's state the friend
   * `old` becomes `dap_id` with `public_key` (the succession's successor), the name kept, the
   * standing yes off, and `old` in `declined`; the new address's card kept when one came. What `old`
   * was given goes with the next post of friends and grants (as a removal).
   */
  async function succeedFriend({ old, dap_id, public_key, display_name, card: newCard = null }) {
    await start();
    if (!asOwner || !S.isDapId(old) || !S.isDapId(dap_id) || !isHex(public_key, 64) || fingerprint(public_key) !== dap_id || dap_id === owner.dap_id || old === dap_id) throw deviceError("bad-input", "an old and a new address");
    const before = grantsNow();
    await writeState((st) => {
      // A blocked identity is offered nothing and never made a friend (CLAUDE.md): neither address may be blocked.
      if ((st.blocked || []).indexOf(dap_id) !== -1 || (st.blocked || []).indexOf(old) !== -1) throw deviceError("blocked", "a blocked address");
      delete st.friends[old];
      if (isObject(st.asked)) {
        delete st.asked[old];
        delete st.asked[dap_id];
      }
      // A friend at a new address starts at level 1 (docs/AGENTS.md §11 choice B).
      st.friends[dap_id] = { public_key, display_name: [...String(display_name || dap_id)].slice(0, 64).join(""), receive_without_button: false, paused: null, level: 1 };
      st.declined = (Array.isArray(st.declined) ? st.declined : []).filter((x) => x !== old && x !== dap_id).concat([old]).slice(-1000);
    });
    subjectChanged("friend:" + old, null, null);
    subjectChanged("friend:" + dap_id, null, null);
    await saveOwner();
    if (newCard instanceof Uint8Array) await takeFriendCard(dap_id, public_key, newCard);
    await carryOutOwner(before);
  }
  /** The newest card held of `dapId`, read with `key` (§4.1): the page's and the deputy's. */
  async function friendCard(dapId, key) {
    await start();
    return cardOfFriend(dapId, key);
  }
  /** The newest grant the owner key signed for `friend` (§10.8): what the deputy serves, and what the page offers that friend while it is open (§11.3). */
  function grantOf(friend) {
    if (!asOwner || !ownerSt || !isObject(ownerSt.grants[friend])) return null;
    const g = ownerSt.grants[friend];
    let parsed = null;
    try {
      parsed = JSON.parse(g.digest);
    } catch (e) {
      parsed = null;
    }
    if (!Array.isArray(parsed) || !Array.isArray(parsed[0])) return null;
    return { serial: g.serial, expires_at: g.expires_at, items: plain(parsed[0]), left_out: parsed[1] };
  }
  /** What §10.8's function gives `friend` now (a share made a moment ago is in it before its grant is signed). */
  function grantItemsNow(friend) {
    if (!heads.manifest || !heads.state) return null;
    const eff = effective();
    if (!isObject(eff.friends[friend])) return null;
    return plain(itemsFor(friend, eff, heads.manifest.list));
  }
  /**
   * A share with a code (§11.3, part 3b-2's last third): the item a file of the owner's share folder
   * is when it is offered, with what serving it needs (its blob and key, as a grant's item has them);
   * null when the list holds no such file now.
   */
  function shareItem(entryId) {
    if (!asOwner || !heads.manifest) return null;
    const e = heads.manifest.list.entries.find((x) => isObject(x) && x.id === entryId && x.removed === false && x.place === "share");
    if (!e || typeof e.name !== "string" || !whole(e.size_bytes) || !whole(e.blob_bytes) || !isHex(e.sha256, 64) || !S.isHex32(e.blob) || !isHex(e.key, 64)) return null;
    const kind = typeof e.kind === "string" && e.kind ? e.kind : "DOCUMENT";
    const title = typeof e.title === "string" && e.title ? e.title : e.name;
    return plain({ id: e.id, title: codeSlice(title, 120), kind, filename: e.name, size_bytes: e.size_bytes, sha256: e.sha256, blob: e.blob, blob_bytes: e.blob_bytes, key: e.key });
  }
  /** A blob of the vault fetched from the own deputy into `file` (storage.file), going on from what it holds. Gives its length; whatever is longer than `blobBytes` is out of step. */
  async function fetchBlob(blob, blobBytes, file) {
    await start();
    if (!S.isHex32(blob) || !whole(blobBytes)) throw deviceError("bad-input", "a blob");
    let have = await file.size();
    if (have > blobBytes) {
      await file.write(new Uint8Array(0));
      have = 0;
    }
    if (have < blobBytes) await on("file", (l) => l.fileGet({ kind: "blob", blob }, (c) => file.append(c), { from: have, max: blobBytes }));
    return file.size();
  }
  /** A box to the owner's sealing key (a friend's grant, §6.3, 3) opened with the vault keys the page holds. */
  async function openBox(word, from, to, bytes, maxLen) {
    await start();
    if (!vault) throw deviceError("no-vault", "no vault key yet");
    return S.boxOpenWith(await sealingPrivates(), S.context(word, from, to), bytes, maxLen);
  }
  /** The highest grant serials taken from `ownerId` for each signer, and the grant held (§6.3, 4). */
  function friendGrant(ownerId) {
    const g = asOwner && ownerSt && isObject(ownerSt.friend_grants[ownerId]) ? ownerSt.friend_grants[ownerId] : null;
    return { marks: g && isObject(g.marks) ? plain(g.marks) : {}, grant: g && typeof g.grant === "string" ? fromBase64(g.grant) : null };
  }
  async function setFriendGrant(ownerId, signer, serial, statement, allowed) {
    const had = friendGrant(ownerId);
    const marks2 = {};
    // The marks of device keys the card no longer names are dropped; the owner key's never (§6.3, 4).
    for (const k of Object.keys(had.marks)) if (allowed.indexOf(k) !== -1 || k === allowed[0]) marks2[k] = had.marks[k];
    marks2[signer] = Math.max(whole(marks2[signer]) ? marks2[signer] : 0, serial);
    ownerSt.friend_grants[ownerId] = { marks: marks2, grant: toBase64(statement) };
    await saveOwner();
  }

  /*
   * What the owner's page fetched from a friend (from the friend's agent in a meeting, or from the
   * friend's deputy by a grant), in its airlock (§11.3, §11.5): checked by airlock.js at once, and
   * kept sealed in held/<id>.sealed under a file key of its own (wrapped by `wrap`), never in clear,
   * until the owner lets it in (then put in the vault as a `received` entry, the same sealed bytes)
   * or discards it. The standing yes lets a green file in from a friend whose own key the session
   * proved, or whose own grant named it (§4.2); a red or yellow one pauses it.
   */
  let fetched = null; // id -> record (sealed `fetched`)
  async function loadFetched() {
    if (fetched) return fetched;
    fetched = new Map();
    const rows = (await loadSealed("fetched")) || [];
    for (const r of Array.isArray(rows) ? rows : []) if (isObject(r) && isHex(r.id, 16)) fetched.set(r.id, r);
    return fetched;
  }
  const saveFetched = () => saveSealed("fetched", [...fetched.values()]);
  /** Unreleased files expire (dap_share.sweep, SPEC §15.8): their sealed bytes deleted. */
  async function sweepFetched() {
    await loadFetched();
    const t = now();
    let gone = false;
    for (const [id, r] of [...fetched]) {
      const until = whole(r.expires) ? r.expires : (whole(r.at) ? r.at * 1000 : 0) + limits.PAGE_HELD_DAYS;
      if (until > t) continue;
      fetched.delete(id);
      await storage.file("held/" + id + ".sealed").remove();
      gone = true;
    }
    if (gone) {
      await saveFetched();
      changed();
    }
    return gone;
  }
  /** Whether a file with this SHA-256 from this sender is in the page's airlock or its Received (dap_share.already_have). */
  async function alreadyHave(from, sha) {
    await start();
    await sweepFetched();
    for (const r of fetched.values()) if (r.from === from && r.item.sha256 === sha) return true;
    const list = heads.manifest ? heads.manifest.list.entries : [];
    return list.some((e) => isObject(e) && e.removed === false && e.place === "received" && e.sha256 === sha && e.from === from);
  }
  /*
   * The browser's grant (part 3b-4, docs/CLOUD.md §11.12, 3): `estimate` is navigator.storage.estimate
   * (owner.js), or null where the page has none. A reading is { at, quota, usage }, quota null when the
   * browser does not say: no estimate, a call that throws or is refused, no answer in ESTIMATE_WAIT,
   * or a quota that is not a whole number above 0. Never 1 GiB assumed: then the floor decides.
   */
  let reading = null;
  let readingNow = null;
  function readEstimate(force = false) {
    if (!force && reading && now() - reading.at < limits.ESTIMATE_FRESH) return Promise.resolve(reading);
    if (readingNow) return readingNow;
    readingNow = (async () => {
      const at = now();
      let got = null;
      if (typeof estimate === "function") {
        let timer = null;
        try {
          got = await Promise.race([
            Promise.resolve().then(() => estimate()),
            new Promise((resolve) => {
              timer = setTimeout(() => resolve(null), limits.ESTIMATE_WAIT);
            }),
          ]);
        } catch (e) {
          got = null;
        } finally {
          if (timer) clearTimeout(timer);
        }
      }
      const quota = isObject(got) && whole(got.quota) && got.quota > 0 ? got.quota : null;
      reading = { at, quota, usage: quota !== null && whole(got.usage) ? got.usage : quota !== null ? 0 : null };
      return reading;
    })().finally(() => {
      readingNow = null;
    });
    return readingNow;
  }
  /** What the airlock may hold now by a reading: { total, sender, reserve, by } (by: "max", "browser" or "floor"). */
  function heldLimits(r) {
    const known = !!(r && r.quota !== null);
    const half = known ? Math.floor(r.quota / 2) : limits.PAGE_HELD_FLOOR;
    const total = Math.min(limits.PAGE_HELD_MAX, half);
    const by = limits.PAGE_HELD_MAX <= half ? "max" : known ? "browser" : "floor";
    // One friend never takes the whole airlock (decided in the specification): below twice a sender's bytes, half.
    const sender = total < 2 * limits.PAGE_HELD_SENDER ? Math.floor(total / 2) : limits.PAGE_HELD_SENDER;
    const reserve = known ? Math.max(limits.PAGE_HELD_RESERVE, Math.floor(r.quota / 10)) : null;
    return { total, sender, reserve, by };
  }
  const NO_ROOM_PHONE = "telefonen har inte plats för fler mottagna filer just nu";
  /** For Settings (§11.12, 3.4): what waits in the airlock, of how much, and what decided it (from the last reading). */
  function heldView() {
    const h = heldLimits(reading);
    let bytes = 0;
    let items = 0;
    if (fetched)
      for (const r of fetched.values()) {
        bytes += whole(r.item && r.item.size_bytes) ? r.item.size_bytes : 0;
        items++;
      }
    return { bytes, items, total: h.total, sender: h.sender, by: h.by };
  }
  /**
   * Whether the page's airlock takes a file of `size` from `from` now, by the agents' QUOTAS
   * (dap_share.can_receive) and the browser's grant (§11.12, 3): a file the page can check, at most
   * PAGE_HELD_ITEMS and a sender's share waiting from one sender, the airlock's total in all, and
   * room left in the browser's grant for the page's own writes. `pending` is what was accepted and
   * has not landed yet ({ items, bytes } from this sender, `total` from all), counted as held, and
   * against the reserve too.
   */
  async function canReceive(from, size, pending = null) {
    await start();
    await sweepFetched();
    if (!whole(size) || size > limits.PAGE_REVIEW_MAX) return { ok: false, why: "för stor för att granskas på telefonen" };
    const r = await readEstimate();
    const h = heldLimits(r);
    const p = isObject(pending) ? pending : {};
    let n = whole(p.items) ? p.items : 0;
    let mine = whole(p.bytes) ? p.bytes : 0;
    let all = whole(p.total) ? p.total : 0;
    // Against the reserve: what is on its way, and what landed since the reading (its usage does not
    // hold it yet; review 3b-4, findings 5 and 7). A file of the reading's own second counts too.
    let coming = all;
    for (const x of fetched.values()) {
      const b = whole(x.item && x.item.size_bytes) ? x.item.size_bytes : 0;
      if (r && whole(r.at) && (!whole(x.at) || x.at * 1000 >= r.at - 1000)) coming += b;
      all += b;
      if (x.from === from) {
        n++;
        mine += b;
      }
    }
    if (n >= limits.PAGE_HELD_ITEMS) return { ok: false, why: "för många filer väntar redan från den vännen" };
    if (mine + size > h.sender) return { ok: false, why: "avsändarens kvot är full" };
    if (all + size > h.total) return { ok: false, why: h.by === "max" ? "inkorgen är full" : NO_ROOM_PHONE };
    if (h.reserve !== null && r.usage + coming + size > r.quota - h.reserve) return { ok: false, why: NO_ROOM_PHONE };
    return { ok: true, why: null };
  }
  // The limits that are the sender's own doing: only these pause a friend at level 3 (attacker-ATK-5,
  // honest-M1), and only for what the friend pushed. One large file, or a full inbox other senders
  // filled, or the phone's own room, is only a refusal.
  const SENDER_LIMITS = Object.freeze(["för många filer väntar redan från den vännen", "avsändarens kvot är full"]);
  async function takeFetched({ from, display_name = "", item, bytes, standing = false, via = "agent", pushed = true }) {
    await start();
    if (!asOwner) throw deviceError("kind", "only the owner's page fetches from friends");
    if (!S.isDapId(from) || !isObject(item) || !(bytes instanceof Uint8Array)) throw deviceError("bad-input", "a file from a friend");
    await loadFetched();
    // Asked again as it lands: the same file from the same sender is taken once, however many offers named it.
    if (await alreadyHave(from, typeof item.sha256 === "string" ? item.sha256 : toHex(sha256(bytes)))) return { skipped: true, why: "redan mottagen" };
    const can = await canReceive(from, bytes.length);
    if (!can.ok) {
      // Over a limit: refused at every level; at level 3 it is a hard fault and pauses that friend
      // (docs/AGENTS.md §2.2, §2.5, choice D). The level is kept for when the owner turns it on again.
      if (pushed !== false && SENDER_LIMITS.includes(can.why) && heads.state && effectiveLevel(effective().friends[from]) === 3) {
        await ownerDecide("standing-off", { dap_id: from, paused: { colour: "red", at: S.formatTime(now()) } });
      }
      throw deviceError("room", can.why);
    }
    const wire = {};
    for (const k of ["id", "title", "kind", "filename", "size_bytes", "sha256", "summary"]) if (own(item, k)) wire[k] = item[k];
    // The colour, decided closed (§10.10): a check that cannot run here is yellow, never green.
    let res;
    try {
      res = airlock.checksBy(stateList().rules) ? await airlock.checkFile(plain(wire), bytes) : { hold: true };
    } catch (e) {
      res = { colour: "red", findings: [], executable: false, filename: null };
    }
    const id = randomHex(8);
    const rec = { id, from, display_name: codeSlice(String(display_name || ""), 64), via, item: wire, at: Math.floor(now() / 1000), expires: now() + limits.PAGE_HELD_DAYS, standing: standing === true };
    if (res.hold) Object.assign(rec, { colour: "yellow", filename: airlockDefault.cleanName(wire.filename, 128, "") || "fil", executable: false, findings: [], notes: [] });
    else if (res.refused) Object.assign(rec, { colour: "red", filename: null, executable: false, findings: [], notes: [], refusedName: true });
    else Object.assign(rec, { colour: res.colour, filename: res.filename, executable: !!res.executable, findings: res.findings || [], notes: res.notes || [], nameOnly: byNameOnly(res, bytes) });
    // Sealed at once under a file key of its own: what was received never lies in the page's storage in clear.
    const fileKey = random(32);
    const salt = random(32);
    const part = storage.file("held/" + id + ".sealed");
    await part.write(new Uint8Array(0));
    const sealer = new S.StreamSealer(fileKey, salt);
    for (let at = 0; at < bytes.length; at += 16 * S.PIECE) await part.append(sealer.update(bytes.subarray(at, Math.min(at + 16 * S.PIECE, bytes.length))));
    await part.append(sealer.finish());
    rec.key = toBase64(await wrapRaw(keys.wrap, fileKey));
    fileKey.fill(0);
    rec.sealed = { blob: sealer.blob, blob_bytes: sealer.blob_bytes, size_bytes: sealer.size_bytes, sha256: sealer.sha256 };
    fetched.set(id, rec);
    await saveFetched();
    changed();
    // The friend's level decides (docs/AGENTS.md §2.2), read now that the file has come (§2.7):
    // level 2 is the standing yes as before (docs/SCREEN.md §4.3), level 3 lets in every colour, a
    // program never (it stays sealed here until the computer takes it).
    const what = letInNow(from, rec.colour, rec.executable, rec.standing === true);
    if (what === "in") {
      try {
        await letInFetched(id, { by: effectiveLevel(effective().friends[from]) === 3 ? "level3" : "standing_yes" });
      } catch (e) {
        if (!(e instanceof DeputyNo) && e.code !== "no-deputy" && e.code !== "level") throw e;
      }
    } else if (what === "wait-pause" && rec.nameOnly !== true) await ownerDecide("standing-off", { dap_id: from, paused: { colour: rec.colour, at: S.formatTime(now()) } });
    return fetched.has(id) ? viewFetched(fetched.get(id)) : { id, let_in: true, colour: rec.colour };
  }
  function viewFetched(r) {
    return { id: r.id, from: r.from, display_name: r.display_name, via: r.via, name: r.filename, size_bytes: r.item.size_bytes, colour: r.colour, executable: !!r.executable, findings: plain(r.findings || []), notes: plain(r.notes || []), at: r.at };
  }
  /**
   * *Släpp in* of a fetched file (§11.5, choice G a): its sealed bytes put in the vault, and a
   * `received` entry naming them. `by` "standing_yes" or "level3" is a file let in without a press
   * (docs/AGENTS.md §2.3): only while the friend's level, read now, still says "in" (a lowering
   * while the file was on its way counts, §2.7), and then red goes in too at level 3. A program
   * never lands on a phone, at any level.
   */
  async function letInFetched(id, { by = null } = {}) {
    await start();
    await loadFetched();
    const r = fetched.get(id);
    if (!r) throw deviceError("gone", "no such file");
    if (r.executable || r.refusedName) throw deviceError("program", "a program is never let in on a phone");
    const unseen = by === "standing_yes" || by === "level3";
    if (unseen) {
      const what = letInNow(r.from, r.colour, r.executable, r.standing === true);
      if (what !== "in" || (by === "level3") !== (effectiveLevel(effective().friends[r.from]) === 3)) throw deviceError("level", "väntar på ditt ja");
    }
    if (r.colour !== "green" && r.colour !== "yellow" && by !== "level3") throw deviceError("colour", "only green and yellow are let in");
    if (!deputy) throw deviceError("no-deputy", "the cloud is not made yet");
    const part = storage.file("held/" + id + ".sealed");
    await on("file", (l) => l.filePut({ kind: "blob", blob: r.sealed.blob }, r.sealed.blob_bytes, (at, n) => part.read(at, n)));
    if (unseen && letInNow(r.from, r.colour, r.executable, r.standing === true) !== "in") {
      // Lowered while the bytes went up (§2.7): the file waits after all, and its blob goes again.
      try {
        await on("small", (l) => l.post("drop", { blobs: [r.sealed.blob], notes: [], requests: [] }));
      } catch (e) {
        if (!(e instanceof DeputyNo)) throw e;
      }
      throw deviceError("level", "väntar på ditt ja");
    }
    const key = toHex(await unwrapFileKey(keys.wrap, fromBase64(r.key)));
    let written = null;
    await writeManifest((list, serial) => {
      const taken = new Set(list.entries.filter((e) => isObject(e) && e.removed === false && e.place === "received").map((e) => e.name));
      written = { id: randomHex(8), place: "received", name: freeName(r.filename, taken), size_bytes: r.sealed.size_bytes, sha256: r.sealed.sha256, modified: Math.floor(now() / 1000), blob: r.sealed.blob, blob_bytes: r.sealed.blob_bytes, key, kind: typeof r.item.kind === "string" ? r.item.kind : null, title: codeSlice(typeof r.item.title === "string" && r.item.title ? r.item.title : r.filename, 120), by: lineId(), head: serial, removed: false, from: r.from };
      list.entries.push(written);
      return list;
    });
    fetched.delete(id);
    await part.remove();
    await saveFetched();
    changed();
    return { id: written.id, name: written.name };
  }
  /** *Kasta* of a fetched file (after the screen's five seconds for Ångra): its sealed bytes deleted. */
  async function discardFetched(id) {
    await start();
    await loadFetched();
    if (!fetched.has(id)) throw deviceError("gone", "no such file");
    fetched.delete(id);
    await storage.file("held/" + id + ".sealed").remove();
    await saveFetched();
    changed();
    return { ok: true };
  }
  /** A fetched file's bytes, unsealed for the owner's press only (*Öppna med…*, *Spara eller dela*, §10.10); nothing of it is kept. */
  async function fetchedFile(id) {
    await start();
    await loadFetched();
    const r = fetched.get(id);
    if (!r) throw deviceError("gone", "no such file");
    const part = storage.file("held/" + id + ".sealed");
    const size = await part.size();
    const chunks = async function* () {
      for (let at = 0; at < size; at += 16 * S.PIECE) yield await part.read(at, Math.min(16 * S.PIECE, size - at));
    };
    const key = await unwrapFileKey(keys.wrap, fromBase64(r.key));
    try {
      return await S.unsealStream(chunks(), key, r.sealed.size_bytes, r.sealed.sha256, r.sealed.blob_bytes, r.sealed.blob);
    } finally {
      key.fill(0);
    }
  }
  /**
   * The owner's contacts beside the state's (agent-friends.js): a no to a request kept in the
   * state's `declined`, the key a session proved for somebody asked kept in the state's `asked`
   * (§6.3, 8), the owner's own ask written as the decision `ask` (§10.9).
   */
  async function ownerContact(op, { dap_id, display_name = "", public_key = null } = {}) {
    await start();
    if (!asOwner || !S.isDapId(dap_id)) throw deviceError("bad-input", "a dap_id");
    if (op === "ask") return ownerDecide("ask", { dap_id, display_name: codeSlice(String(display_name || dap_id), 64) || dap_id });
    if (op === "unask") return ownerDecide("unask", { dap_id });
    if (op === "block") return ownerDecide("block", { dap_id });
    if (op === "request") {
      // A friend request met by the page's agent (§11.12, 1.9, 1.12): into the state at once, which is
      // this page's turn for it, so every device shows it once the page is closed. `via` "agent".
      const st = stateList();
      if ((st.blocked || []).indexOf(dap_id) !== -1 || (st.declined || []).indexOf(dap_id) !== -1 || (isObject(st.friends) && isObject(st.friends[dap_id]))) return false;
      if (!isHex(public_key, 64) || fingerprint(public_key) !== dap_id) return false;
      const had = (Array.isArray(st.requests) ? st.requests : []).find((r) => isObject(r) && r.dap_id === dap_id);
      if (had && had.key === public_key) return true;
      const t = now();
      const row = { dap_id, key: public_key, display_name: codeSlice(String(display_name || dap_id), 64) || dap_id, id: randomHex(16), issued_at: S.formatTime(t), expires_at: S.formatTime(t + limits.REQUEST_DAYS), at: S.formatTime(t), via: "agent", card: null };
      await writeState((x) => {
        const rows = (Array.isArray(x.requests) ? x.requests : []).filter((r) => isObject(r) && r.dap_id !== dap_id).concat([row]);
        rows.sort((a, b) => cmp(a.at, b.at) || cmp(a.dap_id, b.dap_id));
        x.requests = rows.slice(-MAX_FRIEND_REQUESTS);
      });
      return true;
    }
    if (op === "undecline") {
      // *Lägg till igen* (§11.8): the old address a friend moved from is no longer declined.
      const st = stateList();
      if (!(Array.isArray(st.declined) && st.declined.indexOf(dap_id) !== -1)) return null;
      await writeState((x) => {
        x.declined = (Array.isArray(x.declined) ? x.declined : []).filter((y) => y !== dap_id);
      });
      return null;
    }
    if (op === "decline" || op === "remember") {
      const st = stateList();
      if (op === "decline" && Array.isArray(st.declined) && st.declined.indexOf(dap_id) !== -1) return null;
      if (op === "remember" && !(isObject(st.asked) && isObject(st.asked[dap_id]) && st.asked[dap_id].public_key !== public_key)) return null;
      await writeState((x) => {
        if (op === "decline") x.declined = (Array.isArray(x.declined) ? x.declined : []).concat([dap_id]).slice(-1000);
        else if (isObject(x.asked) && isObject(x.asked[dap_id]) && isHex(public_key, 64)) x.asked[dap_id] = Object.assign({}, x.asked[dap_id], { public_key });
      });
      return null;
    }
    throw deviceError("kind", "not a contact change");
  }
  /** What the page's agent reads of the owner's contacts: the effective state's friends, asked, blocked and declined (§10.9). */
  function contactsNow() {
    const eff = heads.state ? effective() : null;
    const st = stateList();
    return {
      friends: eff ? plain(eff.friends) : {},
      asked: eff && isObject(eff.asked) ? plain(eff.asked) : {},
      blocked: eff ? eff.blocked.slice() : [],
      declined: Array.isArray(st.declined) ? st.declined.slice() : [],
      me_name: isObject(st.me) && typeof st.me.display_name === "string" ? st.me.display_name : "",
      // Part 3b-4 (§11.12, 1.8): the requests that wait in the state, as the owner key took them in.
      requests: Array.isArray(st.requests) ? plain(st.requests.filter((r) => isObject(r) && S.isDapId(r.dap_id))) : [],
    };
  }

  function view() {
    const eff = heads.state ? effective() : null;
    const list = heads.manifest ? heads.manifest.list : null;
    const shutSetNow = heads.state ? shutKeys() : [];
    const authorsHeld = (e) => {
      const a = own(authors, versionOf(e)) ? authors[versionOf(e)] : [];
      const v = vouchers();
      return a.some((k) => shutSetNow.indexOf(k) !== -1 || (k !== owner.public_key && v.indexOf(k) === -1));
    };
    return {
      device: onCard() && !!vault,
      removed: gone === "removed",
      shut: shutInfo ? Object.assign({}, shutInfo) : null,
      behind,
      wants_box: wantsBox,
      // §11.8: this device is the one named to take over if the computer is gone, with the statement kept.
      successor: !asOwner && !!(successionKept && newestCard() && newestCard().body.successor === me),
      // §11.8: the last check of that succession: { holds, word, since, asked_at, checked_at }, null before one.
      take_over: takeOverInfo ? Object.assign({}, takeOverInfo) : null,
      as_of: heads.manifest ? heads.manifest.issued_at : null,
      files: list ? list.entries.filter((e) => isObject(e) && e.removed === false && e.place !== "received").map((e) => ({ id: e.id, place: e.place, name: e.name, size_bytes: e.size_bytes, modified: e.modified, kind: e.kind === undefined ? null : e.kind, by: lineKey(e), held: authorsHeld(e), later: laterOf(list, e) })) : [],
      received: list ? list.entries.filter((e) => isObject(e) && e.removed === false && e.place === "received").map((e) => ({ id: e.id, name: e.name, size_bytes: e.size_bytes, modified: e.modified })) : [],
      notes: [...inbox.values()].map((n) => ({ slot: n.slot, from: n.body ? n.body.from : n.from, what: n.what, why: n.why || n.held || null, name: n.body ? (n.checked && typeof n.filename === "string" ? n.filename : airlockDefault.cleanName(n.body.item.filename, 128, "")) : null, size_bytes: n.body ? n.body.item.size_bytes : null, issued_at: n.body ? n.body.issued_at : null, colour: n.colour, checked: n.checked, executable: !!n.executable, findings: n.findings || [], notes: n.notes || [] })),
      effective: eff ? { friends: Object.keys(eff.friends), blocked: eff.blocked, shares: eff.shares.map((s) => s.id), waiting: eff.waiting, live: eff.live } : null,
      shut_set: shutSetNow,
      pending: mine.decisions.filter((d) => d.n > appliedFor(me)).length,
      // What the screen's rows say *Görs när datorn är på* of (§10.12): the friend, share or note each of this device's pending decisions is about.
      pending_for: mine.decisions.filter((d) => d.n > appliedFor(me)).map((d) => (typeof d.dap_id === "string" ? d.dap_id : typeof d.id === "string" ? d.id : typeof d.slot === "string" ? d.slot : null)).filter((x) => x),
      refused: Array.isArray(stateList().refused) ? stateList().refused.filter((r) => isObject(r) && r.by === me) : [],
      queue: queue.length,
      day_bytes: dayBytes(),
      // Files sealed here and not yet named by a head: *Väntar på att skickas* (§10.7, §10.12).
      sealing: [...sending.values()].map((x) => Object.assign({}, x)),
      due: due.length,
      screen: eff ? screenOf(eff) : null,
      owner: asOwner ? ownerView() : null,
      // What the owner's page fetched from friends and holds sealed in its airlock (§11.3, §11.5).
      fetched: fetched ? [...fetched.values()].map(viewFetched) : [],
      // Part 3b-4 (§11.12, 1.5): friend requests as every device shows them, by the one function.
      requests: requestsView(),
      // Build step 5 (docs/AGENTS.md §3.8, §7.3): the owner's projects as the effective state says
      // them, only when the owner key writes the state's `projects` (a computer of step 5 or later):
      // a computer from before would refuse a project decision as an unknown kind.
      projects: eff && Array.isArray(eff.projects) ? projectsView(eff, list) : null,
    };
  }

  /** The screen's rows of the projects (projects-core.js screenProjects), and this device's pending decisions about them. */
  function projectsView(eff, list) {
    const pending = mine.decisions.filter((d) => d.n > appliedFor(me) && typeof d.kind === "string" && d.kind.startsWith("project-")).map((d) => d.id);
    return screenProjects({ rows: eff.projects, list: list ? list.entries : [], friends: eff.friends, pending, blocked: eff.blocked, now: now(), parseTime: S.parseTime });
  }

  /**
   * One of my side's files of a project, for the owner's press on the phone (§3.8, honest-M11):
   * fetched on demand from the vault, checked as every unsealing is, and kept on the phone within
   * its project budget (PAGE_PROJECT_MAX a project, PAGE_PROJECTS_MAX in all; the file opened
   * longest ago leaves first, and an older version of the same path at once). Gives its bytes.
   */
  async function projectFile(project, path, { onProgress = null } = {}) {
    await start();
    const e = heads.manifest ? projectEntries(heads.manifest.list.entries, project).find((x) => x.path === path) : null;
    if (!e) throw deviceError("gone", "no such file");
    const keptRows = Array.isArray(await storage.get("project_kept")) ? await storage.get("project_kept") : [];
    const name = (k) => "project/" + k.project + "/" + k.sha256;
    const had = keptRows.find((k) => k.project === project && k.path === path && k.sha256 === e.sha256);
    let bytes = null;
    if (had) {
      const f = storage.file(name(had));
      const n = await f.size();
      if (n === e.size_bytes) bytes = await f.read(0, n);
      if (bytes && shaHex(bytes) !== e.sha256) bytes = null;
    }
    if (!bytes) bytes = await fetchEntry(e.id, { onProgress });
    const plan = keepPlan(keptRows, { project, path, sha256: e.sha256, size: bytes.length, at: now() }, { perProject: limits.PAGE_PROJECT_MAX, total: limits.PAGE_PROJECTS_MAX });
    for (const k of plan.drop) if (!plan.keep.some((x) => name(x) === name(k))) await storage.file(name(k)).remove();
    if (plan.fits && !had) await storage.file(name({ project, sha256: e.sha256 })).write(bytes);
    await storage.put("project_kept", plan.keep);
    return { name: e.name, path: e.path, bytes };
  }

  /**
   * What the screen draws of the effective state (§10.12), and nothing else: the friends with their
   * names and standing yes, the blocked and asked, the shares, whether the live folder is on, the
   * owner's name, the devices the state names, and the shut keys the owner key signed. No key but
   * the devices' public ones.
   */
  function screenOf(eff) {
    const st = stateList();
    const friends = {};
    // Whether the state list was written by a computer (or owner page) that knows levels: it writes
    // `level` on every friend. One from before levels (a Mac still on 0.10.0) refuses a `level-down`
    // as an unknown kind, so its friends get no `level` here and the screen keeps the switch, asking
    // friends/direction (`standing-off`), which every computer knows (honest-M2).
    const stFriends = isObject(st.friends) ? st.friends : {};
    const levelsKnown = asOwner || levelsKnownIn(stFriends);
    for (const id of Object.keys(eff.friends)) {
      const f = eff.friends[id];
      if (!isObject(f)) continue;
      friends[id] = { display_name: typeof f.display_name === "string" && f.display_name ? f.display_name : id, receive_without_button: f.receive_without_button === true, paused: isObject(f.paused) ? plain(f.paused) : null };
      if (levelsKnown) friends[id].level = friendLevel(f);
    }
    const asked = {};
    for (const id of Object.keys(isObject(eff.asked) ? eff.asked : {})) asked[id] = isObject(eff.asked[id]) && typeof eff.asked[id].display_name === "string" ? eff.asked[id].display_name : id;
    const devices = {};
    const named = isObject(st.devices) ? st.devices : {};
    for (const k of cardDevices()) devices[k] = isObject(named[k]) && typeof named[k].name === "string" ? named[k].name : "";
    return {
      friends,
      blocked: eff.blocked.slice(),
      asked,
      shares: eff.shares.map((x) => plain(x)),
      live: st.live === true,
      me_name: isObject(st.me) && typeof st.me.display_name === "string" ? st.me.display_name : "",
      devices,
      state_shut: Array.isArray(st.shut) ? st.shut.filter((k) => typeof k === "string") : [],
    };
  }

  /**
   * A file of the vault fetched whole and unsealed (§10.6, §10.10), on the owner's press only: an
   * own file or one let in, by its entry id. Checked against its entry as every unsealing is (the
   * blob id, the lengths, the SHA-256); nothing of it is kept. Gives its bytes.
   */
  async function fetchEntry(id, { onProgress = null } = {}) {
    await start();
    const base = heads.manifest;
    const e = base ? base.list.entries.find((x) => isObject(x) && x.id === id && x.removed === false) : null;
    if (!e || !S.isHex32(e.blob) || !S.isHex32(e.key) || !whole(e.blob_bytes) || !whole(e.size_bytes)) throw deviceError("gone", "no such file");
    if (e.size_bytes > limits.PAGE_FILE_MAX) throw deviceError("too-big", "at most 200 MiB to a page");
    const parts = [];
    let got = 0;
    await on("file", (l) =>
      l.fileGet({ kind: "blob", blob: e.blob }, (c) => {
        parts.push(c);
        got += c.length;
        if (onProgress) {
          try {
            onProgress(got, e.blob_bytes);
          } catch (err) {
            /* the page's display */
          }
        }
      }, { from: 0, max: e.blob_bytes })
    );
    return S.unsealStream(join(parts), fromHex(e.key), e.size_bytes, e.sha256, e.blob_bytes, e.blob);
  }

  return {
    start,
    helloFields,
    deviceFields,
    takeDevice,
    sync,
    add,
    resume,
    flushHeads,
    headDue,
    cancel,
    remove,
    decide,
    shut,
    shutBack,
    check,
    letIn,
    discard,
    view,
    fetchEntry,
    projectFile,
    /** My side's current files of one project (§3.8), as the list held names them. */
    projectFiles: (id) => (heads.manifest ? projectEntries(heads.manifest.list.entries, id) : []),
    /** What a phone keeps of opened project files (§3.8): [{ project, path, sha256, size, at }]. */
    projectKept: async () => (Array.isArray(await storage.get("project_kept")) ? plain(await storage.get("project_kept")) : []),
    /** For a press that needs the newest list (the files view): the list held, entries as the screen may show them. */
    entries: () => (heads.manifest ? plain(heads.manifest.list.entries).map((e) => ({ id: e.id, place: e.place, name: e.name, size_bytes: e.size_bytes, removed: e.removed })) : []),
    /** *Hämta mer per dag* (§10.10): PAGE_DAY_BYTES for this page, at most 2 GiB. */
    async setDayBytes(n) {
      notes.dayBytes = whole(n) ? Math.min(n, limits.PAGE_DAY_BYTES_MAX) : null;
      await saveNotes();
    },
    /** The bytes of a file held after its check (§10.10), for the owner's press only. */
    async heldFile(slot) {
      const f = storage.file("held/" + slot);
      return f.read(0, await f.size());
    },
    get public_key() {
      return me;
    },
    get box_key() {
      return box ? box.public_key : null;
    },
    close: closeLines,
    limits,
    // The owner's page only (§11): role "owner".
    async setDeputy(d) {
      await start();
      if (!asOwner || !isObject(d) || !S.isDapId(d.dap_id) || !isHex(d.public_key, 64) || fingerprint(d.public_key) !== d.dap_id) throw deviceError("bad-input", "a deputy");
      const was = deputy ? deputy.dap_id : null;
      deputy = { dap_id: d.dap_id, public_key: d.public_key, relay: { host: String(d.relay.host).toLowerCase(), port: d.relay.port } };
      await storage.put("deputy", deputy);
      if (was !== deputy.dap_id) {
        // Whatever was at another deputy is not at this one: everything is posted again (§9.2).
        closeLines();
        ownerSt.posted = null;
        ownerSt.boxes = {};
        ownerSt.friends_posted = null;
        ownerSt.limits_posted = false;
        ownerSt.grants = {};
        heads = heads.state && heads.state.local ? { state: heads.state } : {};
        marks = {};
        first = {};
        await saveOwner();
        await saveMarks();
        await saveLists();
      }
      changed();
    },
    again,
    /** §11.8: the device's check of its succession, and the old inbox after a take-over. */
    takeOverCheck,
    carryInbox,
    /** §11.8: what the owner's page keeps of the take-over it came from ({ old, old_key, succession, old_card, at }), or null. */
    tookOver: () => (asOwner && ownerSt && isObject(ownerSt.took_over) ? plain(ownerSt.took_over) : null),
    addFriend,
    addDevice,
    deviceAnswer,
    removeDevice,
    ownerSet,
    postRecovery,
    recoveryKept,
    card: () => (card ? { bytes: card.bytes, serial: card.serial, body: plain(card.body) } : null),
    role,
    // Part 3b-4 (§11.12, 1.2): *Vänförfrågningar när allt är av* on the owner's page; the requests a device looks at.
    setStrangers,
    /** §11.12, 1.12: the line on requests a take-over left behind, said once: OK puts it away. */
    async lostSeen() {
      await start();
      if (!asOwner || !isObject(ownerSt.took_over)) return;
      ownerSt.took_over.requests_lost = 0;
      await saveOwner();
      changed();
    },
    strangers: () => !!(asOwner && ownerSt && ownerSt.strangers !== false),
    lookAtRequests,
    // The owner's page toward friends (§11.3, part 3b-2: agent-friends.js).
    takeFriendCard,
    friendCard,
    heldFriendCard,
    succeedFriend,
    grantOf,
    grantItemsNow,
    shareItem,
    fetchBlob,
    openBox,
    friendGrant,
    setFriendGrant,
    alreadyHave,
    canReceive,
    readEstimate: (force = true) => readEstimate(force),
    held: heldView,
    sweepFetched,
    takeFetched,
    letInFetched,
    discardFetched,
    fetchedFile,
    ownerContact,
    contactsNow,
    loadFetched: async () => {
      await start();
      await loadFetched();
      changed();
    },
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
