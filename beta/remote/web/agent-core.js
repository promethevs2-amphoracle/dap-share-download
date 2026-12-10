/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * The owner's agent in a page (docs/CLOUD.md §11.3, part 3b-2): the protocol of a DAP-Share agent
 * (SPEC.md; docs/SHARE-DRAFT.md §4 to §6; docs/CLOUD.md §6.1), run in the page of an owner with
 * only a phone while it is open and in front, so that another agent cannot tell the page from an
 * agent. No DOM: Node tests run it against the real Python agent, the real Node agent and the real
 * relay (test/agent-core.test.js), as remote-core.js is run.
 *
 * What is here (the first third of 3b-2, the protocol's base):
 *   - the meeting window's registration (link.js listenRelay: the relay's challenge signed by the
 *     owner key, through the door for web pages) and a new WebSocket for each channel the relay
 *     hands the page (`incoming`, then `accept`: link.js openLink with `accept`, the responder's side
 *     of the secure session), with the Python agent's limits on who may hold a line;
 *   - the signed envelopes with their replay window (envelope.js, the page's copy of
 *     src/dap/envelope.js);
 *   - answering a SHARE_HELLO as the Python agent answers it (dap_share.py `_on_hello`): a code
 *     (against the guess limit, CodeGuard), a presence token (one-time, five minutes), a friend
 *     request (pending, accepted, never told of a block or a no), and the cards of §6.1 (`card`
 *     and `card_ok` in SHARE_SESSION, SHARE_CARD taken after the offer);
 *   - meeting another agent as the initiator (dap_share.py `meet`): the same hello, the friend
 *     request asked until it is accepted, the cards both ways.
 *
 * Not here yet (the next thirds of 3b-2, docs/CLOUD.md §12): what the page offers comes from the
 * `offer` hook (empty unless given; serving from OPFS `serving/` is a later third: until then an
 * item is never offered and a capability is answered as unknown), what the other side offers is
 * kept on a shelf and not fetched (the page's airlock fetch is a later third), the directory lines,
 * Se mapp and Hämta, leaving at friends' deputies, and the wiring into owner-core.js (the contacts
 * and cards here are interfaces; `memoryContacts` is the reference the owner's state is wired to).
 *
 * The rule that never bends holds here as in the agents: the page decides nothing the owner did not
 * press (a friend request waits for the owner; a meeting adds a friend only when both said yes), and
 * no byte another agent sends is opened, shown or run here.
 *
 *   const agent = createAgent({ identity, name, contacts, cards, shares, offer, door, relay });
 *   const window = await agent.listen();     // registered: knocks for the owner reach the page
 *   const qr = agent.proximityToken();       // the code to show; one use, five minutes
 *   await agent.meet({ qr: scanned });       // or { dap_id, code } through the relay
 *   window.close();
 */
import { openLink as openLinkDefault, listenRelay as listenRelayDefault, linkError } from "./link.js";
import { ReplayGuard, parseEnvelope, parsePayload, signEnvelope, verifySignature, fingerprint, DAP_ID_PATTERN } from "./envelope.js";
import { sha256 } from "../vendor/noble.js";
import { acceptCard } from "./seal.js";

/** The Python agent's numbers (dap_share.py), each named as it is there. */
export const LIMITS = Object.freeze({
  SESSION_TTL_S: 15 * 60, // a session, and the capabilities handed out in it
  REPLAY_WINDOW_S: 300, // an envelope's time, and how long its nonce is remembered
  PROXIMITY_TTL_MS: 5 * 60_000, // the code shown in person: one use, five minutes
  FIRST_LINE_MS: 30_000, // FIRST_LINE_S: an incoming channel's handshake and first line, all of it
  LINE_MS: 60_000, // every later line of a channel
  WAITING_MAX: 16, // channels at once that have not said their first line (64 at an agent's relay door; a phone holds fewer)
  STRANGERS_MAX: 24, // lines in progress from strangers, all together (STRANGERS_MAX["relay"])
  STRANGER_LINES: 4, // ... and from one stranger key (STRANGER_LINES)
  MAX_FRIEND_REQUESTS: 100,
  MAX_DECLINED: 1000,
  MAX_BLOCKED: 1000,
  REQUESTS_PER_HOUR: 10,
  MAX_ASKED: 50,
  MAX_OFFER: 100, // items a peer may offer in one go
  READ_MS: 30_000, // an answer to the page as initiator
  MAX_SESSIONS: 1000, // sessions and shelves kept at once: a page's memory is not for strangers to fill
  TRANSFER_CHUNK_MS: 30_000, // a file being fetched: at most this long between two chunks (the Node agent's readBytes)
  FETCH_MAX: 50 * 1024 * 1024, // a file the page fetches into its airlock, at most: what it can check (PAGE_REVIEW_MAX, §10.10)
  SEARCH_MS: 6_000, // a directory search's answer (dap_share.RelayLink.search)
  FETCHES_QUEUED: 200, // offered files waiting to be fetched into the airlock, all senders together
  FETCHES_AT_ONCE: 2, // offered files fetched at once (each held whole in memory while it comes): one a sender, one a stranger
  FETCH_BASE_MS: 60_000, // a whole file: at most this long ...
  FETCH_MS_PER_KIB: 1000, // ... plus this long for every KiB of it (1 kB/s, the relay's and the remote's rule for honest slow lines)
});

export const KINDS = Object.freeze(["DOCUMENT", "IMAGE", "VIDEO", "AUDIO", "ARCHIVE", "CONTACT_CARD", "LINK"]);
export const AUDIENCES = Object.freeze(["MET_IN_PERSON", "FRIENDS", "LISTED", "ANYONE_WITH_CODE"]);
const RE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const RE_HEX64 = /^[0-9a-f]{64}$/;
const RE_CONTEXT = /^[a-z0-9][a-z0-9-]{0,63}$/;
const RE_FILENAME = /^(?!\.{1,2}$)[^/\\\x00]{1,128}$/;

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const points = (s) => [...s].length;
/** Text that can be written out as UTF-8: no half surrogate pairs (dap_remote.is_text). */
const isText = (v) => typeof v === "string" && !/[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/.test(v);
const toHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const randomHex = (n) => toHex(crypto.getRandomValues(new Uint8Array(n)));
/** The Python agent's stamp: whole seconds, ".000Z" (dap_share.iso). */
export const iso = (ms) => new Date(Math.floor(ms / 1000) * 1000).toISOString();
function toBase64(b) {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromBase64(s) {
  if (typeof s !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4) throw new Error("not base64");
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
/** Equal strings, looked at whole whatever differs first (secrets.compare_digest). */
function sameText(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}

/**
 * A name as it may be shown and kept: the same cleaning as the agents' (src/share/names.js,
 * dap_remote.clean_name), lengths in code points.
 */
export function cleanName(value, limit = 64, fallback = "") {
  if (typeof value !== "string") return fallback;
  const cut = (s, n) => Array.from(s.slice(0, 2 * n)).slice(0, n).join("");
  const name = cut(cut(value, 4096).replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Zl}\p{Zp}ᅟᅠㅤﾠ⠀︀-️\u{e0000}-\u{e0fff}]/gu, "").trim(), limit).trim();
  return /[\p{L}\p{N}\p{P}\p{S}\p{Cn}]/u.test(name) ? name : fallback;
}

/** None (null) when a SHARE_HELLO payload is well formed, otherwise why not (dap_share.valid_hello). */
export function validHello(h) {
  if (!isObject(h) || Object.keys(h).some((k) => ["display_name", "share_port", "context", "proximity_token", "code", "friend_request"].indexOf(k) === -1)) return "unknown field";
  if (typeof h.display_name !== "string" || points(h.display_name) < 1 || points(h.display_name) > 64) return "display_name must be 1-64 characters";
  if (!Number.isInteger(h.share_port) || h.share_port < 1 || h.share_port > 65535) return "share_port must be a port";
  if ("context" in h && !(typeof h.context === "string" && RE_CONTEXT.test(h.context))) return "bad context";
  if ("proximity_token" in h && !(typeof h.proximity_token === "string" && RE_HEX64.test(h.proximity_token))) return "bad proximity_token";
  if ("code" in h && !(typeof h.code === "string" && points(h.code) >= 6 && points(h.code) <= 64)) return "bad code";
  if ("friend_request" in h && typeof h.friend_request !== "boolean") return "bad friend_request";
  return null;
}

/** True when an offered item is exactly what SPEC §15.6 allows (dap_share.valid_item); `withCapability` false for an item before its capability is added. */
export function validItem(item, withCapability = true) {
  const keys = ["id", "title", "kind", "filename", "size_bytes", "sha256", "summary"].concat(withCapability ? ["capability"] : []);
  if (!isObject(item) || Object.keys(item).some((k) => keys.indexOf(k) === -1)) return false;
  const cap = item.capability;
  return (
    typeof item.id === "string" &&
    RE_ID.test(item.id) &&
    isText(item.title) &&
    points(item.title) >= 1 &&
    points(item.title) <= 120 &&
    KINDS.indexOf(item.kind) !== -1 &&
    isText(item.filename) &&
    RE_FILENAME.test(item.filename) &&
    Number.isSafeInteger(item.size_bytes) &&
    item.size_bytes >= 0 &&
    item.size_bytes <= 2 ** 40 &&
    typeof item.sha256 === "string" &&
    RE_HEX64.test(item.sha256) &&
    (!("summary" in item) || (isText(item.summary) && points(item.summary) <= 200)) &&
    (!withCapability || (isObject(cap) && typeof cap.token === "string" && RE_HEX64.test(cap.token)))
  );
}

/**
 * The limit on guessing codes (dap_share.CodeGuard): after five wrong codes from one identity its
 * codes are ignored for ten minutes; thirty from strangers together pause codes from all strangers.
 * Nothing is said to the guesser.
 */
export class CodeGuard {
  static PER_PEER = 5;
  static FROM_STRANGERS = 30;
  static WINDOW_MS = 600_000;
  constructor(now = () => Date.now()) {
    this.now = now;
    this.wrong = new Map();
    this.strangers = [];
    this.paused = new Map(); // dap_id, or "" for all strangers -> until
  }
  #recent(times) {
    const t = this.now() - CodeGuard.WINDOW_MS;
    return times.filter((x) => x > t);
  }
  blocked(dapId, friend) {
    const now = this.now();
    if ((this.paused.get(dapId) || 0) > now) return true;
    return !friend && (this.paused.get("") || 0) > now;
  }
  /** Record a wrong code. Gives what was paused by it: "peer", "strangers" or null. */
  wrongCode(dapId, friend) {
    const now = this.now();
    const mine = this.#recent(this.wrong.get(dapId) || []).concat([now]);
    this.wrong.set(dapId, mine);
    let hit = null;
    if (mine.length >= CodeGuard.PER_PEER) {
      this.paused.set(dapId, now + CodeGuard.WINDOW_MS);
      this.wrong.delete(dapId);
      hit = "peer";
    }
    if (!friend) {
      this.strangers = this.#recent(this.strangers).concat([now]);
      if (this.strangers.length >= CodeGuard.FROM_STRANGERS) {
        this.paused.set("", now + CodeGuard.WINDOW_MS);
        this.strangers = [];
        hit = "strangers";
      }
    }
    if (this.wrong.size > 5000) this.wrong.clear(); // a flood of made-up identities must not fill the memory
    for (const [k, until] of this.paused) if (until <= now) this.paused.delete(k);
    return hit;
  }
}

/**
 * The owner's contacts as the Python agent keeps them (dap_share.Contacts): friends, friend
 * requests waiting for the owner (at most REQUESTS_PER_HOUR new ones an hour, the rest only counted),
 * the ones this owner asked, declined and blocked, and `others` (the key a session proved for
 * somebody asked, cards.json's `others`). `data` is the plain object kept; `save(data)` is called
 * after every change. The owner's page keeps the same fields in its sealed state (wired in a later
 * third of 3b-2); this is their reference, and what the tests run.
 */
export function memoryContacts({ data = null, save = () => {}, now = () => Date.now(), limits = LIMITS } = {}) {
  const d = isObject(data) ? data : {};
  for (const k of ["friends", "requests", "asked_names", "blocked", "others"]) if (!isObject(d[k])) d[k] = {};
  for (const k of ["asked", "declined"]) if (!Array.isArray(d[k])) d[k] = [];
  let fresh = []; // when new requests reached the owner this hour
  let held = []; // when requests were held back this hour
  const hourAgo = () => now() - 3600_000;
  const keep = () => save(d);
  const c = {
    data: d,
    friend: (id) => (Object.prototype.hasOwnProperty.call(d.friends, id) ? d.friends[id] : null),
    friends: () => Object.keys(d.friends).sort().map((id) => Object.assign({ dap_id: id }, d.friends[id])),
    requests: () => Object.keys(d.requests).sort().map((id) => Object.assign({ dap_id: id }, d.requests[id])),
    isBlocked: (id) => Object.prototype.hasOwnProperty.call(d.blocked, id),
    isDeclined: (id) => d.declined.indexOf(id) !== -1,
    asked: () => new Set(d.asked),
    heldBack() {
      held = held.filter((t) => t > hourAgo());
      return held.length;
    },
    addFriend(id, displayName, publicKey) {
      // A friend already with this key keeps the owner's standing yes as it is (a second "accepted" never undoes a press).
      const was = c.friend(id);
      const same = isObject(was) && (was.public_key || null) === (publicKey || null);
      d.friends[id] = { display_name: cleanName(displayName, 64, id), public_key: publicKey || null, receive_without_button: same ? was.receive_without_button === true : true, added_at: same && was.added_at ? was.added_at : iso(now()) };
      if (same && was.paused !== undefined) d.friends[id].paused = was.paused;
      // The level kept for the same key; a new friend is 2 (docs/AGENTS.md §2.5).
      d.friends[id].level = same && (was.level === 1 || was.level === 2 || was.level === 3) ? was.level : d.friends[id].receive_without_button ? 2 : 1;
      delete d.requests[id];
      d.asked = d.asked.filter((x) => x !== id);
      delete d.asked_names[id];
      d.declined = d.declined.filter((x) => x !== id);
      keep();
      return d.friends[id];
    },
    /** True when the request now waits for the owner. A declined or blocked identity is never shown again. */
    addRequest(id, displayName, publicKey) {
      if (c.isDeclined(id) || c.isBlocked(id)) return false;
      if (!Object.prototype.hasOwnProperty.call(d.requests, id) && limits.REQUESTS_PER_HOUR !== null) {
        fresh = fresh.filter((t) => t > hourAgo());
        if (fresh.length >= limits.REQUESTS_PER_HOUR) {
          held = held.filter((t) => t > hourAgo()).concat([now()]);
          return false;
        }
        fresh.push(now());
      }
      d.requests[id] = { display_name: cleanName(displayName, 64, id), public_key: publicKey, at: iso(now()) };
      const ids = Object.keys(d.requests);
      if (ids.length > limits.MAX_FRIEND_REQUESTS) {
        ids.sort((a, b) => (d.requests[a].at < d.requests[b].at ? -1 : d.requests[a].at > d.requests[b].at ? 1 : 0));
        for (const old of ids.slice(0, ids.length - limits.MAX_FRIEND_REQUESTS)) delete d.requests[old];
      }
      keep();
      return true;
    },
    /** The owner's no: the request goes, and the identity's requests are never shown again. */
    decline(id) {
      const had = Object.prototype.hasOwnProperty.call(d.requests, id);
      delete d.requests[id];
      if (had && d.declined.indexOf(id) === -1) d.declined = d.declined.concat([id]).slice(-limits.MAX_DECLINED);
      keep();
      return had;
    },
    /** The owner's yes to a request: a friend. */
    accept(id) {
      const r = d.requests[id];
      if (!r) return null;
      return c.addFriend(id, r.display_name, r.public_key);
    },
    block(id, displayName = "") {
      const known = d.friends[id] || d.requests[id] || {};
      delete d.friends[id];
      delete d.requests[id];
      d.asked = d.asked.filter((x) => x !== id);
      delete d.asked_names[id];
      d.blocked[id] = { display_name: cleanName(displayName || known.display_name || id, 64, id), at: iso(now()) };
      const ids = Object.keys(d.blocked);
      if (ids.length > limits.MAX_BLOCKED) {
        ids.sort((a, b) => (d.blocked[a].at < d.blocked[b].at ? -1 : 1));
        for (const old of ids.slice(0, ids.length - limits.MAX_BLOCKED)) delete d.blocked[old];
      }
      keep();
    },
    unblock(id) {
      const had = Object.prototype.hasOwnProperty.call(d.blocked, id);
      delete d.blocked[id];
      keep();
      return had;
    },
    markAsked(id, displayName = null) {
      let changed = false;
      if (d.asked.indexOf(id) === -1) {
        if (d.asked.length >= limits.MAX_ASKED) throw new Error("för många obesvarade vänförfrågningar");
        d.asked = d.asked.concat([id]);
        changed = true;
      }
      const name = displayName ? cleanName(displayName, 64, "") : "";
      if (name && d.asked_names[id] !== name) {
        d.asked_names[id] = name;
        changed = true;
      }
      if (changed) keep();
    },
    /** A friend with no key gets the key a session proved (docs/CLOUD.md §5.3); never another key. */
    setKey(id, publicKey) {
      const f = d.friends[id];
      if (!f || f.public_key) return false;
      f.public_key = publicKey;
      keep();
      return true;
    },
    /** The key a session proved for somebody asked, kept with no card (docs/CLOUD.md §6.3, 8). */
    remember(id, publicKey) {
      if (isObject(d.others[id]) && d.others[id].public_key === publicKey) return;
      d.others[id] = Object.assign({}, d.others[id], { public_key: publicKey });
      keep();
    },
    other: (id) => (isObject(d.others[id]) ? d.others[id] : null),
  };
  return c;
}

/**
 * The page as an agent. Everything it holds of the owner comes through:
 *   identity   the owner key: { dap_id, public_key, sign(bytes) } (a CryptoKey that cannot be read
 *              out) or { ..., seed } (tests)
 *   name       what other owners see: a string, or a function giving one
 *   contacts   memoryContacts's surface
 *   cards      optional (docs/CLOUD.md §6.1): { mine() -> bytes|null, take(dap_id, key, bytes) ->
 *              Promise<boolean> }; without it no card is given or taken, as an agent with no cloud
 *   shares     () -> the page's shares: [{ id, audience, code?, context?, listed?, valid_from,
 *              valid_until, max_recipients? }] (ISO times)
 *   offer      ({ session, shares, live }) -> { items, live?, picked? }: the items for this session
 *              (without capabilities; the page adds them), from the shares it may see
 *   onOffer    ({ session, items }) -> ids accepted (what another agent offers after its hello)
 *   serve      ({ link, item, session }) -> serves an item a capability names: SHARE_CONTENT and the
 *              bytes (agent-friends.js serves from OPFS `serving/`); without it a capability is
 *              answered as unknown
 *   onReceived ({ peer, item, bytes, session }) -> a file fetched from another agent, whole and with
 *              the SHA-256 its offer named, handed to the page's airlock (never opened here); with
 *              it, what another agent offers is fetched as the agents fetch it (an offer after its
 *              hello, and in a meeting what is not on its live folder)
 *   accepts    ({ peer, item }) -> whether the airlock takes that item now (already had, its room)
 *   atDeputy   ({ link, dap_id, asking, announce }) -> what a meeting does when the knock with
 *              `deputy` reached the other owner's deputy (§6.2, §6.3): agent-friends.js
 *   deputies   () -> whether the relay holds deputies (it said `deputies: true`): only then is a
 *              friend knocked for with `deputy`
 *   listed     () -> the owner's yes to the directory (§11.3: listed only while registered)
 *   ownerHello (link, firstLine) -> true when a tablet's pairing took the line (owner-core.js
 *              `pairingLine`): the meeting window's registration is the pairing's too (§11.3, §11.6)
 *   onEvent    ({ event, ... }) -> what happened, for the screen (never a received byte)
 *   successions optional (docs/CLOUD.md §11.8; agent-friends.js): { onSuccession(peer, payload) ->
 *              Promise<boolean>, oldAddress(peer) -> boolean, heardOld(peer, bytes) -> Promise<boolean> }:
 *              with it the page says `succession_ok` and takes SHARE_SUCCESSION (a friend's new
 *              address, asked of the owner), and takes the card of an old address the owner moved
 *              to a new one (*<namn>s gamla adress hörs av igen*); without it, neither
 *   door       the relay's door for web pages (wss://…), where the page registers and knocks
 *   relay      { host, port } of the relay as agents dial it, for the code shown in person (or a
 *              function giving it now)
 */
export function createAgent({ identity, name, contacts, cards = null, shares = () => [], offer = null, onOffer = null, serve = null, onReceived = null, accepts = null, atDeputy = null, deputies = () => false, listed = () => false, ownerHello = null, onEvent = () => {}, door = null, relay = null, now = () => Date.now(), openLink = openLinkDefault, listenRelay = listenRelayDefault, WebSocketImpl, limits: lower = null, recipients = new Map(), onRecipient = null, successions = null, handOn = null } = {}) {
  if (!identity || typeof identity.dap_id !== "string" || typeof identity.public_key !== "string") throw new Error("an agent needs the owner key");
  if (!contacts) throw new Error("an agent needs the owner's contacts");
  const L = Object.assign({}, LIMITS);
  if (isObject(lower)) for (const k of Object.keys(lower)) if (k in L && Number.isFinite(lower[k]) && lower[k] < L[k]) L[k] = lower[k];
  const myName = () => cleanName(typeof name === "function" ? name() : name, 64, "DAP-Share") || "DAP-Share";
  // What an agent says it listens on: a page listens on no port and is reached through the relay
  // only, so this is never dialled; an agent's port is one the system gave it, and so is this one.
  const sharePort = 49152 + (crypto.getRandomValues(new Uint16Array(1))[0] % 16384);
  const replay = new ReplayGuard({ windowSeconds: L.REPLAY_WINDOW_S });
  const codeGuard = new CodeGuard(now);
  const proximityTokens = new Map(); // token -> expires (ms)
  const sessions = new Map(); // peer dap_id -> session
  const capabilities = new Map(); // token -> { peer, item, expires }
  const shelves = new Map(); // peer dap_id -> what they held out at the last meeting (never fetched here)
  const strangers = new Map(); // stranger key -> lines in progress
  let waiting = 0; // channels that have not said their first line
  let registration = null;
  const tell = (e) => {
    try {
      onEvent(e);
    } catch {
      /* the screen's fault is not the agent's */
    }
  };
  const lane = (id) => (contacts.friend(id) ? "friend" : "stranger");
  const envelope = (message_type, payload) => signEnvelope({ message_type, dap_id: identity.dap_id, payload, ts: Math.floor(now() / 1000) }, identity);

  /* ---- who is given a card, and whose card is taken (docs/CLOUD.md §6.1; dap_cloud.FriendSide) ---- */

  const keyFor = (id) => {
    const f = contacts.friend(id);
    if (f && typeof f.public_key === "string" && RE_HEX64.test(f.public_key)) return f.public_key;
    const o = contacts.other ? contacts.other(id) : null;
    if (o && typeof o.public_key === "string" && RE_HEX64.test(o.public_key)) return o.public_key;
    const r = contacts.requests().find((x) => x.dap_id === id && typeof x.public_key === "string" && RE_HEX64.test(x.public_key));
    return r ? r.public_key : null;
  };
  /** A friend, somebody asked or somebody whose request waits now; never one blocked or declined. */
  const qualifies = (id) => {
    if (contacts.isBlocked(id)) return false;
    return !!contacts.friend(id) || contacts.asked().has(id) || contacts.requests().some((r) => r.dap_id === id);
  };
  /** A secure session proved `peer`: a friend with no key gets it, somebody asked has it kept. */
  const proved = async (peer) => {
    const id = peer.dap_id;
    const key = peer.public_key;
    if (typeof key !== "string" || !RE_HEX64.test(key) || fingerprint(key) !== id || contacts.isBlocked(id)) return;
    const f = contacts.friend(id);
    if (f && !f.public_key) await contacts.setKey(id, key);
    else if (f && contacts.provedKey) await contacts.provedKey(id, key); // a key taken from a card is replaced (§11.12, 1.3)
    else if (!f && contacts.asked().has(id) && contacts.remember) await contacts.remember(id, key);
  };
  const myCard = () => {
    if (!cards) return null;
    try {
      const c = cards.mine();
      return c instanceof Uint8Array && c.length ? c : null;
    } catch {
      return null;
    }
  };
  /** A card from a session: taken only when it is the session's own key's and the peer is one a card is taken from. */
  const takeCard = async (peer, text) => {
    if (!cards || typeof text !== "string" || !qualifies(peer.dap_id)) return false;
    const key = keyFor(peer.dap_id);
    if (key !== peer.public_key) return false; // a card in a session is the sender's own
    let bytes;
    try {
      bytes = fromBase64(text);
    } catch {
      return false;
    }
    try {
      return (await cards.take(peer.dap_id, key, bytes)) === true;
    } catch {
      return false;
    }
  };

  /* ---- sessions and what they may see ---- */

  /** What has run out is let go, and no more than MAX_SESSIONS sessions or shelves are kept (the oldest go first). */
  function sweep() {
    const t = now();
    for (const [k, s] of sessions) if (s.expires <= t) sessions.delete(k);
    for (const [k, c] of capabilities) if (c.expires <= t) capabilities.delete(k);
    for (const m of [sessions, shelves]) while (m.size > L.MAX_SESSIONS) m.delete(m.keys().next().value);
  }

  function openSession(peer, displayName, proximity, context, code, id = null) {
    const existing = sessions.get(peer.dap_id);
    sessions.delete(peer.dap_id); // the newest at the end
    const s = {
      id: id || randomHex(32),
      peer: { dap_id: peer.dap_id, public_key: peer.public_key, display_name: displayName },
      lane: lane(peer.dap_id),
      proximity: !!(proximity || (existing && existing.proximity)),
      context: context || null,
      code: typeof code === "string" ? code : null,
      expires: now() + L.SESSION_TTL_S * 1000,
    };
    // Two meetings of the same peer at once (a press and the 90-second ask, both ways at a time): the
    // one before is kept live beside the newest, as an agent keeps its sessions by their ids; one only.
    if (existing && existing.expires > now()) s.before = Object.assign({}, existing, { before: null });
    sessions.set(peer.dap_id, s);
    sweep();
    return s;
  }
  const liveSession = (peer, id) => {
    const s = sessions.get(peer.dap_id);
    if (!s || typeof id !== "string") return null;
    if (s.id === id && s.expires > now()) return s;
    return s.before && s.before.id === id && s.before.expires > now() ? s.before : null;
  };

  /** The ids of the page's shares this session may see (dap_share._offer_marks_inner's test); who saw a share is kept (`onRecipient`) so that max_recipients holds across reopenings, as an agent's across restarts. */
  async function sharesFor(session) {
    const t = now();
    const out = [];
    let list;
    try {
      list = shares() || [];
    } catch {
      list = [];
    }
    const sorted = list.filter(isObject).slice().sort((a, b) => Date.parse(a.valid_until) - Date.parse(b.valid_until) || (String(a.id) < String(b.id) ? -1 : 1));
    for (const p of sorted) {
      if (!(t >= Date.parse(p.valid_from)) || !(t <= Date.parse(p.valid_until))) continue;
      if (p.context && p.context !== session.context) continue;
      const a = p.audience;
      const allowed =
        (a === "MET_IN_PERSON" && session.proximity) ||
        (a === "FRIENDS" && session.lane === "friend") ||
        (a === "LISTED" && Array.isArray(p.listed) && p.listed.indexOf(session.peer.dap_id) !== -1) ||
        (a === "ANYONE_WITH_CODE" && typeof session.code === "string" && sameText(p.code || "", session.code));
      if (!allowed) continue;
      const seen = recipients.get(p.id) || new Set();
      if (!seen.has(session.peer.dap_id) && seen.size >= (Number.isSafeInteger(p.max_recipients) ? p.max_recipients : 50)) continue;
      if (!seen.has(session.peer.dap_id)) {
        seen.add(session.peer.dap_id);
        recipients.set(p.id, seen);
        if (onRecipient) {
          try {
            await onRecipient(p.id, [...seen]);
          } catch {
            /* kept at the next one */
          }
        }
      }
      out.push(p.id);
    }
    return out;
  }

  /** What this session is offered, each item with a one-time capability bound to the peer. */
  async function offerFor(session, live) {
    if (contacts.isBlocked(session.peer.dap_id)) return { items: [], live: [], picked: [] }; // a blocked identity is offered nothing
    const allowed = await sharesFor(session);
    let got = null;
    if (offer) {
      try {
        got = await offer({ session: Object.assign({}, session), shares: allowed, live: live && session.lane === "friend" });
      } catch {
        got = null;
      }
    }
    const items = [];
    const ids = new Set();
    for (const it of (got && Array.isArray(got.items) ? got.items : []).slice(0, L.MAX_OFFER)) {
      const wire = {};
      for (const k of ["id", "title", "kind", "filename", "size_bytes", "sha256", "summary"]) if (isObject(it) && k in it) wire[k] = it[k];
      if (!validItem(wire, false) || ids.has(wire.id)) continue;
      ids.add(wire.id);
      const token = randomHex(32);
      capabilities.set(token, { peer: session.peer.dap_id, item: it, expires: session.expires });
      items.push(Object.assign(wire, { capability: { token, expires_at: iso(session.expires) } }));
    }
    const marks = (key) => (got && Array.isArray(got[key]) ? got[key].filter((x) => ids.has(x)) : []);
    return { items, live: marks("live"), picked: marks("picked") };
  }

  /* ---- the responder (dap_share._handle_envelope and its handlers) ---- */

  async function onHello(peer, raw) {
    const bad = validHello(raw);
    if (bad) return { status: "INVALID_PAYLOAD", reason: bad };
    const hello = Object.assign({}, raw, { display_name: cleanName(raw.display_name, 64, peer.dap_id) });
    let proximity = false;
    if (hello.proximity_token !== undefined) {
      const exp = proximityTokens.get(hello.proximity_token);
      proximityTokens.delete(hello.proximity_token); // one-time
      if (!exp || exp <= now()) return { status: "REJECTED", reason: "proximity token unknown, used or expired" };
      proximity = true;
    }
    // A code is checked against the guess limit before it can open anything.
    let code = typeof hello.code === "string" ? hello.code : null;
    if (code !== null) {
      const friend = !!contacts.friend(peer.dap_id);
      if (codeGuard.blocked(peer.dap_id, friend)) code = null;
      else {
        let list;
        try {
          list = shares() || [];
        } catch {
          list = [];
        }
        if (!list.some((p) => isObject(p) && p.audience === "ANYONE_WITH_CODE" && sameText(p.code || "", code))) {
          const paused = codeGuard.wrongCode(peer.dap_id, friend);
          if (paused) tell({ event: "code_guard", paused, minutes: CodeGuard.WINDOW_MS / 60000 });
        }
      }
    }
    let friendAnswer = null;
    if (hello.friend_request === true && contacts.isBlocked(peer.dap_id)) friendAnswer = "pending"; // a block is never told
    else if (hello.friend_request === true) {
      if (contacts.friend(peer.dap_id)) friendAnswer = "accepted";
      else if (contacts.asked().has(peer.dap_id)) {
        // This owner asked them, and now they ask back: both said yes.
        await contacts.addFriend(peer.dap_id, hello.display_name, peer.public_key);
        friendAnswer = "accepted";
        tell({ event: "friend_added", dap_id: peer.dap_id, display_name: hello.display_name });
      } else {
        friendAnswer = "pending";
        if (await contacts.addRequest(peer.dap_id, hello.display_name, peer.public_key)) tell({ event: "friend_request", from: peer.dap_id, display_name: hello.display_name });
      }
    }
    // The session comes after the answer: someone who became a friend just now is met as one.
    const session = openSession(peer, hello.display_name, proximity, hello.context, code);
    const o = await offerFor(session, true);
    tell({ event: "hello", from: peer.dap_id, display_name: hello.display_name, lane: session.lane, proximity, offered: o.items.length });
    const reply = { status: "SHARE_SESSION", session_id: session.id, display_name: myName(), lane: session.lane, proximity, ttl_s: L.SESSION_TTL_S, offer: o.items };
    // As an agent says it to a friend (dap_share._on_hello): interests may be sent; the page keeps none (SHARE_INTERESTS_OK kept false).
    if (session.lane === "friend") reply.interests_ok = true;
    if (friendAnswer) reply.friend_request = friendAnswer;
    if (o.live.length) reply.live = o.live;
    if (o.picked.length) reply.picked = o.picked;
    // The page's card, for a friend, somebody asked or somebody whose request waits now (§6.1); from
    // part 3b-4 for every peer that asks to be friends too, blocked, declined and held back by the hour
    // included, so that the reply has the same members for each of them (§11.12, 1.10).
    await proved(peer);
    const card = myCard();
    if (card && (hello.friend_request === true || qualifies(peer.dap_id))) {
      reply.card = toBase64(card);
      reply.card_ok = true;
    } else if (successions && oldAddress(peer)) reply.card_ok = true; // its card is taken to hear it again (§11.8); none is given
    // The page takes a friend's new address in a meeting (§11.8, SHARE_SUCCESSION). An older initiator ignores it.
    if (successions) reply.succession_ok = true;
    return reply;
  }
  const oldAddress = (peer) => {
    try {
      return successions.oldAddress(peer) === true;
    } catch {
      return false;
    }
  };

  /** SHARE_SUCCESSION (§11.8): a friend's new address from their new page, checked by agent-friends.js and asked of the owner there. */
  async function onSuccessionIn(peer, payload) {
    const session = liveSession(peer, payload.session_id);
    if (!session || !successions) return { status: "REJECTED", reason: session ? "unsupported message_type" : "no such session" };
    let asked = false;
    try {
      asked = (await successions.onSuccession(peer, payload)) === true;
    } catch {
      asked = false;
    }
    return { status: "SHARE_SUCCESSION_OK", asked };
  }

  async function onOfferIn(peer, payload) {
    const session = liveSession(peer, payload.session_id);
    if (!session) return { status: "REJECTED", reason: "no such session" };
    if (contacts.isBlocked(peer.dap_id)) return { status: "SHARE_OFFER_OK", accepted: [] }; // nothing is fetched from a blocked identity
    if (!Array.isArray(payload.items) || payload.items.length > L.MAX_OFFER) return { status: "INVALID_PAYLOAD", reason: "items must be a list of at most 100" };
    const items = payload.items.filter((i) => validItem(i));
    let accepted = [];
    if (onOffer && items.length) {
      try {
        const ids = await onOffer({ session: Object.assign({}, session), items });
        accepted = Array.isArray(ids) ? ids.filter((x) => items.some((i) => i.id === x)) : [];
      } catch {
        accepted = [];
      }
    } else if (onReceived && items.length) {
      // As the agents do (dap_share._on_offer): decided within the airlock's own limits before
      // anything moves, then fetched from the one who offered, over a line of its own each.
      // At most FETCHES_AT_ONCE at once for the whole page (a file is held whole in memory while it
      // comes), one a sender and one a stranger, so that one who drips can hold back neither a friend
      // nor another sender; each within its own deadline (fetchOne). What waits counts against the
      // airlock's limits as if it had landed. The decisions of two offers at once are made one after
      // the other, so that both count what the other took.
      const take = [];
      const decided = deciding.then(async () => {
        for (const i of items) {
          if (queued.length >= L.FETCHES_QUEUED) break;
          if (await mayTake(peer, i)) {
            const mark = { from: peer.dap_id, size_bytes: i.size_bytes, sha256: i.sha256 };
            queued.push(mark);
            take.push({ i, mark });
          }
        }
      });
      deciding = decided.catch(() => null);
      await decided.catch(() => null);
      accepted = take.map((t) => t.i.id);
      for (const { i, mark } of take) {
        let settle;
        const job = new Promise((r) => (settle = r));
        jobs.push({
          peerId: peer.dap_id,
          mark,
          run: async (ctl) => {
            if (!contacts.isBlocked(peer.dap_id)) await fetchOne(session, i, mark, ctl);
          },
          settle,
        });
        inflight.add(job);
        job.finally(() => inflight.delete(job));
      }
      pump();
    }
    return { status: "SHARE_OFFER_OK", accepted };
  }

  async function onCard(peer, payload) {
    const session = liveSession(peer, payload.session_id);
    if (!session) return { status: "REJECTED", reason: "no such session" };
    await proved(peer);
    let kept = await takeCard(peer, payload.card);
    if (kept) tell({ event: "card", from: peer.dap_id });
    else if (successions && !qualifies(peer.dap_id) && typeof payload.card === "string" && oldAddress(peer)) {
      // An old address the owner moved to a new one (§11.8): its card says it is heard from again, and is no friend's card.
      try {
        kept = (await successions.heardOld(peer, fromBase64(payload.card))) === true;
      } catch {
        kept = false;
      }
    } else if (!qualifies(peer.dap_id) && typeof payload.card === "string") {
      // Blocked, declined, held back by the hour, or anybody else: never kept, and answered as a waiting
      // asker's card is, by whether it reads by §4.1 with the key the session proved (§11.12, 1.10).
      try {
        await acceptCard(fromBase64(payload.card), peer.public_key, now());
        kept = true;
      } catch {
        kept = false;
      }
    }
    return { status: "SHARE_CARD_OK", kept };
  }

  /** One envelope from `peer` (the key its secure session proved): the reply to send. */
  async function handle(peer, line) {
    const parsed = parseEnvelope(line);
    if (!parsed.ok) return { status: "REJECTED", reason: `not a DAP envelope (${parsed.error})` };
    const env = parsed.envelope;
    if (env.sig_alg !== "ed25519") return { status: "REJECTED", reason: "unsupported protocol or sig_alg" };
    if (env.dap_id !== peer.dap_id) return { status: "REJECTED", reason: "dap_id does not match the secure session" };
    if (!(await verifySignature(env, { sig_alg: "ed25519", public_key: peer.public_key }))) return { status: "REJECTED", reason: "bad signature" };
    const r = replay.check(env, now());
    if (!r.ok) return { status: "REJECTED", reason: r.reason };
    const p = parsePayload(env);
    if (!p.ok) return { status: "INVALID_PAYLOAD", reason: p.error };
    switch (env.message_type) {
      case "SHARE_HELLO":
        return onHello(peer, p.value);
      case "SHARE_OFFER":
        return onOfferIn(peer, p.value);
      case "SHARE_REVOKE":
        // Nothing received is kept by this part of the page: nothing to take back.
        return { status: "SHARE_REVOKED", deleted: false, kept: false };
      case "SHARE_INTERESTS":
        // The page holds no interests card and never says interests_ok; an agent that sends one anyway is answered as for a stranger.
        return liveSession(peer, p.value.session_id) ? { status: "SHARE_INTERESTS_OK", kept: false } : { status: "REJECTED", reason: "no such session" };
      case "SHARE_CARD":
        return onCard(peer, p.value);
      case "SHARE_SUCCESSION":
        if (!successions) return { status: "REJECTED", reason: "unsupported message_type" };
        return onSuccessionIn(peer, p.value);
      default:
        return { status: "REJECTED", reason: "unsupported message_type" };
    }
  }

  /** A capability's bytes: only with `serve` (a later third of 3b-2); otherwise as one that is unknown. */
  async function transfer(link, obj) {
    const cap = typeof obj.token === "string" ? capabilities.get(obj.token) : null;
    if (cap) capabilities.delete(obj.token);
    if (!cap || cap.peer !== link.peer.dap_id || cap.expires <= now() || !serve || contacts.isBlocked(link.peer.dap_id)) {
      link.send(JSON.stringify({ status: "REJECTED", reason: "capability unknown, used, expired or not yours" }));
      return;
    }
    await serve({ link, item: cap.item, session: sessions.get(link.peer.dap_id) || null });
  }

  const inflight = new Set();
  const queued = []; // offered files accepted and not yet landed: { from, size_bytes, sha256 }
  const jobs = []; // offered files waiting for their turn: { peerId, mark, run(ctl), settle() }
  const running = new Map(); // job -> { peerId, friend, link, ended }
  let deciding = Promise.resolve();
  const unqueue = (mark) => {
    const k = queued.indexOf(mark);
    if (k !== -1) queued.splice(k, 1);
  };
  /** Starts what may start now: FETCHES_AT_ONCE in all, one a sender, one a stranger (a friend's never waits behind strangers). */
  function pump() {
    while (running.size < L.FETCHES_AT_ONCE) {
      const now_ = [...running.values()];
      const busy = new Set(now_.map((r) => r.peerId));
      const strangerRunning = now_.some((r) => !r.friend);
      const k = jobs.findIndex((j) => !busy.has(j.peerId) && (!!contacts.friend(j.peerId) || !strangerRunning));
      if (k === -1) return;
      const j = jobs.splice(k, 1)[0];
      const ctl = { peerId: j.peerId, friend: !!contacts.friend(j.peerId), link: null, ended: false };
      running.set(j, ctl);
      Promise.resolve()
        .then(() => j.run(ctl))
        .catch(() => null)
        .finally(() => {
          running.delete(j);
          unqueue(j.mark);
          j.settle();
          pump();
        });
    }
  }
  /**
   * Offered files no more: those waiting are dropped and those on their way cut (their bytes are
   * thrown away, nothing lands). `strangersOnly`: the window shut, a friend's go on (each within its
   * deadline); otherwise the page is closed or in the background, and nothing runs.
   */
  function dropFetches(strangersOnly) {
    for (let k = jobs.length - 1; k >= 0; k--) {
      const j = jobs[k];
      if (strangersOnly && contacts.friend(j.peerId)) continue;
      jobs.splice(k, 1);
      unqueue(j.mark);
      j.settle();
    }
    for (const ctl of running.values()) {
      if (strangersOnly && contacts.friend(ctl.peerId)) continue;
      ctl.ended = true;
      if (ctl.link) {
        try {
          ctl.link.close();
        } catch {
          /* already */
        }
      }
    }
  }
  /** Whether the page's airlock takes this item from `peer` now (nothing from a blocked identity; the airlock's own limits, counting what waits to be fetched; `self` is this item's own place in that queue). */
  async function mayTake(peer, item, self = null) {
    if (contacts.isBlocked(peer.dap_id) || !onReceived) return false;
    if (!Number.isSafeInteger(item.size_bytes) || item.size_bytes > L.FETCH_MAX) return false;
    const others = queued.filter((q) => q !== self);
    if (others.some((q) => q.from === peer.dap_id && q.sha256 === item.sha256)) return false; // already on its way
    if (!accepts) return true;
    const mine = others.filter((q) => q.from === peer.dap_id);
    const pending = { items: mine.length, bytes: mine.reduce((n, q) => n + q.size_bytes, 0), total: others.reduce((n, q) => n + q.size_bytes, 0) };
    try {
      return (await accepts({ peer: Object.assign({}, peer), item: Object.assign({}, item), pending })) === true;
    } catch {
      return false;
    }
  }

  /**
   * One offered item fetched from the agent that offered it, over a secure line of its own and
   * against its one-time capability (dap_share._fetch): SHARE_CONTENT naming the offer's SHA-256 and
   * length, then exactly that many bytes, then the SHA-256 checked; only then is it handed to the
   * airlock (`onReceived`). Gives { item_id, status, reason?, ... } as the agents do.
   */
  async function fetchOne(session, offered, self = null, ctl = null, pressed = false) {
    const item = {};
    for (const k of ["id", "title", "kind", "filename", "size_bytes", "sha256", "summary"]) if (k in offered) item[k] = offered[k];
    const peerId = session.peer.dap_id;
    const failed = (reason) => ({ item_id: item.id, status: "failed", reason });
    if (contacts.isBlocked(peerId)) return failed("blockerad");
    if (!(await mayTake(session.peer, item, self))) return { item_id: item.id, status: "skipped", reason: "airlock" };
    // The whole file within its deadline (60 s and 1 kB/s): one who drips holds nothing for long.
    const deadline = Date.now() + L.FETCH_BASE_MS + Math.ceil(item.size_bytes / 1024) * L.FETCH_MS_PER_KIB;
    let link;
    try {
      link = await openLink({ relay: door, dap_id: peerId, public_key: session.peer.public_key, identity, timeoutMs: 20000, WebSocketImpl });
    } catch (e) {
      return failed(String((e && e.message) || e));
    }
    if (ctl) {
      if (ctl.ended) {
        link.close();
        return failed("stoppad");
      }
      ctl.link = link;
    }
    let bytes;
    try {
      link.send(JSON.stringify({ transfer: 1, token: offered.capability.token }));
      const head = parseReply(await link.read(L.READ_MS));
      if (!head || head.status !== "SHARE_CONTENT") return failed(head ? String(head.status) + (head.reason ? " " + String(head.reason) : "") : "no header");
      if (head.sha256 !== item.sha256 || head.size_bytes !== item.size_bytes) return failed("content header differs from the offer");
      bytes = new Uint8Array(item.size_bytes);
      let total = 0;
      const h = sha256.create();
      while (total < item.size_bytes) {
        const left = deadline - Date.now();
        if (left <= 0) return failed("too slow: the file did not come in time");
        const c = await link.readBytes(Math.min(L.TRANSFER_CHUNK_MS, left));
        if (ctl && ctl.ended) return failed("stoppad");
        if (c === null) return failed("connection ended mid-transfer");
        if (total + c.length > item.size_bytes) return failed("more bytes than offered");
        bytes.set(c, total);
        h.update(c);
        total += c.length;
      }
      if (toHex(h.digest()) !== item.sha256) return failed("sha256 mismatch: content refused");
    } catch (e) {
      return failed(String((e && e.message) || e));
    } finally {
      link.close();
      if (ctl) ctl.link = null;
    }
    if (ctl && ctl.ended) return failed("stoppad");
    try {
      // `pressed`: the owner chose it (Hämta); a limit then never pauses the friend (honest-M1).
      const r = await onReceived({ peer: Object.assign({}, session.peer), item, bytes, session: Object.assign({}, session), pressed });
      if (isObject(r) && r.skipped) return { item_id: item.id, status: "skipped", reason: String(r.why || "airlock") };
      tell({ event: "received", from: peerId, item_id: item.id });
      return Object.assign({ item_id: item.id, status: "received" }, isObject(r) ? r : {});
    } catch (e) {
      return failed(String((e && e.message) || e));
    }
  }

  /**
   * Fetch what the owner chose from a peer's shelf (all of it when `ids` is null): the capabilities
   * of the last meeting, a meeting made again when that session is (nearly) over (dap_share.fetch_from).
   * A shelf a deputy's grant gave is fetched from that deputy (`atDeputy`'s `fetch`).
   */
  async function fetchFrom(dapId, ids = null) {
    let shelf = shelves.get(dapId);
    if (!shelf || shelf.stale || (shelf.expires !== null && shelf.expires - 20000 <= now())) {
      await meet({ dap_id: dapId, browse: true });
      shelf = shelves.get(dapId);
    }
    if (!shelf) throw linkError("gone", "nothing to fetch from");
    if (shelf.via === "deputy" && typeof shelf.fetch === "function") return shelf.fetch(ids);
    const results = [];
    const want = ids === null ? shelf.items.map((i) => i.id) : ids.map(String).slice(0, L.MAX_OFFER);
    const session = { id: shelf.session_id, peer: shelf.peer };
    for (const id of want) {
      const offered = shelf.items.find((i) => i.id === id);
      if (!offered) {
        results.push({ item_id: id, status: "failed", reason: "finns inte kvar hos vännen" });
        continue;
      }
      if (shelf.done[id]) {
        results.push(shelf.done[id]);
        continue;
      }
      const r = await fetchOne(session, offered, null, null, true);
      if (r.status === "failed") {
        // Its one-time capability may be spent: the next *Hämta* looks again (the friend's agent, or their deputy when it is gone).
        shelf.items = shelf.items.filter((i) => i.id !== id);
        shelf.stale = true;
      } else shelf.done[id] = r;
      results.push(r);
    }
    return { dap_id: dapId, results, shelf: shelfView(dapId) };
  }

  const known = (peer) => !!contacts.friend(peer.dap_id);

  /**
   * Serve one channel as the responder (dap_share._serve_inner): line after line until it ends or
   * a reply refuses. Room is kept for friends: strangers share STRANGERS_MAX lines in progress, and
   * one stranger key at most STRANGER_LINES of them.
   */
  async function serveLink(link, firstBy = null, came = null) {
    let stranger = null;
    let first = true;
    try {
      for (;;) {
        // A line that came in on a registration ends with it: once the window is shut, nothing is answered (§11.3).
        if (came && came.closed) return;
        const left = first && firstBy !== null ? firstBy - now() : L.LINE_MS;
        if (left <= 0) return;
        let line;
        try {
          line = await link.read(left);
        } catch {
          return;
        }
        if (first) {
          if (firstBy !== null) waiting--;
          firstBy = null;
        }
        if (line === null) return;
        if (came && came.closed) return;
        let obj;
        try {
          obj = JSON.parse(line);
        } catch {
          return;
        }
        if (!isObject(obj)) return;
        if (first && obj.transfer !== 1 && !known(link.peer)) {
          const who = link.peer.dap_id;
          let all = 0;
          for (const n of strangers.values()) all += n;
          if ((strangers.get(who) || 0) < L.STRANGER_LINES && all < L.STRANGERS_MAX) {
            strangers.set(who, (strangers.get(who) || 0) + 1);
            stranger = who;
          } else {
            link.send(JSON.stringify({ status: "REJECTED", reason: "busy: too many meetings at once, try again in a moment" }));
            return;
          }
        }
        if (obj.transfer === 1) return await transfer(link, obj);
        // A tablet that pairs (docs/REMOTE.md §2, docs/CLOUD.md §11.6) is answered by the owner's
        // page's pairing (`ownerHello`, while one waits), never by the agent; without one, unknown.
        if (first && obj.type === "OWNER_HELLO") {
          if (ownerHello) {
            try {
              if (await ownerHello(link, line)) return;
            } catch {
              return;
            }
          }
          link.send(JSON.stringify({ type: "OWNER_NO", v: 1, reason: "unknown" }));
          return;
        }
        first = false;
        const reply = await handle(link.peer, line);
        link.send(JSON.stringify(reply));
        if (reply.status === "REJECTED") return;
      }
    } catch (e) {
      tell({ event: "error", from: link.peer && link.peer.dap_id, reason: String((e && e.message) || e) });
    } finally {
      if (firstBy !== null) waiting--;
      if (stranger !== null) {
        const n = (strangers.get(stranger) || 1) - 1;
        if (n > 0) strangers.set(stranger, n);
        else strangers.delete(stranger);
      }
      link.close();
    }
  }

  /** A channel the relay handed the page: a new WebSocket that accepts it, then the responder's line. */
  const served = new Set(); // the lines the relay handed the page, while they are open
  async function incoming(channel, came) {
    if (waiting >= L.WAITING_MAX || !came || came.closed) return; // the knock is left unanswered: the relay refuses it in its own time
    waiting++;
    const firstBy = now() + L.FIRST_LINE_MS;
    let link;
    try {
      link = await openLink({ relay: door, accept: channel, dap_id: null, identity, timeoutMs: L.FIRST_LINE_MS, WebSocketImpl });
    } catch {
      waiting--;
      return;
    }
    if (came.closed) {
      waiting--;
      link.close();
      return;
    }
    served.add(link);
    try {
      await serveLink(link, firstBy, came);
    } finally {
      served.delete(link);
    }
  }
  /** Every line the relay handed the page is closed: the window is shut (§11.3); the page's own meetings go on. */
  function closeServed() {
    for (const l of [...served]) {
      served.delete(l);
      try {
        l.close();
      } catch {
        /* already */
      }
    }
  }

  /**
   * The meeting window's registration (docs/CLOUD.md §11.3): the page registers with the relay as
   * the owner's dap_id, and every knock for the owner reaches it until `close()`. Gives
   * { close(), closed, onClose(fn) }.
   */
  async function listen() {
    if (registration && !registration.closed) return registration;
    if (typeof door !== "string" || !door) throw linkError("bad-input", "the relay's door for web pages");
    let r = null;
    const early = [];
    r = await listenRelay({ relay: door, identity, WebSocketImpl, onIncoming: (channel) => (r ? void incoming(channel, r) : early.push(channel)), onLine: (msg) => onRelayLine(msg) });
    registration = r;
    for (const c of early.splice(0)) void incoming(c, r);
    listedNow = false;
    tell({ event: "registered", directory: r.directory, deputies: r.deputies });
    r.onClose(() => {
      if (registration === r) registration = null;
      closeServed();
      listedNow = false;
      for (const w of searches.values()) w(null);
      searches.clear();
      tell({ event: "unregistered" });
    });
    syncListing();
    return r;
  }

  /* ---- the directory (docs/SHARE-DRAFT.md §4b-1, §6.2; dap_share.RelayLink): listed only while registered (§11.3) ---- */

  let listedNow = false; // the relay said `listed` on this registration
  const searches = new Map(); // id -> resolve
  function onRelayLine(msg) {
    if (msg.relay === "listed" || msg.relay === "unlisted") {
      listedNow = msg.relay === "listed";
      tell({ event: "directory", listed: listedNow });
    } else if (msg.relay === "directory" && typeof msg.id === "string" && searches.has(msg.id)) {
      const w = searches.get(msg.id);
      searches.delete(msg.id);
      w(msg);
    }
  }
  /** What the owner chose, told to the relay: in the directory under the owner's name, or not. Never a line to a relay that did not say `directory`. */
  function syncListing() {
    const r = registration;
    if (!r || r.closed || !r.directory) return;
    let want = false;
    try {
      want = listed() === true;
    } catch {
      want = false;
    }
    try {
      if (want) r.send({ relay: "list", display_name: myName() });
      else if (listedNow) r.send({ relay: "unlist" });
    } catch {
      /* the registration is going: the next one tells the relay again */
    }
  }
  /** People in the relay's directory, while registered: { entries: [{ dap_id, display_name }], total }, the names cleaned (the relay is not trusted with what the screen shows). */
  async function find(query = "") {
    const r = registration;
    if (!r || r.closed) throw linkError("closed", "inte ansluten till reläet just nu");
    if (!r.directory) throw linkError("relay-refused", "det här reläet har ingen katalog");
    const id = randomHex(8);
    const reply = await new Promise((resolve) => {
      const timer = setTimeout(() => {
        searches.delete(id);
        resolve(undefined);
      }, L.SEARCH_MS);
      searches.set(id, (m) => {
        clearTimeout(timer);
        resolve(m);
      });
      try {
        r.send({ relay: "directory", id, query: [...String(query || "")].slice(0, 64).join("") });
      } catch {
        clearTimeout(timer);
        searches.delete(id);
        resolve(null);
      }
    });
    if (reply === undefined) throw linkError("timeout", "reläet svarade inte");
    if (reply === null) throw linkError("closed", "inte ansluten till reläet just nu");
    if (reply.error) throw linkError("relay-refused", String(reply.error));
    const entries = (Array.isArray(reply.entries) ? reply.entries : [])
      .slice(0, 100)
      .filter((e) => isObject(e) && typeof e.dap_id === "string" && DAP_ID_PATTERN.test(e.dap_id) && typeof e.display_name === "string")
      .map((e) => ({ dap_id: e.dap_id, display_name: cleanName(e.display_name, 64, e.dap_id) }));
    for (const e of entries) e.relation = contacts.isBlocked(e.dap_id) ? "blocked" : contacts.friend(e.dap_id) ? "friend" : contacts.asked().has(e.dap_id) ? "asked" : contacts.requests().some((x) => x.dap_id === e.dap_id) ? "asks_you" : null;
    return { entries, total: Number.isSafeInteger(reply.total) ? reply.total : entries.length };
  }

  /**
   * The code shown in person (dap_share.create_proximity_token): one use, five minutes. A page is
   * reached through the relay only, so its code names no host and no port of its own.
   */
  function proximityToken({ ttlMs = L.PROXIMITY_TTL_MS } = {}) {
    const token = randomHex(32);
    const t = Math.min(ttlMs, L.PROXIMITY_TTL_MS);
    proximityTokens.set(token, now() + t);
    for (const [k, exp] of proximityTokens) if (exp <= now()) proximityTokens.delete(k);
    const qr = { dap_id: identity.dap_id, host: null, port: null, token, expires_at: iso(now() + t) };
    const r = typeof relay === "function" ? relay() : relay;
    if (r && typeof r.host === "string" && Number.isInteger(r.port)) qr.relay = { host: r.host, port: r.port };
    return qr;
  }

  /* ---- the initiator (dap_share.meet) ---- */

  /**
   * Meet another agent through the relay: `qr` (their code, scanned in person), or `dap_id` with a
   * `code`, a `context` or `friendRequest`. `announce`: the owner just said yes to their request;
   * the hello says so at once. The peer must prove the dap_id asked for. What it offers that is on
   * its live folder is kept on its shelf (`shelf(dap_id)`, fetched by `fetchFrom`); the rest is
   * fetched at once into the page's airlock (`onReceived`), as `meet` does; with `browse` nothing
   * is fetched (*Se mapp*). A friend, somebody asked or somebody who asked is knocked for with
   * `deputy` on a relay that holds deputies, never with a code, a context or a scanned code
   * (§6.2): when the knock reaches the other owner's deputy, `atDeputy` does the meeting there.
   * Gives what happened.
   */
  const meetsBy = new Map(); // dap_id -> the end of the meetings with it on their way: one at a time with each
  async function meet(args = {}) {
    const peerId = args && args.qr ? args.qr.dap_id : args && args.dap_id;
    if (typeof peerId !== "string") return meetNow(args);
    // One meeting at a time with each agent: a friend request asked again (agent-friends.js) never
    // runs beside the owner's own meeting with the same person, as two lines to one agent.
    const prev = meetsBy.get(peerId) || Promise.resolve();
    let done;
    const gate = new Promise((r) => (done = r));
    const mine = prev.then(() => gate);
    meetsBy.set(peerId, mine);
    await prev;
    try {
      return await meetNow(args);
    } finally {
      done();
      if (meetsBy.get(peerId) === mine) meetsBy.delete(peerId);
    }
  }
  async function meetNow({ qr = null, dap_id = null, code = null, context = null, friendRequest = false, announce = false, browse = false, timeoutMs = 20000, succession = null } = {}) {
    const peerId = qr ? qr.dap_id : dap_id;
    if (typeof peerId !== "string" || !DAP_ID_PATTERN.test(peerId)) throw linkError("bad-input", "the other's address (dap:crypto:…)");
    if (peerId === identity.dap_id) throw linkError("bad-input", "det där är du själv");
    if (contacts.isBlocked(peerId)) throw linkError("blocked", "du har blockerat den personen; häv blockeringen under Vänner först");
    if (qr && !(typeof qr.token === "string" && RE_HEX64.test(qr.token))) throw linkError("bad-input", "the code carries no token");
    if (code !== null && !(typeof code === "string" && points(code) >= 6 && points(code) <= 64)) throw linkError("bad-input", "a code is 6 to 64 characters");
    if (context !== null && !(typeof context === "string" && RE_CONTEXT.test(context))) throw linkError("bad-input", "bad context");
    if (friendRequest) await contacts.markAsked(peerId);
    let viaDeputy = false;
    try {
      viaDeputy = !qr && !code && !context && !!atDeputy && deputies() === true && qualifies(peerId);
    } catch {
      viaDeputy = false;
    }
    const link = await openLink({ relay: door, dap_id: peerId, identity, timeoutMs, WebSocketImpl, deputy: viaDeputy, orDeputy: viaDeputy });
    if (link.viaDeputy) {
      try {
        const asking = !contacts.friend(peerId) && contacts.asked().has(peerId);
        return await atDeputy({ link, dap_id: peerId, asking, announce });
      } finally {
        link.close();
      }
    }
    try {
      const peer = link.peer;
      const hello = { display_name: myName(), share_port: sharePort };
      if (context) hello.context = context;
      if (qr) hello.proximity_token = qr.token;
      if (code) hello.code = code;
      // A friend request rides in the hello (§4b). Once asked, it is asked again at every meeting
      // until the answer is "accepted": that is how the asker learns the owner said yes.
      const asking = !contacts.friend(peer.dap_id) && contacts.asked().has(peer.dap_id);
      if (asking || (announce && contacts.friend(peer.dap_id))) hello.friend_request = true;
      link.send(JSON.stringify(await envelope("SHARE_HELLO", hello)));
      const reply = parseReply(await link.read(L.READ_MS));
      if (!reply || reply.status !== "SHARE_SESSION" || typeof reply.session_id !== "string" || !RE_HEX64.test(reply.session_id)) {
        throw linkError("declined", "mötet avböjdes: " + (reply ? String(reply.status) + (reply.reason ? " " + String(reply.reason) : "") : "anslutningen stängdes"));
      }
      const theirName = cleanName(reply.display_name, 64, "");
      const friendAnswer = typeof reply.friend_request === "string" ? reply.friend_request : null;
      if (asking) await proved(peer);
      if (asking && friendAnswer === "accepted" && contacts.friend(peer.dap_id)) {
        /* made friends meanwhile (their "accepted" came on a line of its own): nothing to add again */
      } else if (asking && friendAnswer === "accepted") {
        await contacts.addFriend(peer.dap_id, theirName, peer.public_key);
        tell({ event: "friend_added", dap_id: peer.dap_id, display_name: theirName });
      } else if (asking && theirName) await contacts.markAsked(peer.dap_id, theirName);
      const session = openSession(peer, theirName, !!qr, context, code, reply.session_id);
      const theirs = (Array.isArray(reply.offer) ? reply.offer : []).slice(0, L.MAX_OFFER).filter((o) => validItem(o));
      const marks = (key) => new Set(Array.isArray(reply[key]) ? reply[key].filter((x) => typeof x === "string") : []);
      const liveIds = marks("live");
      // What is on their live folder waits on the shelf for the owner to choose; with `browse` all of it does.
      const waiting = theirs.filter((o) => browse || liveIds.has(o.id) || !onReceived);
      shelves.delete(peer.dap_id);
      shelves.set(peer.dap_id, { session_id: session.id, peer: Object.assign({}, session.peer), display_name: theirName, items: waiting, live: [...liveIds], picked: [...marks("picked")], at: now(), expires: session.expires, done: {}, via: "relay" });
      sweep();
      const mine = await offerFor(session, false);
      link.send(JSON.stringify(await envelope("SHARE_OFFER", { session_id: session.id, items: mine.items })));
      const ack = parseReply(await link.read(L.READ_MS)) || {};
      // Cards (§6.1): theirs from the reply, ours after the offer, judged after the reply (a request
      // just accepted counts); never to an agent that did not say `card_ok`.
      await proved(peer);
      let cardSent = false;
      let cardKept = null;
      if (cards && qualifies(peer.dap_id)) {
        if (typeof reply.card === "string" && (await takeCard(peer, reply.card))) tell({ event: "card", from: peer.dap_id });
        const card = myCard();
        if (reply.card_ok === true && card) {
          link.send(JSON.stringify(await envelope("SHARE_CARD", { session_id: session.id, card: toBase64(card) })));
          const r = parseReply(await link.read(L.READ_MS));
          cardSent = true;
          cardKept = r && r.status === "SHARE_CARD_OK" ? r.kept === true : null;
        }
      }
      // A new address handing a friend its succession (§11.8): { old, succession, card, old_card },
      // only to an agent that said `succession_ok`; given here, or by `handOn(peer)` (a page that
      // took over hands it to every friend it meets).
      let successionAsked = null;
      let handing = isObject(succession) ? succession : null;
      if (!handing && typeof handOn === "function") {
        try {
          handing = handOn(peer.dap_id) || null;
        } catch {
          handing = null;
        }
      }
      if (isObject(handing) && typeof handing.old === "string" && typeof handing.succession === "string" && reply.succession_ok === true) {
        const body = { session_id: session.id, old: handing.old, succession: handing.succession };
        if (typeof handing.card === "string") body.card = handing.card;
        if (typeof handing.old_card === "string") body.old_card = handing.old_card;
        link.send(JSON.stringify(await envelope("SHARE_SUCCESSION", body)));
        const r = parseReply(await link.read(L.READ_MS));
        successionAsked = r && r.status === "SHARE_SUCCESSION_OK" ? r.asked === true : null;
      }
      link.close();
      // What is not waiting on the shelf is fetched now, each over a line of its own (dap_share.meet).
      const received = [];
      for (const o of theirs) if (waiting.indexOf(o) === -1) received.push(await fetchOne(session, o));
      return {
        session_id: session.id,
        peer: { dap_id: peer.dap_id, public_key: peer.public_key, display_name: theirName },
        lane: session.lane,
        proximity: session.proximity,
        via: "relay",
        offered: mine.items.map((i) => i.id),
        accepted: Array.isArray(ack.accepted) ? ack.accepted.filter((x) => typeof x === "string") : [],
        received,
        friend_request: asking ? friendAnswer : null,
        shelf: waiting.map((i) => ({ id: i.id, title: i.title, kind: i.kind, filename: i.filename, size_bytes: i.size_bytes })),
        card_sent: cardSent,
        card_kept: cardKept,
        succession_asked: successionAsked,
      };
    } finally {
      link.close();
    }
  }

  /** A shelf for the screen: names and sizes, never content (dap_share.shelf_view). */
  function shelfView(id) {
    const s = shelves.get(id);
    if (!s) return null;
    const v = { dap_id: id, display_name: s.display_name, items: s.items.map((i) => ({ id: i.id, title: i.title, kind: i.kind, filename: i.filename, size_bytes: i.size_bytes, live: s.live.indexOf(i.id) !== -1, picked: s.picked.indexOf(i.id) !== -1, result: s.done[i.id] || null })), live: s.live, picked: s.picked, at: s.at };
    if (s.via === "deputy") Object.assign(v, { via: "deputy", as_of: s.as_of || null, left_out: s.left_out || 0 });
    return v;
  }
  /** A shelf a deputy's grant gave (agent-friends.js): `fetch(ids)` fetches from that deputy. */
  function setShelf(id, shelf) {
    shelves.delete(id);
    shelves.set(id, Object.assign({ done: {}, live: [], picked: [], at: now(), expires: null }, shelf));
    sweep();
  }

  return {
    LIMITS: L,
    get dap_id() {
      return identity.dap_id;
    },
    get registered() {
      return !!(registration && !registration.closed);
    },
    handle,
    serveLink,
    listen,
    proximityToken,
    meet,
    /** What a peer held out at the last meeting: names and sizes, never content. */
    shelf: shelfView,
    /** The shelf itself, with what fetching it needs (the items as offered or granted): for agent-friends.js only, never for the screen. */
    shelfRaw: (id) => shelves.get(id) || null,
    setShelf,
    fetchFrom,
    fetchOne,
    find,
    syncListing,
    get listed() {
      return listedNow;
    },
    get directory() {
      return !!(registration && !registration.closed && registration.directory);
    },
    get deputies() {
      return !!(registration && !registration.closed && registration.deputies);
    },
    /** Fetches that an offer started and that have not ended yet. */
    idle: () => Promise.all([...inflight]),
    session: (id) => {
      const s = sessions.get(id);
      return s ? Object.assign({}, s, { peer: Object.assign({}, s.peer) }) : null;
    },
    /** End the meeting window: the registration let go, so that knocks reach the deputy (§11.3). */
    close() {
      if (registration) registration.close();
      registration = null;
      closeServed();
      dropFetches(true); // what strangers offered goes with the window; a friend's offer is fetched still
    },
    /** The page is closed or in the background: nothing more is fetched of what was offered (§11.3). */
    stopFetches() {
      dropFetches(false);
    },
    /** Whether a meeting with `dapId` is on its way (agent-friends.js asks no friend request again meanwhile). */
    meeting: (dapId) => meetsBy.has(dapId),
    /**
     * The owner blocked `dapId`, or it is no friend any more (dap_share.block): its sessions, its
     * shelf and every capability handed to it go in the same step, so that nothing more of what it
     * was offered leaves the page.
     */
    forget(dapId) {
      sessions.delete(dapId);
      shelves.delete(dapId);
      for (const [k, c] of capabilities) if (c.peer === dapId) capabilities.delete(k);
    },
  };
}

function parseReply(line) {
  if (typeof line !== "string") return null;
  try {
    const v = JSON.parse(line);
    return isObject(v) ? v : null;
  } catch {
    return null;
  }
}
