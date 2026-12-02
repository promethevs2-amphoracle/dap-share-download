/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * What a grant holds for a friend, worked out from the vault alone: the one function of
 * docs/CLOUD.md §10.8, the same as `grant_items` in clients/python/dap_cloud.py. The document is
 * the specification and both must match it; test/vectors/cloud-grants.json (written by
 * scripts/make-grant-vectors.py) holds both to it (clients/python/test_dap_cloud.py and
 * test/cloud-grants.test.js).
 *
 *   grantItems({ list, authors, state, friend, now, shut, card, itemsMax }, { parseTime, formatTime })
 *
 *     list      the manifest's list ({ entries: [...] }, §5.4)
 *     authors   { <entry id>: [<64 hex>, ...] }: the authors of the version of each entry (§10.6)
 *     state     the effective state (§10.9): shares, live, friends, blocked
 *     friend    the friend's dap_id
 *     now       whole milliseconds since 1970
 *     shut      the shut keys (§10.11)
 *     card      { owner: <64 hex>, devices: [<64 hex>] }: the owner key and the devices the newest
 *               card names
 *     itemsMax  GRANT_ITEMS_MAX (100 when not given)
 *
 *   gives { items, left_out }. A friend the state does not hold as a friend, or holds blocked, is
 *   given nothing.
 *
 * The time functions are handed in (src/share/seal.js's or src/share/web/seal.js's, which are
 * the same), so this module imports nothing and runs in the page and in Node alike. It is in
 * /remote/ (scripts/build-remote.py) since step 3a-5, for the page as a device.
 */

export const GRANT_KINDS = Object.freeze(["DOCUMENT", "IMAGE", "VIDEO", "AUDIO", "ARCHIVE", "CONTACT_CARD", "LINK"]);
export const GRANT_PLACES = Object.freeze(["share", "library"]);
export const GRANT_ITEMS_MAX = 100;

const RE_HEX16 = /^[0-9a-f]{16}$/;
const RE_HEX64 = /^[0-9a-f]{64}$/;
const isHex64 = (value) => typeof value === "string" && RE_HEX64.test(value);
const isCount = (value) => Number.isSafeInteger(value) && value >= 0;
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const own = (object, name) => Object.prototype.hasOwnProperty.call(object, name);
const num = (value) => (Number.isSafeInteger(value) ? value : -1); // a time past 2^53 - 1 is none, as in the reference
const textCompare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function grantItems({ list, authors, state, friend, now, shut = [], card = null, itemsMax = GRANT_ITEMS_MAX }, { parseTime, formatTime }) {
  const theCard = isObject(card) ? card : {};
  const owner = theCard.owner;
  const devices = new Set((Array.isArray(theCard.devices) ? theCard.devices : []).filter((k) => typeof k === "string"));
  const shutSet = new Set((Array.isArray(shut) ? shut : []).filter((k) => typeof k === "string"));
  const friends = state.friends;
  const blocked = state.blocked;
  if (!isObject(friends) || !own(friends, friend) || (Array.isArray(blocked) && blocked.includes(friend))) return { items: [], left_out: 0 };

  const vouched = (id) => {
    const keys = isObject(authors) && own(authors, id) ? authors[id] : null;
    if (!Array.isArray(keys) || keys.length === 0) return false;
    return keys.every((k) => typeof k === "string" && (k === owner || devices.has(k)) && !shutSet.has(k));
  };

  // 1. The entries that may be given.
  const may = new Map();
  const entries = isObject(list) ? list.entries : null;
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!isObject(e) || typeof e.id !== "string" || !RE_HEX16.test(e.id) || may.has(e.id)) continue;
    if (e.removed !== false || !GRANT_KINDS.includes(e.kind) || !GRANT_PLACES.includes(e.place)) continue;
    if (typeof e.title !== "string" || e.title === "") continue;
    // Every member the item copies, as an entry has it (§5.4): so a grant never leaves out what
    // Python's would write as null.
    if (typeof e.name !== "string" || e.name === "" || !isCount(e.size_bytes) || !isCount(e.blob_bytes)) continue;
    if (!isHex64(e.sha256) || !isHex64(e.blob) || !isHex64(e.key)) continue;
    if (!vouched(e.id)) continue;
    may.set(e.id, e);
  }

  const found = [];
  const item = (e, id, title, summary, until, live, picked) => {
    const out = { id, title, kind: e.kind, filename: e.name, size_bytes: e.size_bytes, sha256: e.sha256 };
    if (summary !== null) out.summary = summary;
    if (until !== null) out.until = until;
    Object.assign(out, { blob: e.blob, blob_bytes: e.blob_bytes, key: e.key, live, picked });
    return out;
  };
  const given = new Set();

  // 2. Shares first: valid now, for friends or naming this friend, the soonest end first.
  const shares = [];
  for (const sh of Array.isArray(state.shares) ? state.shares : []) {
    if (!isObject(sh) || typeof sh.id !== "string" || !RE_HEX16.test(sh.id)) continue;
    let until;
    try {
      until = parseTime(sh.until);
    } catch {
      continue;
    }
    const to = sh.to;
    if (until <= now || !(to === "friends" || (Array.isArray(to) && to.includes(friend))) || !Array.isArray(sh.items)) continue;
    shares.push([until, sh.id, sh]);
  }
  shares.sort((a, b) => a[0] - b[0] || textCompare(a[1], b[1]));
  for (const [until, id, sh] of shares) {
    for (const it of sh.items) {
      const e = isObject(it) && typeof it.entry === "string" ? may.get(it.entry) : undefined;
      if (e === undefined || given.has(e.id)) continue;
      given.add(e.id);
      const title = typeof it.title === "string" && it.title !== "" ? it.title : e.title;
      const summary = typeof it.summary === "string" ? it.summary : null;
      found.push(item(e, `${id}-${e.id}`, title, summary, formatTime(until), false, e.place === "library"));
    }
  }

  // 3. Then the live folder, the newest first.
  if (state.live === true) {
    const live = [...may.values()].filter((e) => e.place === "share");
    live.sort((a, b) => num(b.modified) - num(a.modified) || textCompare(a.id, b.id));
    for (const e of live) {
      if (given.has(e.id)) continue;
      given.add(e.id);
      found.push(item(e, e.id, e.title, null, null, true, false));
    }
  }

  // 6. The first itemsMax are the grant's.
  const items = found.slice(0, itemsMax);
  return { items, left_out: found.length - items.length };
}

/**
 * The serial of a grant (§5.5, §10.8): nextSerial from the highest grant serial for that friend
 * the signer knows of; after a shut (§10.11) never below now plus SERIAL_AHEAD_MAX (in seconds),
 * above any mark the shut key could have left. `nextSerial` is seal.js's.
 */
export function grantSerial(last, now, afterShut, aheadMax, { nextSerial }) {
  const serial = nextSerial(last, now);
  return afterShut ? Math.max(serial, (now - (now % 1000)) / 1000 + aheadMax) : serial;
}

/**
 * Whether a friend takes a grant by its serial (§5.5, §6.3, 4): a whole number not more than
 * SERIAL_AHEAD_MAX above the friend's clock, and not below the mark of any key still on the card
 * (`allowed`); the same serial only as the same statement (`same`).
 */
export function grantSerialTaken(marks, allowed, serial, same, now, aheadMax) {
  if (!Number.isSafeInteger(serial) || serial < 0 || serial > (now - (now % 1000)) / 1000 + aheadMax) return false;
  const keys = new Set(allowed);
  const left = Object.entries(isObject(marks) ? marks : {}).filter(([k, v]) => keys.has(k) && Number.isSafeInteger(v)).map(([, v]) => v);
  if (!left.length) return true;
  const highest = Math.max(...left);
  return serial > highest || (serial === highest && same);
}
