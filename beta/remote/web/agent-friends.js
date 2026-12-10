/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * The owner's page toward friends (docs/CLOUD.md §11.3, part 3b-2, its second third): the page's
 * agent (agent-core.js) given what the owner's page holds (owner-core.js, device-core.js in the role
 * "owner"), so that a friend's agent meets the page as it meets an agent. No DOM: Node tests run it
 * against the real Python agent, the real Node agent, the real relay and the real deputy, both ways
 * (test/agent-friends.test.js).
 *
 *   const a = await createOwnerAgent({ owner, door });   owner: openOwner's answer
 *   await a.open();             the meeting window: registered with the relay; `serving/` filled
 *   a.close();                  the window shut: the registration let go, `serving/` emptied
 *   await a.browse(dap_id);     *Se mapp*: their agent, or their deputy when the knock reaches it
 *   await a.fetchFrom(dap_id, ids);   *Hämta*: into the page's airlock, sealed
 *   await a.find(query);  await a.setListed(on);   the directory, while registered
 *   await a.askFriend(dap_id, name);  a friend request, asked again every ASK_AGAIN while the page is open
 *   await a.leaveTurn();        a share for friends: delivered to each friend whose agent answers,
 *                               left at each friend's deputy that answers instead (§7)
 *   a.stop();                   the page closed: nothing runs
 *
 * What it does, and from where (each the agent's own, ported, never new):
 *   - a friend's SHARE_HELLO is answered with the items of that friend's newest grant (§10.8), each
 *     with a capability, and only those whose file is in OPFS `serving/`: fetched whole from the own
 *     deputy, checked and unsealed there (§3.1) while the window is open, the smallest first, at most
 *     PAGE_SERVE_MAX in all; `serving/` is emptied when the window closes;
 *   - what a friend offers (their offer after the hello, their meeting's items that are not on their
 *     live folder, and *Hämta*) is fetched into the page's airlock (device-core.js `takeFetched`),
 *     checked by airlock.js and kept sealed under a file key of its own until the owner says yes;
 *   - the directory (`list`, `unlist`, `directory`): listed only while registered;
 *   - *Se mapp* and *Hämta* by SHARE_HELLO to the friend's agent, or DEPUTY_HELLO to the friend's
 *     deputy when the knock with `deputy` reaches one (§6.2, §6.3: dap_cloud.FriendSide.at_deputy,
 *     fetch), the grant read by every rule of §6.3, 3 to 5;
 *   - a share for friends delivered at once to each friend whose agent answers (§9.7 item 14), and
 *     left at each friend's deputy that answers instead (§7: room, put, note), once when it is made
 *     and again every LEAVE_EVERY only while the page is open (dap_cloud.FriendSide.leave_turn);
 *   - friend requests asked again every ASK_AGAIN (90 s) only while the page is open, a friend
 *     request left at the deputy of an owner who asked this one (§7), and a valid grant from the
 *     deputy of one asked taken as their yes (§6.3, 8); a friend added is the owner key's
 *     (owner-core.js `addFriend`: the state, the deputy's list, the grants).
 *
 * The rule that never bends: the page decides only what the owner pressed (a friend request waits
 * for the owner; the standing yes is the owner's own setting), never shows or opens a received
 * byte inside the page, and runs nothing it received. No file key, vault key or seed lies in any
 * store in clear: what is fetched is sealed in `held/`, what is served is a vault file's own
 * plaintext in `serving/` (§11.3), only while the window is open.
 *
 * No optional chaining, no ??: this module also loads on an older WebKit.
 */
import { createAgent, cleanName, LIMITS as AGENT_LIMITS } from "./agent-core.js";
import { friendLine, keptKeys, pageKeys, DeputyNo, LIMITS as DEVICE_LIMITS } from "./device-core.js";
import { openLink as openLinkDefault, listenRelay as listenRelayDefault, linkError, RELAY_REASONS } from "./link.js";
import { toHex, fromHex, toBase64, fromBase64, fingerprint } from "./noise.js";
import { grantSerialTaken } from "./grants.js";
import { friendLevel } from "./levels.js";
import * as S from "./seal.js";
import { sha256 } from "../vendor/noble.js";

const MiB = 1024 * 1024;
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The numbers of docs/CLOUD.md §7, §11.3 and §11.9 the page keeps to (ms; SERIAL_AHEAD_MAX in s). */
export const FRIEND_LIMITS = Object.freeze({
  PAGE_SERVE_MAX: 200 * MiB, // what `serving/` holds at most, the smallest first (§11.3)
  LEAVE_EVERY: HOUR, // a knock for a friend with something to leave, this often while the page is open (§7)
  NO_ROOM_EVERY: 6 * HOUR, // and this often while that friend's deputy has no room
  LEAVE_LOOK: MINUTE, // how often the page looks whether something is due (dap_cloud: min(60, LEAVE_EVERY))
  ASK_AGAIN: 90 * 1000, // an unanswered friend request asked again (ASK_AGAIN_S)
  ASK_ROUND: 20, // ... at most this many in one round
  REQUEST_AGAIN: DAY, // a friend request left at one owner's deputy at most this often
  REQUEST_RETRY: HOUR, // after a 429 or 507 `requests`, not before this (part 3b-4, §11.12, 1.3)
  NOTE_DAYS: 30 * DAY,
  NOTE_MAX: 8192,
  REQUEST_DAYS: 30 * DAY,
  REQUEST_MAX: 2048,
  GRANT_DAYS: 30 * DAY,
  GRANT_BEHIND_CARD: 2 * DAY,
  AHEAD: 2 * DAY,
  SERIAL_AHEAD_MAX: 2592000,
  GRANT_BOX_MAX: MiB + 64, // a grant's box, refused before it is fetched when longer (§6.3, 2)
  LIST_MAX: 64 * MiB, // a grant's list, when it has one (§5.4)
  GRANT_ITEMS_MAX: 100,
  SERVE_DONE_MS: 60 * 1000, // after a file has left the page, how long the other end has to say it has it
  SERVE_WAIT_MS: 20 * 1000, // a friend fetching a granted file that is still being put in serving/: how long the page waits for it
  SERVE_RETRY_MS: 15 * 1000, // a file that could not be put in serving/ is tried again this long after, while the window is open
  SERVE_TRIES: 3, // ... at most this many times in one window
  SUCCESSOR_WAIT: S.SUCCESSOR_WAIT, // a friend's newest card ran out this long ago before a succession holds (§11.8)
  SUCCESSOR_ASKED: S.SUCCESSOR_ASKED, // ... and a knock for the old address found no newer card within this
  SUCCESSION_LOOK: DAY, // a friend whose card ran out with a successor is knocked for at most this often, while the page is open
});
function friendLimits(lower) {
  const out = Object.assign({}, FRIEND_LIMITS);
  if (lower && typeof lower === "object") for (const k of Object.keys(FRIEND_LIMITS)) if (typeof lower[k] === "number" && lower[k] >= 0 && lower[k] < FRIEND_LIMITS[k]) out[k] = lower[k];
  return Object.freeze(out);
}

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isHex = (v, n) => typeof v === "string" && v.length === n && /^[0-9a-f]+$/.test(v);
const whole = (v) => Number.isSafeInteger(v) && v >= 0;
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const randomHex = (n) => toHex(crypto.getRandomValues(new Uint8Array(n)));
const enc = new TextEncoder();
const RE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const RE_FILENAME = /^(?!\.{1,2}$)[^/\\\x00]{1,128}$/;
const KINDS = ["DOCUMENT", "IMAGE", "VIDEO", "AUDIO", "ARCHIVE", "CONTACT_CARD", "LINK"];
const isText = (v) => typeof v === "string" && !/[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/.test(v);
const points = (s) => [...s].length;
const unref = (t) => {
  if (t && typeof t.unref === "function") t.unref();
  return t;
};

/** A deputy that is not the one the owner's newest card names, or that gave no card: a stranger (§6.3, 1). */
class Unreached extends Error {}

/**
 * An item of a grant (§6.3, 5) or of a delivery note (§7, without blob, key, live and picked),
 * read by SPEC §15.6's rules for an offered item with no `capability` (dap_cloud.read_item): a
 * clean copy, or null. Members it does not know are left alone (not copied).
 */
export function readItem(obj, grant = true) {
  if (!isObject(obj) || own(obj, "capability")) return null;
  const ok =
    typeof obj.id === "string" &&
    RE_ID.test(obj.id) &&
    isText(obj.title) &&
    points(obj.title) >= 1 &&
    points(obj.title) <= 120 &&
    KINDS.indexOf(obj.kind) !== -1 &&
    isText(obj.filename) &&
    RE_FILENAME.test(obj.filename) &&
    Number.isSafeInteger(obj.size_bytes) &&
    obj.size_bytes >= 0 &&
    obj.size_bytes <= 2 ** 40 &&
    typeof obj.sha256 === "string" &&
    /^[0-9a-f]{64}$/.test(obj.sha256) &&
    (!own(obj, "summary") || (isText(obj.summary) && points(obj.summary) <= 200));
  if (!ok) return null;
  const item = {};
  for (const k of ["id", "title", "kind", "filename", "size_bytes", "sha256", "summary"]) if (own(obj, k)) item[k] = obj[k];
  if (own(obj, "until")) {
    try {
      S.parseTime(obj.until);
    } catch (e) {
      return null;
    }
    item.until = obj.until;
  }
  if (!grant) return item;
  if (!S.isHex32(obj.blob) || !S.isHex32(obj.key) || !Number.isSafeInteger(obj.blob_bytes)) return null;
  try {
    S.checkLengths(obj.size_bytes, obj.blob_bytes);
  } catch (e) {
    return null;
  }
  if (typeof obj.live !== "boolean" || typeof obj.picked !== "boolean") return null;
  return Object.assign(item, { blob: obj.blob, blob_bytes: obj.blob_bytes, key: obj.key, live: obj.live, picked: obj.picked });
}

const sameRelay = (a, b) => !!(a && b) && String(a.host || "").toLowerCase() === String(b.host || "").toLowerCase() && a.port === b.port;

/**
 * The owner's contacts for the page's agent (memoryContacts's surface), on the owner's state
 * (§10.9: friends, asked with the key a session proved, blocked, declined), with what the state does
 * not hold kept in a record of the page's own, sealed with `keep`: the friend requests that wait for
 * the owner (at most REQUESTS_PER_HOUR new ones an hour, the rest only counted, as the agents). A
 * friend added is the owner key's (owner-core.js `addFriend`).
 */
export async function ownerContacts(o, { now = () => Date.now(), limits = AGENT_LIMITS } = {}) {
  const storage = o.storage || null;
  const keys = storage ? await pageKeys(storage) : null;
  const core = o.core;
  let local = { requests: {}, successions: {} };
  if (storage) {
    const v = await storage.get("agent_contacts");
    const got = v ? await keptKeys.keepOpen(keys.keep, v) : null;
    if (isObject(got) && isObject(got.requests)) local = got;
  }
  if (!isObject(local.successions)) local.successions = {};
  const save = async () => {
    if (storage) await storage.put("agent_contacts", await keptKeys.keepSeal(keys.keep, local));
  };
  let fresh = [];
  let held = [];
  const hourAgo = () => now() - HOUR;
  const st = () => core.contactsNow();
  const c = {
    friend(id) {
      const f = st().friends[id];
      return isObject(f) ? { display_name: typeof f.display_name === "string" && f.display_name ? f.display_name : id, public_key: typeof f.public_key === "string" ? f.public_key : null, receive_without_button: f.receive_without_button === true, level: friendLevel(f) } : null;
    },
    friends: () => Object.keys(st().friends).sort().map((id) => Object.assign({ dap_id: id }, c.friend(id))),
    // Part 3b-4 (§11.12, 1.8, 1.12): the requests that wait are the state's, as every device reads them.
    requests: () => {
      const s = st();
      const t = now();
      return (s.requests || [])
        .filter((r) => !own(s.friends, r.dap_id) && s.blocked.indexOf(r.dap_id) === -1 && s.declined.indexOf(r.dap_id) === -1 && !(Date.parse(r.expires_at) <= t))
        .map((r) => ({ dap_id: r.dap_id, display_name: r.display_name, public_key: r.key, at: r.at, via: r.via }))
        .sort((a, b) => cmp(a.dap_id, b.dap_id));
    },
    isBlocked: (id) => st().blocked.indexOf(id) !== -1,
    isDeclined: (id) => st().declined.indexOf(id) !== -1,
    asked: () => new Set(Object.keys(st().asked)),
    askedName: (id) => {
      const a = st().asked[id];
      return isObject(a) && typeof a.display_name === "string" ? a.display_name : null;
    },
    heldBack() {
      held = held.filter((t) => t > hourAgo());
      return held.length;
    },
    async addFriend(id, displayName, publicKey) {
      if (!isHex(publicKey, 64) || fingerprint(publicKey) !== id) return null;
      await o.addFriend({ dap_id: id, public_key: publicKey, display_name: cleanName(displayName, 64, id) });
      return c.friend(id);
    },
    /**
     * A friend request met by the page's agent (a SHARE_HELLO in the meeting window): gated by
     * REQUESTS_PER_HOUR, which counts the deputy's rows taken within the hour too (by their `at`,
     * §11.12, 1.9), then into the state at once (`via` "agent"), so every device shows it.
     */
    async addRequest(id, displayName, publicKey) {
      if (c.isDeclined(id) || c.isBlocked(id)) return false;
      const waiting = (st().requests || []).some((r) => r.dap_id === id);
      if (!waiting) {
        fresh = fresh.filter((t) => t > hourAgo());
        const fromDeputy = (st().requests || []).filter((r) => r.via === "deputy" && Date.parse(r.at) > hourAgo()).length;
        if (fresh.length + fromDeputy >= limits.REQUESTS_PER_HOUR) {
          held = held.filter((t) => t > hourAgo()).concat([now()]);
          return false;
        }
        fresh.push(now());
      }
      return (await core.ownerContact("request", { dap_id: id, display_name: cleanName(displayName, 64, id), public_key: publicKey })) === true;
    },
    /** *Avböj* on the owner's page: the owner key's `decline`, done at once (§11.12, 1.6). */
    async decline(id) {
      if (!c.requests().some((r) => r.dap_id === id)) return false;
      try {
        await core.decide("decline", { dap_id: id });
        return true;
      } catch (e) {
        if (e && e.device) return false;
        throw e;
      }
    },
    /** *Acceptera* on the owner's page: the owner key's `accept` with the key the request proved, done at once; the grant follows (§11.12, 1.6). */
    async accept(id) {
      const r = (st().requests || []).find((x) => x.dap_id === id);
      if (!r || c.isBlocked(id) || c.isDeclined(id)) return null;
      try {
        await core.decide("accept", { dap_id: id, key: r.key, display_name: cleanName(r.display_name, 64, id) });
      } catch (e) {
        if (e && e.device) return null;
        throw e;
      }
      return c.friend(id);
    },
    async block(id) {
      await core.ownerContact("block", { dap_id: id });
    },
    /**
     * A page of 3b-3 kept the requests its agent met in a record of its own: moved into the state once
     * (§11.12, 1.12), not gated again, and deleted there.
     */
    async moveOldRequests() {
      const ids = Object.keys(local.requests || {});
      if (!ids.length) return 0;
      let moved = 0;
      for (const id of ids) {
        const r = local.requests[id];
        if (isObject(r) && isHex(r.public_key, 64) && (await core.ownerContact("request", { dap_id: id, display_name: cleanName(r.display_name, 64, id), public_key: r.public_key }))) moved++;
      }
      local.requests = {};
      await save();
      return moved;
    },
    async markAsked(id, displayName = null) {
      if (c.friend(id) || c.isBlocked(id)) return;
      const asked = c.asked();
      if (!asked.has(id)) {
        if (asked.size >= limits.MAX_ASKED) throw new Error("för många obesvarade vänförfrågningar");
        await core.ownerContact("ask", { dap_id: id, display_name: cleanName(displayName || "", 64, id) });
      }
    },
    async setKey() {
      return false; // a friend in the state always has the key it was added with
    },
    async remember(id, publicKey, { fromCard = false } = {}) {
      // A key taken from a card (§11.12, 1.3) never takes the place of one a session proved; a proved one always takes the place of one from a card.
      const had = c.other(id);
      if (fromCard && had) return;
      try {
        await core.ownerContact("remember", { dap_id: id, public_key: publicKey });
      } catch (e) {
        /* not one asked any more */
      }
      if (!isObject(local.card_keys)) local.card_keys = {};
      if (fromCard) local.card_keys[id] = publicKey;
      else delete local.card_keys[id];
      await save();
    },
    /** A session proved `publicKey` for a friend (§11.12, 1.3): a friend made with a key taken from a card gets the proved one, the first time the two differ. */
    async provedKey(id, publicKey) {
      const f = c.friend(id);
      const fromCard = isObject(local.card_keys) ? local.card_keys[id] : null;
      if (!f || !fromCard || f.public_key !== fromCard) return;
      delete local.card_keys[id];
      await save();
      if (publicKey !== fromCard) await o.addFriend({ dap_id: id, public_key: publicKey, display_name: f.display_name || id });
    },
    other(id) {
      const a = st().asked[id];
      return isObject(a) && isHex(a.public_key, 64) ? { public_key: a.public_key } : null;
    },

    /* ---- a friend carried on under a new address (docs/CLOUD.md §11.8; dap_share.Contacts) ----
     * One record for each old address, in the page's own sealed record: { new, key, old_key, sha256,
     * succession, new_card, card_serial, display_name, at, answer: null | "yes" | "no", heard, over }. */
    successions: () => Object.keys(local.successions).sort().map((id) => Object.assign({ dap_id: id }, local.successions[id])),
    succession: (id) => (own(local.successions, id) ? Object.assign({ dap_id: id }, local.successions[id]) : null),
    /** Asked of the owner when `old` is a friend, not blocked, the new address neither a friend nor blocked, and this statement not answered before. */
    async offerSuccession(old, rec) {
      const f = c.friend(old);
      if (!f || c.isBlocked(old) || c.isBlocked(rec.new) || c.friend(rec.new)) return false;
      const had = own(local.successions, old) ? local.successions[old] : null;
      if (had && had.sha256 === rec.sha256 && (had.answer !== null || !had.over)) {
        if (had.answer === null && rec.new_card && had.new_card !== rec.new_card) {
          had.new_card = rec.new_card;
          await save();
        }
        return false;
      }
      local.successions[old] = { new: rec.new, key: rec.key, old_key: rec.old_key, sha256: rec.sha256, succession: rec.succession, new_card: rec.new_card, card_serial: rec.card_serial, display_name: f.display_name || old, at: new Date(now()).toISOString(), answer: null, heard: false, over: false };
      const ids = Object.keys(local.successions);
      if (ids.length > limits.MAX_FRIEND_REQUESTS) {
        ids.sort((a, b) => cmp(local.successions[a].at, local.successions[b].at));
        for (const x of ids.slice(0, ids.length - limits.MAX_FRIEND_REQUESTS)) delete local.successions[x];
      }
      await save();
      return true;
    },
    async answerSuccession(old, answer) {
      const r = own(local.successions, old) ? local.successions[old] : null;
      if (!r || r.answer !== null || r.over) return false;
      r.answer = answer;
      r.answered_at = new Date(now()).toISOString();
      await save();
      return true;
    },
    /** A card of the old key newer than the one checked: a question not answered goes ("over"); after a yes the screen says it is heard from again ("heard"). */
    async oldHeard(old, serial) {
      const r = own(local.successions, old) ? local.successions[old] : null;
      if (!r || !whole(serial) || serial <= (r.card_serial || 0) || r.over || r.heard) return null;
      r.card_serial = serial;
      if (r.answer === "yes") r.heard = true;
      else r.over = true;
      await save();
      return r.answer === "yes" ? "heard" : "over";
    },
    /** *Lägg till igen* (`again` true) or *Nej*: the line goes; with `again`, the old dap_id is no longer declined (the request that follows is an ordinary one). */
    async addAgain(old, again = true) {
      const r = own(local.successions, old) ? local.successions[old] : null;
      if (!r || !r.heard) return null;
      r.heard = false;
      if (again) r.again = new Date(now()).toISOString();
      await save();
      if (again) await core.ownerContact("undecline", { dap_id: old });
      return Object.assign({ dap_id: old }, r);
    },
  };
  return c;
}

/**
 * The page as the owner's agent toward friends. `owner` is openOwner's answer (owner-core.js);
 * `door` the relay's door for web pages; `relay` { host, port } of the relay as agents dial it
 * (what the code shown in person names, and the relay a friend's card must name for its deputy to
 * be asked, §6.1): the deputy's relay from the page's own card when not given. For tests:
 * `WebSocketImpl`, `openLink`, `listenRelay`, `now`, `limits` (lowered only).
 */
export async function createOwnerAgent({ owner: o, door, relay = null, dial = null, codeShares = () => [], codeSeen = null, windowHold = null, ownerHello = null, WebSocketImpl, openLink = openLinkDefault, listenRelay = listenRelayDefault, now = () => Date.now(), limits: lower = null, onEvent = () => {}, locks = typeof window !== "undefined" && typeof navigator !== "undefined" && navigator && navigator.locks ? navigator.locks : null } = {}) {
  if (!o || !o.core || !o.identity) throw new Error("the owner's page (openOwner)");
  const L = friendLimits(lower);
  const core = o.core;
  const storage = o.storage;
  if (!storage) throw new Error("the owner's page's storage");
  const me = o.owner;
  const contacts = await ownerContacts(o, { now, limits: Object.assign({}, AGENT_LIMITS, lower || {}) });
  const tell = (e) => {
    try {
      onEvent(e);
    } catch (x) {
      /* the screen's fault */
    }
  };
  let listedWish = (await storage.get("listed")) === true;
  const ownRelay = () => {
    if (relay && typeof relay.host === "string" && Number.isSafeInteger(relay.port)) return relay;
    // With no relay given: the one the page's own card's deputy names (§11.3); a page with no deputy yet
    // names `dial` (owner.js: the stamped relay, as agents dial it), so that it can be met to be invited.
    const c = core.card();
    if (c && c.body && c.body.deputy && c.body.deputy.relay) return c.body.deputy.relay;
    return dial && typeof dial.host === "string" && Number.isSafeInteger(dial.port) ? dial : null;
  };
  const myCard = () => {
    const c = core.card();
    return c ? c.bytes : null;
  };
  const keyFor = (id) => {
    const f = contacts.friend(id);
    if (f && isHex(f.public_key, 64)) return f.public_key;
    const x = contacts.other(id);
    if (x) return x.public_key;
    const r = contacts.requests().find((q) => q.dap_id === id && isHex(q.public_key, 64));
    return r ? r.public_key : null;
  };

  /* ---- serving/ (§11.3): the newest grant's items, fetched whole from the own deputy, checked and unsealed ---- */

  // serving/<blob> is a vault file's plaintext, there only while the window is open; serving/<blob>.sealed
  // is its sealed bytes as the vault holds them, kept between windows while a grant still names it, so
  // that opening the window again costs no download (and a cut download goes on from what it holds).
  const ready = new Set(); // blobs whose plaintext is whole in serving/
  let planned = new Map(); // blob -> item: what the open window puts in serving/ (within PAGE_SERVE_MAX)
  const tries = new Map(); // blob -> failed tries in this window
  let windowOpen = false;
  let filling = null;
  /** The shares with a code that are valid now (owner.js keeps them): each with its items as `shareItem` gives them. */
  function codesNow() {
    const t = now();
    let list;
    try {
      list = codeShares() || [];
    } catch (e) {
      list = [];
    }
    return list.filter((p) => isObject(p) && typeof p.id === "string" && Array.isArray(p.items) && Date.parse(p.valid_from) <= t && t <= Date.parse(p.valid_until));
  }
  /** Every friend's newest grant's items that may be served now, and every share's with a code, one per blob. */
  function servable() {
    const t = now();
    const byBlob = new Map();
    for (const p of codesNow()) for (const it of p.items) if (isObject(it) && S.isHex32(it.blob) && whole(it.size_bytes) && whole(it.blob_bytes) && !byBlob.has(it.blob)) byBlob.set(it.blob, it);
    for (const f of contacts.friends()) {
      const g = core.grantOf(f.dap_id);
      if (!g) continue;
      for (const it of g.items) {
        if (!isObject(it) || !S.isHex32(it.blob) || !whole(it.size_bytes) || !whole(it.blob_bytes)) continue;
        if (typeof it.until === "string" && S.parseTime(it.until) <= t) continue;
        if (!byBlob.has(it.blob)) byBlob.set(it.blob, it);
      }
    }
    return byBlob;
  }
  /** What fits in serving/: the smallest first, at most PAGE_SERVE_MAX in all. */
  function plan() {
    const all = [...servable().values()].sort((a, b) => a.blob_bytes - b.blob_bytes || cmp(a.blob, b.blob));
    const want = new Map();
    let total = 0;
    for (const it of all) {
      if (total + it.size_bytes > L.PAGE_SERVE_MAX) break;
      total += it.size_bytes;
      want.set(it.blob, it);
    }
    return want;
  }
  /** `serving/` filled while the window is open: the smallest first, at most PAGE_SERVE_MAX in all; whatever no grant names now goes. */
  let fillAgain = false;
  let retryTimer = null;
  function fillServing() {
    // Asked again while a fill runs (the window opened again, a grant or a share changed): that run
    // reads the grants once more when it ends, so that nothing asked for is left out.
    if (filling) {
      fillAgain = true;
      return filling;
    }
    filling = (async () => {
      try {
        do {
          fillAgain = false;
          await fillOnce();
        } while (fillAgain && windowOpen);
      } finally {
        filling = null;
      }
    })();
    return filling;
  }
  async function fillOnce() {
    const want = plan();
    if (windowOpen) planned = want;
    for (const name of await storage.list("serving/")) {
      const blob = name.slice(8).split(".")[0];
      if (!want.has(blob)) {
        ready.delete(blob);
        await storage.file(name).remove();
      }
    }
    let failed = false;
    for (const it of want.values()) {
      if (!windowOpen) return;
      if (ready.has(it.blob)) continue;
      if ((tries.get(it.blob) || 0) >= L.SERVE_TRIES) continue;
      if (!(await serveBlob(it))) failed = true;
    }
    // A file that could not be put in place (a line cut, the deputy busy) is tried again while the window is open.
    if (failed && windowOpen && !retryTimer) {
      retryTimer = unref(
        setTimeout(() => {
          retryTimer = null;
          if (windowOpen) void fillServing();
        }, L.SERVE_RETRY_MS),
      );
    }
  }
  // One blob at a time on the own deputy's file session; a friend's fetch of a file not yet in place goes next.
  // A window shut and opened again is a new generation: what an older one was writing is never served.
  const busyBlobs = new Map(); // blob -> { gen, p }: its serveOne
  let generation = 0;
  let serveChain = Promise.resolve();
  function serveBlob(it) {
    if (ready.has(it.blob)) return Promise.resolve(true);
    const had = busyBlobs.get(it.blob);
    if (had && had.gen === generation) return had.p;
    const gen = generation;
    const p = serveChain.then(() => (windowOpen && gen === generation && !ready.has(it.blob) ? serveOne(it, gen) : ready.has(it.blob)));
    serveChain = p.catch(() => null);
    const entry = { gen, p };
    busyBlobs.set(it.blob, entry);
    p.catch(() => null).finally(() => {
      if (busyBlobs.get(it.blob) === entry) busyBlobs.delete(it.blob);
    });
    return p;
  }
  async function serveOne(it, gen) {
    const sealed = storage.file("serving/" + it.blob + ".sealed");
    const plain = storage.file("serving/" + it.blob);
    try {
      const got = await core.fetchBlob(it.blob, it.blob_bytes, sealed);
      if (got !== it.blob_bytes) throw new S.Refused("length");
      await plain.write(new Uint8Array(0));
      const size = await sealed.size();
      const chunks = async function* () {
        for (let at = 0; at < size; at += 16 * S.PIECE) yield await sealed.read(at, Math.min(16 * S.PIECE, size - at));
      };
      // Nothing of a stream is acted on before its last chunk (§3.1): the plaintext is written as it
      // comes, but served only once the whole stream has checked.
      await S.unsealStream(chunks(), fromHex(it.key), it.size_bytes, it.sha256, it.blob_bytes, it.blob, (b) => plain.append(b));
      if (!windowOpen || gen !== generation) throw new Error("closed");
      ready.add(it.blob);
      tries.delete(it.blob);
      tell({ event: "serving", blob: it.blob });
      return true;
    } catch (e) {
      await plain.remove();
      // Sealed bytes that did not check are not kept; a cut download is, and goes on next time from what it holds.
      if (e instanceof S.Refused) await sealed.remove();
      tries.set(it.blob, (tries.get(it.blob) || 0) + 1);
      tell({ event: "serving", blob: it.blob, failed: String((e && e.message) || e) });
      return false;
    }
  }
  /** The window shut: the plaintext goes at once; the sealed copies stay while a grant names them. */
  async function emptyServing() {
    generation++;
    ready.clear();
    tries.clear();
    planned = new Map();
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    for (const name of await storage.list("serving/")) if (!name.endsWith(".sealed")) await storage.file(name).remove();
  }
  /**
   * The owner's turn with the window shut (owner.js): a sealed copy in serving/ that no grant and no
   * share with a code names any more (a friend removed, a share stopped, a file deleted) goes now, not
   * only when the window next opens. An open window's fill does the same itself.
   */
  async function pruneServing() {
    if (windowOpen || filling || stopped) return;
    if (!(await takeLock())) return;
    const want = plan();
    for (const name of await storage.list("serving/")) {
      const blob = name.slice(8).split(".")[0];
      if (!want.has(blob) && !windowOpen) await storage.file(name).remove();
    }
  }
  /** A granted file to `peerId` may still leave the page: not blocked, still a friend whose newest grant names it, or a share with a code still valid (only narrows, §10.11). */
  function stillOffered(peerId, item) {
    if (contacts.isBlocked(peerId)) return false;
    if (typeof item.code_share === "string") {
      const p = codesNow().find((x) => x.id === item.code_share);
      return !!p && p.items.some((x) => isObject(x) && x.blob === item.blob);
    }
    if (!contacts.friend(peerId)) return false;
    const g = core.grantOf(peerId);
    if (!g) return false;
    const t = now();
    return g.items.some((x) => isObject(x) && x.id === item.id && x.blob === item.blob && !(typeof x.until === "string" && S.parseTime(x.until) <= t));
  }
  /** Whether a blob may be offered now: whole in serving/, or planned for it in this window (served once it is in place, §11.3). */
  const offerable = (blob) => ready.has(blob) || (windowOpen && planned.has(blob));

  /** A friend's session is offered the items of that friend's newest grant that are (or are being put) in serving/ (§11.3); as the initiator, only what is not the live folder. */
  function offer({ session, shares: allowed, live }) {
    const t = now();
    const items = [];
    // A share with a code (agent-core judged who may see it: the code, the time, max_recipients).
    const ids = new Set(Array.isArray(allowed) ? allowed : []);
    for (const p of codesNow()) {
      if (!ids.has(p.id)) continue;
      for (const it of p.items) if (isObject(it) && offerable(it.blob)) items.push(Object.assign({}, it, { id: p.id + "-" + it.id, code_share: p.id, live: false, picked: false }));
    }
    if (session.lane !== "friend") return { items, live: [], picked: [] };
    const g = core.grantOf(session.peer.dap_id);
    if (!g) return { items, live: [], picked: [] };
    for (const it of g.items) {
      if (!isObject(it) || !offerable(it.blob)) continue;
      if (typeof it.until === "string" && S.parseTime(it.until) <= t) continue;
      if (it.live === true && !live) continue;
      items.push(it);
    }
    return { items, live: items.filter((i) => i.live === true).map((i) => i.id), picked: items.filter((i) => i.picked === true).map((i) => i.id) };
  }
  /** A capability's bytes, from serving/ only: SHARE_CONTENT, the file, then the other end's goodbye (dap_share._serve_transfer). */
  async function serve({ link, item }) {
    const file = storage.file("serving/" + item.blob);
    if (!stillOffered(link.peer.dap_id, item)) {
      link.send(JSON.stringify({ status: "REJECTED", reason: "capability unknown, used, expired or not yours" }));
      return;
    }
    // Offered while it was being put in place: the page waits for it a while (it goes next).
    if (!ready.has(item.blob) && windowOpen && planned.has(item.blob)) {
      const waited = new Promise((r) => unref(setTimeout(() => r(false), L.SERVE_WAIT_MS)));
      await Promise.race([serveBlob(planned.get(item.blob)), waited]);
      if (!stillOffered(link.peer.dap_id, item)) {
        link.send(JSON.stringify({ status: "REJECTED", reason: "capability unknown, used, expired or not yours" }));
        return;
      }
    }
    const size = ready.has(item.blob) ? await file.size() : -1;
    if (size !== item.size_bytes) {
      link.send(JSON.stringify({ status: "REJECTED", reason: "capability unknown, used, expired or not yours" }));
      return;
    }
    link.send(JSON.stringify({ status: "SHARE_CONTENT", item_id: item.id, size_bytes: item.size_bytes, sha256: item.sha256 }));
    // The window shut while the file is on its way: nothing more of it leaves (serving/ is emptied, §11.3).
    const still = () => {
      if (!ready.has(item.blob)) throw new Error("the meeting window closed");
    };
    const view = {
      size,
      slice: (a, b) => ({
        arrayBuffer: () => {
          still();
          return file.read(a, Math.min(b, size) - a).then((x) => x.slice().buffer);
        },
      }),
      arrayBuffer: () => file.read(0, size).then((x) => x.slice().buffer),
    };
    await link.sendBytes(view, {});
    // The other end hangs up once it has the whole file: what has left the page is not yet there.
    await link.read(L.SERVE_DONE_MS).catch(() => null);
    tell({ event: "sent", to: link.peer.dap_id, item_id: item.id });
    const k = link.peer.dap_id + " " + item.id;
    sent.add(k);
    for (const w of [...sentWaiters]) w();
  }
  const sent = new Set(); // "<dap_id> <item id>" served whole in this page's life (for a delivery's hold)
  const sentWaiters = new Set();
  /** Until `to` has fetched every one of `ids` from this page, or `ms` has passed. */
  function sentAll(to, ids, ms) {
    return new Promise((resolve) => {
      const done = () => ids.every((id) => sent.has(to + " " + id));
      if (done()) return resolve(true);
      const w = () => {
        if (!done()) return;
        clearTimeout(timer);
        sentWaiters.delete(w);
        resolve(true);
      };
      const timer = unref(
        setTimeout(() => {
          sentWaiters.delete(w);
          resolve(false);
        }, ms),
      );
      sentWaiters.add(w);
    });
  }

  /* ---- what friends offer, into the page's airlock (§11.3, §11.5) ---- */

  /** Senders whose offer, meant to come by itself, the airlock had no room for (§11.12, 3.4): dap_id → { at, bytes, items, display_name }. */
  const roomShort = new Map();
  async function accepts({ peer, item, pending = null }) {
    if (await core.alreadyHave(peer.dap_id, item.sha256)) return false;
    const can = await core.canReceive(peer.dap_id, item.size_bytes, pending);
    // Kept until something waiting is let in or discarded (owner.js shows it only while what waits has not shrunk since).
    if (!can.ok && can.why !== "för stor för att granskas på telefonen") {
      // Said once on *Väntar* for that sender, while what waits is as it was then; the sender is told nothing.
      const h = typeof core.held === "function" ? core.held() : { bytes: 0, items: 0 };
      const f = contacts.friend(peer.dap_id);
      roomShort.set(peer.dap_id, { at: now(), bytes: h.bytes, items: h.items, display_name: (f && f.display_name) || "" });
    }
    return can.ok;
  }
  async function onReceived({ peer, item, bytes, session, standing = null, via = "agent", pressed = false }) {
    const f = contacts.friend(peer.dap_id);
    const name = (f && f.display_name) || (session && session.peer && session.peer.display_name) || peer.dap_id;
    // The standing yes only for what the friend's own key vouched for (§4.2): the key their session proved, which is the one held.
    const own_ = standing === null ? !!(f && f.public_key && f.public_key === peer.public_key) : standing;
    const r = await core.takeFetched({ from: peer.dap_id, display_name: name, item, bytes, standing: own_, via, pushed: pressed !== true });
    if (r && r.skipped) return { skipped: true, why: r.why };
    return { delivery_id: r.id, colour: r.colour, let_in: r.let_in === true };
  }

  /* ---- a friend's deputy (§6.2, §6.3; dap_cloud.FriendSide) ---- */

  /** DEPUTY_HELLO with the page's own card, and the deputy's answer checked: its card taken by §4.1, the session proved by the key that card names as `deputy`, on the page's own relay. */
  async function openAt(link, ownerId) {
    let line;
    try {
      line = await friendLine({ link, card: myCard(), limits: DEVICE_LIMITS });
    } catch (e) {
      throw new Unreached("no DEPUTY_OK");
    }
    const ok = line.hello;
    let key = keyFor(ownerId);
    if (typeof ok.card === "string" && !key && ok.requests === true && contacts.asked().has(ownerId) && !contacts.isBlocked(ownerId)) {
      // Part 3b-4 (§11.12, 1.3): a page that never met the owner takes the owner key from the card the
      // deputy handed it, only because its fingerprint is the dap_id it knocked for, marked as taken
      // from a card; a key a session proves later takes its place.
      let pk = null;
      try {
        pk = toHex(fromBase64(ok.card).subarray(0, 32));
      } catch (e) {
        pk = null;
      }
      if (!pk || pk.length !== 64 || fingerprint(pk) !== ownerId) {
        line.close();
        throw new Unreached("a card of another key");
      }
      await contacts.remember(ownerId, pk, { fromCard: true });
      key = keyFor(ownerId);
    }
    if (typeof ok.card !== "string" || !key) {
      line.close();
      throw new Unreached("a stranger's answer");
    }
    if (own(ok, "succession")) {
      // The old deputy of an owner carried on under a new address (§11.8): it takes and hands nothing
      // more. What it says is checked against what the page holds, and the owner asked; this knock,
      // which reached the deputy, is the knock for a newer card.
      line.close();
      await handedOn(ownerId, ok.succession, ok.new_card, ok.card, { askedAt: now() });
      throw new Unreached("carried on under a new address");
    }
    try {
      // Through takeCardOf: a newer card of an old address ends a succession asked about (§11.8).
      await takeCardOf(ownerId, key, fromBase64(ok.card));
    } catch (e) {
      /* the newest held counts */
    }
    const body = await core.friendCard(ownerId, key);
    const dep = body ? body.deputy : null;
    if (!dep || dep.public_key !== link.peer.public_key) throw new Unreached("not the deputy the newest card names");
    if (!sameRelay(dep.relay, ownRelay())) throw new Unreached("a deputy on another relay"); // a good card whose deputy is not asked (§6.1)
    await restoreSeen(link.peer.dap_id, ok);
    return { line, card: body, ok };
  }

  /* ---- a friend carried on under a new address (§11.8; dap_cloud.FriendSide.handed_on) ---- */

  /**
   * A succession handed to the page (by the old deputy's DEPUTY_OK, or by the new page in a
   * meeting), checked against what the page holds of the old owner, and the owner asked on this
   * page only when it holds: `old` a friend whose key the page holds, the statement signed by it,
   * the newest card held of `old` naming its successor at a serial no lower than card_serial and run
   * out SUCCESSOR_WAIT ago, and `askedAt`, a knock for the old address that found no newer card,
   * within SUCCESSOR_ASKED. `proved`, in a meeting, is the key the session proved: the successor's.
   * Gives the word that stopped it, "waits" when the owner is now asked, or "known".
   */
  async function handedOn(oldId, successionB64, newCardB64 = null, oldCardB64 = null, { askedAt = null, proved = null } = {}) {
    const f = contacts.friend(oldId);
    const key = f ? f.public_key : null;
    if (!f || !isHex(key, 64) || contacts.isBlocked(oldId) || typeof successionB64 !== "string") return "friend";
    let raw;
    let body;
    try {
      raw = fromBase64(successionB64);
      body = await S.takeSuccession(raw, key);
    } catch (e) {
      return e instanceof S.Refused ? e.message : "shape";
    }
    const successor = body.successor;
    if (proved !== null && proved !== successor) return "signer";
    let given = null;
    try {
      given = typeof oldCardB64 === "string" ? fromBase64(oldCardB64) : null;
    } catch (e) {
      given = null;
    }
    const held = await core.heldFriendCard(oldId, key, given);
    if (!held) return "serial";
    try {
      S.successionHolds(body, held, now(), askedAt, L.SUCCESSOR_WAIT, L.SUCCESSOR_ASKED);
    } catch (e) {
      if (e instanceof S.Refused) return e.message;
      throw e;
    }
    const newId = fingerprint(successor);
    if (newId === me.dap_id) return "names";
    let cardB64 = null;
    if (typeof newCardB64 === "string") {
      try {
        await S.acceptCard(fromBase64(newCardB64), successor, now());
        cardB64 = newCardB64;
      } catch (e) {
        cardB64 = null;
      }
    }
    const rec = { new: newId, key: successor, old_key: key, sha256: toHex(sha256(raw)), succession: successionB64, new_card: cardB64, card_serial: held.serial };
    if (!(await contacts.offerSuccession(oldId, rec))) return "known";
    tell({ event: "succession", status: "asked", dap_id: oldId, new: newId });
    return "waits";
  }

  /** SHARE_SUCCESSION in a meeting (§11.8): the successor's own, and only a reason to knock for the old address now; its old deputy's word asks the owner, never the meeting's alone. Gives whether the owner is asked now. */
  async function onSuccession(peer, payload) {
    if (!isObject(payload) || typeof payload.old !== "string" || typeof payload.succession !== "string") return false;
    const oldId = payload.old;
    const f = contacts.friend(oldId);
    if (!f || !isHex(f.public_key, 64)) return false;
    let raw;
    try {
      raw = fromBase64(payload.succession);
      if ((await S.takeSuccession(raw, f.public_key)).successor !== peer.public_key) return false; // a succession in a meeting is the successor's own
    } catch (e) {
      return false;
    }
    // Only the old deputy's own word, checked in openAt, asks the owner (knockOld); the meeting's is not taken.
    await knockOld(oldId);
    const r = contacts.succession(oldId);
    return !!(r && r.answer === null && !r.over && r.sha256 === toHex(sha256(raw)));
  }

  /**
   * The knock for the old address, with and without `deputy` (§11.8). Its own agent answering means
   * the computer is not gone; its deputy's DEPUTY_OK is checked in openAt, and the owner asked there
   * when it carries this succession. Nobody there is no answer (dap_cloud.FriendSide.knock_old): a
   * real take-over always leaves a live old deputy that says so, so "nobody there" would only ever
   * serve a thief's key or a removed phone against a computer that is merely offline. Always null.
   */
  async function knockOld(oldId) {
    let link;
    try {
      link = await openLink({ relay: door, dap_id: oldId, identity: o.identity, timeoutMs: 20000, WebSocketImpl, deputy: deputies(), orDeputy: deputies() });
    } catch (e) {
      return null; // nobody there is no answer (above)
    }
    try {
      if (!link.viaDeputy) return null;
      try {
        await openAt(link, oldId);
      } catch (e) {
        /* checked there */
      }
      return null;
    } finally {
      link.close();
    }
  }

  /** A card from an old address whose succession the owner accepted: taken only to say it is heard from again (§11.8), never as a friend's. */
  function oldAddress(peer) {
    const r = contacts.succession(peer.dap_id);
    return !!(r && r.answer === "yes" && r.old_key === peer.public_key);
  }
  async function heardOld(peer, bytes) {
    if (!oldAddress(peer)) return false;
    const r = contacts.succession(peer.dap_id);
    let body;
    try {
      body = await S.acceptCard(bytes, r.old_key, now());
    } catch (e) {
      return false;
    }
    const what = await contacts.oldHeard(peer.dap_id, body.serial);
    if (what) tell({ event: "succession", status: what, dap_id: peer.dap_id });
    return what === "heard";
  }
  /** A friend's card taken by §4.1: one of the old key newer than the one a succession was checked against ends it here (§11.8). */
  async function takeCardOf(id, key, bytes) {
    const took = await core.takeFriendCard(id, key, bytes);
    if (took === true) {
      const r = contacts.succession(id);
      if (r && r.old_key === key) {
        try {
          const what = await contacts.oldHeard(id, S.readBody(bytes.subarray(96)).serial);
          if (what) tell({ event: "succession", status: what, dap_id: id });
        } catch (e) {
          /* read once already by §4.1 */
        }
      }
    }
    return took;
  }
  /** While the page is open, at most once a SUCCESSION_LOOK, a knock for each friend whose newest card held ran out SUCCESSOR_WAIT ago naming a successor. */
  const looked = new Map();
  async function lookForSuccessions() {
    const t = now();
    for (const f of contacts.friends()) {
      if (stopped || !isHex(f.public_key, 64)) continue;
      if (t - (looked.get(f.dap_id) || 0) < L.SUCCESSION_LOOK) continue;
      const held = await core.heldFriendCard(f.dap_id, f.public_key);
      if (!held || !isHex(held.successor, 64) || t < S.parseTime(held.expires_at) + L.SUCCESSOR_WAIT) continue;
      looked.set(f.dap_id, t);
      await knockOld(f.dap_id);
    }
  }
  /** *Godta* (`yes` true) or *Nej* to a friend's new address (§11.8, `friends/succeed`): on the owner's page only. */
  async function succeed(oldId, yes = true) {
    const r = contacts.succession(oldId);
    if (!r || r.answer !== null || r.over || !contacts.friend(oldId)) return null;
    // A blocked new (or old) address is never made a friend and never asked about (dap_share.Contacts.succeed).
    if (contacts.isBlocked(r.new) || contacts.isBlocked(oldId)) return null;
    if (!yes) {
      await contacts.answerSuccession(oldId, "no");
      tell({ event: "succession", status: "no", dap_id: oldId });
      return { dap_id: oldId };
    }
    let card = null;
    try {
      card = typeof r.new_card === "string" ? fromBase64(r.new_card) : null;
    } catch (e) {
      card = null;
    }
    await core.succeedFriend({ old: oldId, dap_id: r.new, public_key: r.key, display_name: r.display_name, card });
    await contacts.answerSuccession(oldId, "yes");
    tell({ event: "friend_succeeded", dap_id: r.new, from: oldId, display_name: r.display_name });
    return { dap_id: r.new };
  }

  async function checkGrant(ownerId, key, card, statement, marks = true) {
    const t = now();
    const allowed = [key].concat((Array.isArray(card.devices) ? card.devices : []).map((d) => d.public_key));
    const [signerBytes, body] = await S.verifyStatement(statement, "grant", S.STATEMENT_MAX, allowed);
    const signer = toHex(signerBytes);
    if (body.v !== 1 || body.owner !== ownerId || body.friend !== me.dap_id) throw new Error("names");
    const issued = S.parseTime(body.issued_at);
    const expires = S.parseTime(body.expires_at);
    if (issued - t > L.AHEAD || expires <= issued || expires - issued > L.GRANT_DAYS || t > expires) throw new Error("time");
    if (!grantSerialTaken({}, allowed, body.serial, true, t, L.SERIAL_AHEAD_MAX)) throw new Error("serial");
    if (signer === key && issued < S.parseTime(card.issued_at) - L.GRANT_BEHIND_CARD) throw new Error("time"); // last week's grant after the daily card has come
    if (marks) {
      const had = core.friendGrant(ownerId);
      const same = !!had.grant && had.grant.length === statement.length && had.grant.every((b, i) => b === statement[i]);
      if (!grantSerialTaken(had.marks, allowed, body.serial, same, t, L.SERIAL_AHEAD_MAX)) throw new Error("serial");
    }
    return { body, signer, allowed };
  }
  async function grantItemsOf(line, body) {
    let raw = body.items;
    const ref = body.list;
    if (isObject(ref) && line) {
      if (!(S.isHex32(ref.blob) && S.isHex32(ref.key) && S.isHex32(ref.sha256) && whole(ref.blob_bytes) && whole(ref.size_bytes) && ref.size_bytes <= L.LIST_MAX)) throw new Error("shape");
      const parts = [];
      await line.fileGet({ kind: "blob", blob: ref.blob }, (c) => void parts.push(c), { from: 0, max: ref.blob_bytes });
      const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let at = 0;
      for (const p of parts) {
        all.set(p, at);
        at += p.length;
      }
      const lst = S.readBody(await S.unsealStream(all, fromHex(ref.key), ref.size_bytes, ref.sha256, ref.blob_bytes, ref.blob));
      raw = lst.v === 1 ? lst.items : null;
    }
    if (!Array.isArray(raw)) throw new Error("shape");
    const out = [];
    const ids = new Set();
    for (const obj of raw) {
      const item = readItem(obj);
      if (!item || ids.has(item.id)) continue;
      ids.add(item.id);
      out.push(item);
    }
    return out.slice(0, L.GRANT_ITEMS_MAX);
  }
  /** The grant fetched from the deputy and taken, or the one the page holds while it is still good (a deputy that hands back an older one gains nothing). */
  async function takeGrant(line, ownerId, key, card, size) {
    let got = null;
    if (whole(size) && size > 0 && size <= L.GRANT_BOX_MAX) {
      try {
        const parts = [];
        await line.fileGet({ kind: "grant" }, (c) => void parts.push(c), { max: L.GRANT_BOX_MAX });
        const box = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
        let at = 0;
        for (const p of parts) {
          box.set(p, at);
          at += p.length;
        }
        const statement = await core.openBox("grant", ownerId, me.dap_id, box, L.GRANT_BOX_MAX);
        const g = await checkGrant(ownerId, key, card, statement);
        const items = await grantItemsOf(line, g.body);
        await core.setFriendGrant(ownerId, g.signer, g.body.serial, statement, g.allowed);
        got = { body: g.body, items, signer: g.signer };
      } catch (e) {
        got = null;
      }
    }
    if (!got) {
      const held = core.friendGrant(ownerId).grant;
      if (held) {
        try {
          const g = await checkGrant(ownerId, key, card, held, false);
          got = { body: g.body, items: await grantItemsOf(line, g.body), signer: g.signer };
        } catch (e) {
          got = null;
        }
      }
    }
    if (!got) return null;
    const t = now();
    got.items = got.items.filter((i) => !own(i, "until") || S.parseTime(i.until) > t);
    return got;
  }

  const requested = new Map(); // owner -> when a friend request may be left at their deputy again (§11.12, 1.3)
  /** A friend request at the deputy of an owner who asked this one (their yes, §7), or, part 3b-4, of one this page asked (§11.12, 1.3). */
  async function leaveRequest(line, ownerId, card) {
    const t = now();
    if (requested.has(ownerId) && t < requested.get(ownerId)) return;
    const body = { v: 1, from: me.dap_id, to: ownerId, id: randomHex(16), display_name: cleanName(myName(), 64, "") || me.dap_id, issued_at: S.formatTime(t), expires_at: S.formatTime(t + L.REQUEST_DAYS) };
    const statement = await S.signStatement(o.identity, "request", S.writeBody(body));
    if (statement.length > L.REQUEST_MAX) return;
    try {
      const box = S.boxSeal(fromHex(card.sealing_key), S.context("request", me.dap_id, ownerId), statement);
      await line.post("request", { request: toBase64(box) });
      requested.set(ownerId, t + L.REQUEST_AGAIN);
      tell({ event: "friend_request", to: ownerId, via: "deputy" });
    } catch (e) {
      if (!(e instanceof DeputyNo)) throw e;
      // No room, or the hour's gate: it stays "pending", and is left again an hour later at the earliest.
      if (e.status === 429 || e.status === 507) requested.set(ownerId, t + L.REQUEST_RETRY);
    }
  }

  /** What a meeting does when the knock reached the other owner's deputy (dap_cloud.FriendSide.at_deputy): *Se mapp*, the owner's yes for somebody asked, a request left. */
  async function atDeputy({ link, dap_id: ownerId, asking, announce }) {
    let friend = contacts.friend(ownerId);
    const name = (friend && friend.display_name) || contacts.askedName(ownerId) || ownerId;
    const result = { session_id: null, peer: { dap_id: ownerId, public_key: keyFor(ownerId), display_name: name }, lane: friend ? "friend" : "stranger", proximity: false, via: "deputy", offered: [], accepted: [], received: [], friend_request: asking ? "pending" : null, shelf: [] };
    let opened;
    try {
      opened = await openAt(link, ownerId);
    } catch (e) {
      if (!(e instanceof Unreached)) throw e;
      if (friend) throw linkError(RELAY_REASONS["peer not registered"], "relay: peer not registered");
      return result;
    }
    const { line, card, ok } = opened;
    try {
      const key = card.owner.public_key;
      if (ok.requests === true) {
        // A stranger's session (§11.12, 1.3): it takes one ask, `post request`, and ends.
        if (asking) await leaveRequest(line, ownerId, card);
        return result;
      }
      const took = await takeGrant(line, ownerId, key, card, ok.grant_bytes);
      if (took && asking) {
        // The owner's own grant is their yes (§6.3, 8).
        await contacts.addFriend(ownerId, name, key);
        friend = contacts.friend(ownerId);
        tell({ event: "friend_added", dap_id: ownerId, display_name: name, via: "deputy" });
        Object.assign(result, { friend_request: "accepted", lane: "friend" });
      }
      if (friend) {
        const items = took ? took.items : [];
        agent.setShelf(ownerId, {
          session_id: null,
          peer: { dap_id: ownerId, public_key: key, display_name: name },
          display_name: name,
          items,
          live: items.filter((i) => i.live).map((i) => i.id),
          picked: items.filter((i) => i.picked).map((i) => i.id),
          via: "deputy",
          as_of: took ? took.body.issued_at : null,
          left_out: took && whole(took.body.left_out) ? took.body.left_out : 0,
          standing: !!took && took.signer === key,
          fetch: (ids) => fetchAtDeputy(ownerId, ids),
        });
        result.shelf = items.map((i) => ({ id: i.id, title: i.title, kind: i.kind, filename: i.filename, size_bytes: i.size_bytes }));
      }
      if (!took && (asking || (announce && friend))) await leaveRequest(line, ownerId, card);
      return result;
    } finally {
      line.close();
    }
  }

  /** *Hämta* from a friend's deputy (§6.3, 7): each blob fetched, checked and unsealed, and only then handed to the page's airlock as a file from the friend, never from the deputy. */
  async function fetchAtDeputy(ownerId, ids) {
    const shelf = agent.shelfRaw(ownerId);
    const link = await openLink({ relay: door, dap_id: ownerId, identity: o.identity, timeoutMs: 20000, WebSocketImpl, deputy: true, orDeputy: true });
    if (!link.viaDeputy) {
      // The friend's own agent is back: its folder as it is now.
      link.close();
      await agent.meet({ dap_id: ownerId, browse: true });
      return agent.fetchFrom(ownerId, ids);
    }
    let opened;
    try {
      opened = await openAt(link, ownerId);
    } catch (e) {
      link.close();
      if (e instanceof Unreached) throw linkError(RELAY_REASONS["peer not registered"], "relay: peer not registered");
      throw e;
    }
    const { line } = opened;
    try {
      const results = [];
      const want = ids === null || ids === undefined ? shelf.items.map((i) => i.id) : ids.map(String).slice(0, 100);
      for (const id of want) {
        const it = shelf.items.find((i) => i.id === id);
        if (!it) {
          results.push({ item_id: id, status: "failed", reason: "finns inte kvar hos vännen" });
          continue;
        }
        if (shelf.done[id]) {
          results.push(shelf.done[id]);
          continue;
        }
        const r = await fetchOneAtDeputy(line, shelf, it);
        if (r.status !== "failed") shelf.done[id] = r;
        results.push(r);
      }
      return { dap_id: ownerId, results, shelf: agent.shelf(ownerId) };
    } finally {
      line.close();
    }
  }
  async function fetchOneAtDeputy(line, shelf, it) {
    const failed = (reason) => ({ item_id: it.id, status: "failed", reason });
    if (typeof it.until === "string" && S.parseTime(it.until) <= now()) return failed("delningen har tagit slut");
    if (await core.alreadyHave(shelf.peer.dap_id, it.sha256)) return { item_id: it.id, status: "skipped", reason: "redan mottagen" };
    const can = await core.canReceive(shelf.peer.dap_id, it.size_bytes);
    if (!can.ok) return { item_id: it.id, status: "skipped", reason: can.why };
    const part = storage.file("fetching/" + it.blob + ".part");
    let bytes;
    try {
      let have = await part.size();
      if (have > it.blob_bytes) {
        await part.write(new Uint8Array(0));
        have = 0;
      }
      if (have < it.blob_bytes) {
        const size = await line.fileGet({ kind: "blob", blob: it.blob }, (c) => part.append(c), { from: have, max: it.blob_bytes });
        if (size !== it.blob_bytes) throw new S.Refused("length");
      }
      const size = await part.size();
      const chunks = async function* () {
        for (let at = 0; at < size; at += 16 * S.PIECE) yield await part.read(at, Math.min(16 * S.PIECE, size - at));
      };
      bytes = await S.unsealStream(chunks(), fromHex(it.key), it.size_bytes, it.sha256, it.blob_bytes, it.blob);
      await part.remove(); // whole or refused, it is not taken up again
    } catch (e) {
      if (e instanceof DeputyNo) return failed(e.word === "busy" ? "försök senare" : "finns inte kvar hos vännen");
      if (e instanceof S.Refused) {
        await part.remove();
        return failed("innehållet stämde inte: avvisat");
      }
      return failed("avbröts: " + String((e && e.code) || (e && e.message) || e));
    }
    const item = {};
    for (const k of ["id", "title", "kind", "filename", "size_bytes", "sha256", "summary"]) if (own(it, k)) item[k] = it[k];
    const r = await onReceived({ peer: shelf.peer, item, bytes, session: { id: it.blob, peer: shelf.peer }, standing: shelf.standing === true, via: "deputy", pressed: true });
    if (r && r.skipped) return { item_id: it.id, status: "skipped", reason: r.why };
    return Object.assign({ item_id: it.id, status: "received" }, r);
  }

  /* ---- leaving at a friend's deputy (§7; dap_cloud.FriendSide.leave_turn) ---- */

  const keys = await pageKeys(storage);
  let left = {};
  {
    const v = await storage.get("agent_left");
    const got = v ? await keptKeys.keepOpen(keys.keep, v) : null;
    if (isObject(got)) left = got;
  }
  const saveLeft = async () => storage.put("agent_left", await keptKeys.keepSeal(keys.keep, left));
  let seenRestore = {}; // deputy dap_id -> { restore, at }
  {
    const v = await storage.get("agent_restore");
    if (isObject(v)) seenRestore = v;
  }
  /** §7: a deputy that says a higher `restore` than seen last, with a `since` before something left there, is given that again, at most once a day. */
  async function restoreSeen(deputyId, ok) {
    const n = ok.restore;
    if (!Number.isSafeInteger(n)) return;
    const t = now();
    const had = seenRestore[deputyId];
    if (!had) {
      seenRestore[deputyId] = { restore: n, at: 0 };
      await storage.put("agent_restore", seenRestore);
      return;
    }
    if (n <= had.restore || t - had.at < DAY) return;
    let since = null;
    try {
      since = ok.since === null || ok.since === undefined ? null : S.parseTime(ok.since);
    } catch (e) {
      since = null;
    }
    for (const blob of Object.keys(left)) for (const f of Object.keys(left[blob].to)) {
      const r = left[blob].to[f];
      if (r.deputy === deputyId && r.state === "left" && (since === null || (r.at || 0) > since)) Object.assign(r, { state: "waiting", next: 0, slot: null });
    }
    seenRestore[deputyId] = { restore: n, at: t };
    await storage.put("agent_restore", seenRestore);
    await saveLeft();
  }
  /** { blob: { item (a note's item), until (ms), to: Set of friends } }: what the owner shares now with friends by name or as friends, never the live folder, never a share with a code or a context (those never go through a deputy, §6.4). */
  async function sharesNow() {
    const out = {};
    for (const f of contacts.friends()) {
      if (!isHex(f.public_key, 64) || contacts.isBlocked(f.dap_id)) continue;
      // Only friends whose card the page holds can have a deputy: an older DAP-Share is met as before (§7).
      if (!(await core.friendCard(f.dap_id, f.public_key).catch(() => null))) continue;
      const g = core.grantItemsNow(f.dap_id);
      for (const it of g ? g.items : []) {
        if (it.live !== false || typeof it.until !== "string") continue;
        const until = S.parseTime(it.until);
        const e = out[it.blob] || { item: it, until, to: new Set() };
        e.until = Math.max(e.until, until);
        e.to.add(f.dap_id);
        out[it.blob] = e;
      }
    }
    return out;
  }
  let leaving = null;
  /** One round: every friend with something due is knocked for once (dap_cloud._leave_round). */
  function leaveTurn() {
    if (leaving) return leaving;
    leaving = (async () => {
      try {
        await leaveRound();
      } finally {
        leaving = null;
      }
    })();
    return leaving;
  }
  async function leaveRound() {
    const t = now();
    const shares = await sharesNow();
    const due = {};
    const back = {};
    for (const blob of Object.keys(shares)) {
      const sh = shares[blob];
      const e = left[blob] || (left[blob] = { item: null, until: sh.until, to: {} });
      e.item = sh.item;
      e.until = sh.until;
      delete e.stopped;
      for (const f of Object.keys(e.to)) if (!sh.to.has(f) && e.to[f].state === "waiting") delete e.to[f];
      for (const f of sh.to) {
        const r = e.to[f] || (e.to[f] = { state: "waiting", next: 0, since: t });
        if (r.state === "ended") Object.assign(r, { state: "waiting", next: 0, since: t });
      }
      for (const f of Object.keys(e.to)) if (sh.to.has(f) && e.to[f].state === "waiting" && t >= (e.to[f].next || 0)) (due[f] = due[f] || []).push(blob);
    }
    for (const blob of Object.keys(left)) {
      if (own(shares, blob)) continue;
      const e = left[blob];
      if (t >= e.until) {
        // The share ended: what did not arrive is said in the journal, nothing more is sent.
        for (const r of Object.values(e.to)) if (r.state === "waiting") r.state = "ended";
        if (t - e.until > L.NOTE_DAYS) delete left[blob];
        continue;
      }
      e.stopped = true; // the owner stopped it: take back what was left, at once
      for (const f of Object.keys(e.to)) {
        const r = e.to[f];
        if (r.state === "left" && r.slot) (back[f] = back[f] || []).push([blob, r.slot]);
        else if (r.state !== "left") delete e.to[f];
      }
      if (!Object.keys(e.to).length) delete left[blob];
    }
    await saveLeft();
    for (const f of [...new Set(Object.keys(due).concat(Object.keys(back)))].sort(cmp)) {
      if (stopped) return;
      await reach(f, due[f] || [], back[f] || []);
    }
    await forgetLeaving();
  }
  const setRec = async (blob, f, fields) => {
    const e = left[blob];
    if (!e) return;
    if (fields.state === "gone") {
      delete e.to[f];
      if (!Object.keys(e.to).length && e.stopped) delete left[blob];
    } else if (e.to[f]) Object.assign(e.to[f], fields);
    await saveLeft();
  };
  async function reach(friend, blobs, back) {
    const t = now();
    const later = async (every) => {
      for (const b of blobs) await setRec(b, friend, { next: t + every });
    };
    let link;
    try {
      link = await openLink({ relay: door, dap_id: friend, identity: o.identity, timeoutMs: 20000, WebSocketImpl, deputy: deputies(), orDeputy: deputies() });
    } catch (e) {
      tell({ event: "leave", status: "not reached", to: friend });
      return later(L.LEAVE_EVERY);
    }
    if (!link.viaDeputy) {
      link.close();
      // The friend's own agent answered: they meet as today, and nothing is left (§7). Delivered at
      // once (§9.7 item 14): the friend fetches the share from the page, which must be registered
      // and hold the files in serving/ meanwhile.
      try {
        if (blobs.length) {
          // The window is the screen's (owner.js): held for this delivery only while the page is in front.
          const release = windowHold ? await windowHold("deliver") : (await openWindow(), null);
          if (windowHold && !release) throw new Error("not in front");
          try {
            await fillServing();
            const m = await agent.meet({ dap_id: friend, browse: true });
            if (m.via === "deputy") throw new Error("went off meanwhile");
            for (const b of blobs) await setRec(b, friend, { state: "met", at: t });
            // Their agent fetches what it was offered back through the relay: the hold lasts until it has, or SERVE_DONE_MS.
            if (release) await sentAll(friend, Array.isArray(m.offered) ? m.offered : [], L.SERVE_DONE_MS);
          } finally {
            if (release) release();
          }
        }
      } catch (e) {
        await later(L.LEAVE_EVERY);
      }
      return;
    }
    let opened;
    try {
      opened = await openAt(link, friend);
    } catch (e) {
      link.close();
      tell({ event: "leave", status: "not the deputy", to: friend });
      return later(L.LEAVE_EVERY);
    }
    const { line, card } = opened;
    try {
      for (const [blob, slot] of back) {
        try {
          await line.post("take-back", { slot });
          await setRec(blob, friend, { state: "gone" });
        } catch (e) {
          if (e instanceof DeputyNo && e.status === 404) await setRec(blob, friend, { state: "gone" });
          else if (!(e instanceof DeputyNo)) throw e;
        }
      }
      for (const blob of blobs) await leaveOne(line, card, link.peer.dap_id, friend, blob);
    } catch (e) {
      tell({ event: "leave", status: "cut", to: friend, reason: String((e && e.message) || e) });
      await later(L.LEAVE_EVERY);
    } finally {
      line.close();
    }
  }
  /** The sealed bytes of a share's file, as the vault holds them, fetched from the own deputy and checked whole (§3.1) before they are handed on. */
  async function sealedForLeaving(it) {
    const file = storage.file("leaving/" + it.blob);
    if ((await file.size()) === it.blob_bytes && left[it.blob] && left[it.blob].checked) return file;
    const got = await core.fetchBlob(it.blob, it.blob_bytes, file);
    if (got !== it.blob_bytes) throw new S.Refused("length");
    const size = await file.size();
    const chunks = async function* () {
      for (let at = 0; at < size; at += 16 * S.PIECE) yield await file.read(at, Math.min(16 * S.PIECE, size - at));
    };
    try {
      await S.unsealStream(chunks(), fromHex(it.key), it.size_bytes, it.sha256, it.blob_bytes, it.blob, () => undefined);
    } catch (e) {
      await file.remove();
      throw e;
    }
    if (left[it.blob]) left[it.blob].checked = true;
    return file;
  }
  /** The relay of the deputy the page's own card names (§11.12, 2.2: a copy inside the server is tried only when the friend's deputy is on it). */
  const ownDeputyRelay = () => {
    const c = core.card();
    return c && c.body && c.body.deputy ? c.body.deputy.relay : null;
  };
  /**
   * One share's file left at one friend's deputy (§7): room, then, when the friend's deputy is on the
   * same server as the page's own, `copy` of the vault's blob inside the server (part 3b-4, §11.12,
   * 2): one upload for many friends. On 404 `none` (or 400 `shape` from a deputy before 3b-4) the
   * page fetches its own blob once into `leaving/` and puts it under the same hold, as before.
   */
  async function leaveOne(line, card, deputyId, friend, blob) {
    const t = now();
    const e = left[blob];
    if (!e || !e.to[friend] || e.to[friend].state !== "waiting") return;
    const it = e.item;
    const item = readItem(it, false);
    if (!item) return setRec(blob, friend, { next: t + L.LEAVE_EVERY });
    try {
      const room = await line.post("room", { size: it.blob_bytes });
      if (typeof room.held !== "string") throw new Error("no hold");
      let copied = false;
      if (sameRelay(card && card.deputy ? card.deputy.relay : null, ownDeputyRelay())) {
        try {
          await line.post("copy", { held: room.held, blob });
          copied = true;
        } catch (x) {
          if (!(x instanceof DeputyNo) || (x.status !== 404 && x.status !== 400)) throw x;
        }
      }
      if (!copied) {
        let file;
        try {
          file = await sealedForLeaving(it);
        } catch (x) {
          tell({ event: "leave", status: "not sealed", to: friend });
          return setRec(blob, friend, { next: t + L.LEAVE_EVERY });
        }
        await line.filePut({ kind: "blob", held: room.held, blob }, it.blob_bytes, (at, n) => file.read(at, n));
      }
      const note = { v: 1, from: me.dap_id, to: friend, note: randomHex(16), issued_at: S.formatTime(t), expires_at: S.formatTime(t + L.NOTE_DAYS), item, blob, blob_bytes: it.blob_bytes, key: it.key };
      const statement = await S.signStatement(o.identity, "delivery", S.writeBody(note));
      if (statement.length > L.NOTE_MAX) return setRec(blob, friend, { state: "ended" });
      const box = S.boxSeal(fromHex(card.sealing_key), S.context("delivery", me.dap_id, friend), statement);
      const r = await line.post("note", { held: room.held, blob, blob_bytes: it.blob_bytes, until: note.expires_at, note: toBase64(box) });
      if (typeof r.slot !== "string") throw new Error("no slot");
      await setRec(blob, friend, { state: "left", slot: r.slot, deputy: deputyId, at: t, copied });
      tell({ event: "left", to: friend, item_id: item.id, copied });
    } catch (x) {
      if (!(x instanceof DeputyNo)) throw x;
      tell({ event: "leave", status: x.status, word: x.word, to: friend });
      // No room (413 file, 507 sender, inbox, room): asked again every NO_ROOM_EVERY (§7, 2).
      const noRoom = x.status === 413 || x.status === 507;
      await setRec(blob, friend, { next: t + (noRoom ? L.NO_ROOM_EVERY : L.LEAVE_EVERY), no_room: noRoom });
    }
  }
  /** A share's sealed bytes are kept until every friend it waits for has them, or it ended. */
  async function forgetLeaving() {
    const keepBlobs = new Set();
    for (const blob of Object.keys(left)) if (Object.values(left[blob].to).some((r) => r.state === "waiting")) keepBlobs.add(blob);
    for (const name of await storage.list("leaving/")) if (!keepBlobs.has(name.slice(8))) await storage.file(name).remove();
    for (const blob of Object.keys(left)) if (!keepBlobs.has(blob)) delete left[blob].checked;
    await saveLeft();
  }
  /** For the sender's journal (§9.6): what waits to reach a friend, what was left, and what did not arrive before its share ended. */
  function journal() {
    const out = [];
    for (const blob of Object.keys(left)) {
      const e = left[blob];
      for (const f of Object.keys(e.to)) {
        const r = e.to[f];
        if (["waiting", "ended", "left"].indexOf(r.state) === -1) continue;
        const fr = contacts.friend(f);
        out.push({ time: S.formatTime(r.since || 0), dap_id: f, display_name: (fr && fr.display_name) || f, filename: e.item ? e.item.filename : null, status: { waiting: "waiting", ended: "not_arrived", left: "left" }[r.state] });
      }
    }
    return out;
  }

  /* ---- the agent ---- */

  const myName = () => core.contactsNow().me_name || "DAP-Share";
  const deputies = () => agent.deputies || !!(core.view().owner && core.view().owner.deputy);
  const agent = createAgent({
    identity: o.identity,
    name: myName,
    contacts,
    cards: { mine: myCard, take: (id, key, bytes) => takeCardOf(id, key, bytes) },
    successions: { onSuccession, oldAddress, heardOld },
    // A page that took over from a computer that is gone (§11.8) hands its succession to every friend it meets.
    handOn: (peerId) => {
      const t = typeof core.tookOver === "function" ? core.tookOver() : null;
      if (!t || !contacts.friend(peerId)) return null;
      const c = myCard();
      return { old: t.old, succession: t.succession, card: c ? toBase64(c) : undefined, old_card: t.old_card };
    },
    offer,
    serve,
    onReceived,
    accepts,
    atDeputy,
    deputies,
    listed: () => listedWish,
    ownerHello,
    shares: () =>
      codesNow().map((p) => ({ id: p.id, audience: "ANYONE_WITH_CODE", code: p.code, valid_from: p.valid_from, valid_until: p.valid_until, max_recipients: p.max_recipients })),
    onEvent: tell,
    door,
    relay: ownRelay,
    now,
    openLink,
    listenRelay,
    WebSocketImpl,
    limits: lower,
    // Who a share with a code went to is kept with the share (owner.js `code_shares`), so that its max_recipients holds across reopenings, as an agent's across restarts.
    recipients: seenOf(),
    onRecipient: codeSeen,
  });
  function seenOf() {
    const m = new Map();
    let list;
    try {
      list = codeShares() || [];
    } catch (e) {
      list = [];
    }
    for (const p of list) if (isObject(p) && typeof p.id === "string" && Array.isArray(p.seen)) m.set(p.id, new Set(p.seen.filter((x) => typeof x === "string")));
    return m;
  }

  // Two tabs of the page share its storage: one of them is the owner's agent at a time, the one that
  // holds the Web Lock (navigator.locks; a browser without it has one tab's worth of safety, as before).
  // Only that one cleans up, opens the meeting window and fills serving/; it lets go when it stops
  // (closed or in the background), and another tab takes it when its window opens.
  const LOCK = "beta-dap-share-owner-agent-" + me.dap_id;
  let lockRelease = null;
  async function takeLock() {
    if (!locks || typeof locks.request !== "function") return true;
    if (lockRelease) return true;
    try {
      return await new Promise((res, rej) => {
        locks
          .request(LOCK, { ifAvailable: true }, (lock) => {
            if (!lock) return res(false);
            const held = new Promise((r) => (lockRelease = r));
            res(true);
            return held;
          })
          .catch(rej);
      });
    } catch (e) {
      return false;
    }
  }
  function letLockGo() {
    const r = lockRelease;
    lockRelease = null;
    if (r) r();
  }

  // A page that was killed with its window open (a tab the system ended, a crash) left plaintext in
  // serving/ and parts of friends' blobs in fetching/: they go before anything else runs (§11.3).
  // Never another tab's that is the owner's agent now: what it serves and fetches is its own.
  if (await takeLock()) {
    for (const name of await storage.list("serving/")) if (!name.endsWith(".sealed")) await storage.file(name).remove();
    for (const name of await storage.list("fetching/")) await storage.file(name).remove();
    await forgetLeaving();
  }

  let stopped = false;
  let reg = null;
  /** The meeting window (§11.3): registered with the relay, `serving/` filled. Its end (MEET_WINDOW, the page going to the background) is the screen's: `close()`. */
  async function openWindow() {
    if (reg && !reg.closed) return reg;
    if (!(await takeLock())) throw linkError("busy", "DAP-Share är öppet i en annan flik: använd den.");
    windowOpen = true;
    reg = await agent.listen();
    const r = reg;
    r.onClose(() => {
      if (reg !== r) return;
      reg = null;
      windowOpen = false;
      void emptyServing();
    });
    void fillServing();
    return r;
  }
  function closeWindow() {
    windowOpen = false;
    agent.close();
    reg = null;
    // A tab that is not the owner's agent never empties serving/: the plaintext there is the other tab's.
    return !locks || lockRelease ? emptyServing() : Promise.resolve();
  }

  const timers = [];
  /** The page is open: friend requests asked again every ASK_AGAIN, what is due left every LEAVE_LOOK; nothing of it runs while the page is closed (§11.3). */
  function start() {
    stopped = false;
    if (timers.length) return;
    timers.push(unref(setInterval(() => void askTurn().catch(() => null), L.ASK_AGAIN)));
    timers.push(unref(setInterval(() => void leaveTurn().catch(() => null), Math.min(L.LEAVE_LOOK, L.LEAVE_EVERY))));
    timers.push(unref(setInterval(() => void lookForSuccessions().catch(() => null), Math.min(L.LEAVE_LOOK, L.SUCCESSION_LOOK))));
  }
  async function askTurn() {
    for (const id of [...contacts.asked()].sort(cmp).slice(0, L.ASK_ROUND)) {
      if (stopped) return;
      if (agent.meeting(id)) continue; // the owner's own meeting with them is on its way, and asks in its hello
      try {
        await agent.meet({ dap_id: id, browse: true });
      } catch (e) {
        /* away: asked again next round */
      }
    }
  }

  return {
    agent,
    contacts,
    limits: L,
    /** What a meeting does when the knock reached the other owner's deputy (as the agent calls it; a test calls it on a line of its own). */
    atDeputy,
    open: openWindow,
    close: closeWindow,
    start,
    stop() {
      stopped = true;
      for (const t of timers.splice(0)) clearInterval(t);
      agent.stopFetches(); // closed or in the background: nothing more is fetched (§11.3)
      return closeWindow().finally(letLockGo);
    },
    get registered() {
      return agent.registered;
    },
    fillServing,
    pruneServing,
    serving: () => [...ready],
    proximityToken: () => agent.proximityToken(),
    meet: (args) => agent.meet(args),
    /** *Se mapp*: what a friend has for the owner now, nothing fetched. */
    async browse(dapId) {
      if (!contacts.friend(dapId)) throw linkError("bad-input", "bara en vän har en mapp att visa");
      await agent.meet({ dap_id: dapId, browse: true });
      return agent.shelf(dapId);
    },
    /** *Hämta*: what the owner chose, into the page's airlock. */
    fetchFrom: (dapId, ids = null) => agent.fetchFrom(dapId, ids),
    find: (q) => agent.find(q),
    /** The owner's yes or no to the directory: listed only while registered (§11.3). */
    async setListed(on) {
      listedWish = on === true;
      await storage.put("listed", listedWish);
      agent.syncListing();
    },
    get listed() {
      return listedWish;
    },
    /** A friend request (*Lägg till vän*, *Hitta folk*): asked now, and again every ASK_AGAIN while the page is open, until answered. */
    async askFriend(dapId, displayName = null) {
      if (dapId === me.dap_id) throw linkError("bad-input", "det där är du själv");
      if (contacts.friend(dapId)) return { ok: true, friend_request: "accepted" };
      if (contacts.isBlocked(dapId)) throw linkError("blocked", "du har blockerat den personen; häv blockeringen under Vänner först");
      await contacts.markAsked(dapId, displayName);
      try {
        const r = await agent.meet({ dap_id: dapId, browse: true });
        return { ok: true, friend_request: r.friend_request || "pending" };
      } catch (e) {
        return { ok: true, friend_request: "pending", later: String((e && e.message) || e) };
      }
    },
    /** After the owner accepted a request: tell the asker's agent now, if it can be reached. */
    async tellFriend(dapId) {
      try {
        await agent.meet({ dap_id: dapId, browse: true, announce: true });
        return true;
      } catch (e) {
        return false;
      }
    },
    askTurn,
    leaveTurn,
    // A friend carried on under a new address (§11.8): the questions, *Godta* / *Nej*, *Lägg till igen*.
    handedOn,
    knockOld,
    lookForSuccessions,
    succeed,
    successions: () => contacts.successions(),
    async again(oldId, yes = true) {
      const r = await contacts.addAgain(oldId, yes);
      if (!r) return null;
      if (!yes) return { ok: true };
      return this.askFriend(oldId, r.display_name);
    },
    /** A share for friends was just made: delivered or left now (§7: "once when the share is made"). */
    shareMade: () => leaveTurn(),
    roomShort: () => [...roomShort.entries()].map(([dap_id, x]) => ({ dap_id, ...x })),
    journal,
    left: () => JSON.parse(JSON.stringify(left)),
  };
}
