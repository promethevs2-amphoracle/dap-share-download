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
 *   given nothing. The project control items first, then shares, then the projects' files (at
 *   most PROJECT_GRANT_MAX project items in all), then the live folder; a blob is given once (the
 *   first item that names it). A project item is given only when the owner key alone wrote it.
 *
 * Projects through the cloud (docs/AGENTS.md §3.4, build step 5): the exact shapes of the manifest
 * entries with place "project", the grant's project items, the state's `projects` rows and the
 * project decisions are THE TABLE OF STEP 5 in docs/AGENTS.md §3.4; this module and
 * clients/python/dap_cloud.py hold them, test/vectors/cloud-grants.json holds both to them.
 *
 *   projectPathClass(path)              "control" | "template" | "brief" | "reports" | "notes" | "work" | null
 *   projectRealKind(kind, path)         the kind a project item travels with (PROGRAM when a part of the path promises to run things)
 *   stateProjects(rows)                 Map(local id -> row): the state's `projects` as a reader takes them
 *   readProjectItem(obj, { parseTime, checkLengths })
 *                                       a friend's project item (kind PROJECT), a clean copy, or null
 *   projectItemOutcome(item, row, level, ownKey, colour, executable, overLimit, now, { parseTime })
 *                                       "control" | "round" | "drop" | "late" | letIn's answer
 *   projectUsage(list), projectFits(usage, project, add)
 *                                       PROJECT_MAX and PROJECTS_TOTAL_MAX (§3.9)
 *
 * The time functions are handed in (src/share/seal.js's or src/share/web/seal.js's, which are
 * the same); the imports are the airlock's programName (src/share/web/airlock.js) and levels.js's
 * letIn, which import nothing, so this module runs in the page and in Node alike. It is in
 * /remote/ (scripts/build-remote.py) since step 3a-5, for the page as a device.
 */

import { programName } from "./airlock.js";
import { letIn } from "./levels.js";

export const GRANT_KINDS = Object.freeze(["DOCUMENT", "IMAGE", "VIDEO", "AUDIO", "ARCHIVE", "CONTACT_CARD", "LINK"]);
export const GRANT_PLACES = Object.freeze(["share", "library", "project"]);
export const GRANT_ITEMS_MAX = 100;
const MiB = 1024 * 1024;
export const PROJECT_KIND = "PROJECT"; // the grant kind of every project item: no older reader knows it
export const PROJECT_REAL_KINDS = Object.freeze([...GRANT_KINDS, "PROGRAM"]); // `real_kind`; PROGRAM only in place "project"
export const PROJECT_STATES = Object.freeze(["draft", "sent", "starting", "started", "paused", "done", "ended", "stopped", "declined"]);
export const PROJECT_FILES_GIVEN = Object.freeze(["sent", "starting", "started"]); // and only before the deadline
export const PROJECT_CONTROL_GIVEN = Object.freeze(["sent", "starting", "started", "paused", "done", "ended"]);
export const PROJECT_FINAL = Object.freeze(["stopped", "declined"]); // the control item until `keep`
export const PROJECT_GRANT_MAX = 60; // grant slots per friend for project items (§3.4)
export const PROJECT_NOTES_OFFERED = 7; // the newest day logs a side offers through the cloud
export const PROJECT_MAX = 200 * MiB; // current files of one project, one side (§3.9)
export const PROJECTS_TOTAL_MAX = 400 * MiB; // every project of one owner together (§3.9)
export const PROJECT_DAYS = 30; // an extension moves a deadline at most this far past the old one
export const PROJECT_GRACE_MS = 10 * 60 * 1000; // a friend version after deadline + this is not taken in (§5.4)
export const STATE_PROJECTS_MAX = 64; // rows of the state's `projects` a reader reads
export const PROJECT_ROW_MEMBERS = Object.freeze(["id", "wire", "friend", "state", "deadline", "serial", "paused_by", "round", "round_hash", "round_from", "start", "agreed", "change", "keep"]);
const PROJECT_PATH_MAX = 400; // code points
const HELD_SUFFIX = ".dap-held";
const RE_PROJECT_REPORTS = /^REPORTS-[0-9a-f]{8}\.md$/;
const RE_PROJECT_NOTES = /^notes\/[0-9a-f]{8}-[0-9]{4}-[0-9]{2}-[0-9]{2}\.md$/;
const RE_ITEM_ID = /^[A-Za-z0-9_-]{1,64}$/; // dap_share.RE_ID
const RE_FILE_NAME = /^(?!\.{1,2}$)[^/\\\x00]+$/; // dap_share.RE_FILENAME, with its 128 counted in code points below
const RE_DAP_ID = /^dap:crypto:[0-9a-f]{16}$/;

const RE_HEX16 = /^[0-9a-f]{16}$/;
const RE_HEX64 = /^[0-9a-f]{64}$/;
const isHex64 = (value) => typeof value === "string" && RE_HEX64.test(value);
const isCount = (value) => Number.isSafeInteger(value) && value >= 0;
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const own = (object, name) => Object.prototype.hasOwnProperty.call(object, name);
const num = (value) => (Number.isSafeInteger(value) ? value : -1); // a time past 2^53 - 1 is none, as in the reference
const textCompare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const hex64OrNull = (v) => v === null || isHex64(v);
const isHex16 = (v) => typeof v === "string" && RE_HEX16.test(v);

/** No half of a surrogate pair (dap_cloud._text_ok). */
function textOk(s) {
  if (typeof s !== "string") return false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = i + 1 < s.length ? s.charCodeAt(i + 1) : 0;
      if (d < 0xdc00 || d > 0xdfff) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}
const points = (s) => [...s].length;

function timeOk(v, parseTime) {
  try {
    parseTime(v);
    return true;
  } catch {
    return false;
  }
}

/** One part of a work path: a file name, not hidden, not a held program's disk name, no control character, no space at either end. */
function partOk(part) {
  if (!RE_FILE_NAME.test(part) || points(part) > 128 || part.startsWith(".") || part.endsWith(HELD_SUFFIX)) return false;
  for (let i = 0; i < part.length; i++) {
    const c = part.charCodeAt(i);
    if (c < 0x20 || c === 0x7f) return false;
  }
  return part[0] !== " " && part[part.length - 1] !== " ";
}

/** Which slot of §3.4 a project path takes (dap_cloud.project_path_class). */
export function projectPathClass(path) {
  if (typeof path !== "string" || !textOk(path) || points(path) < 1 || points(path) > PROJECT_PATH_MAX) return null;
  if (path === ".dap/control") return "control";
  if (path === ".dap/project.json") return "template";
  if (path === "BRIEF.md") return "brief";
  if (RE_PROJECT_REPORTS.test(path)) return "reports";
  if (RE_PROJECT_NOTES.test(path)) return "notes";
  const parts = path.split("/");
  if ((parts[0] === "files" || parts[0] === "results") && parts.length >= 2 && parts.length <= 3 && parts.slice(1).every(partOk)) return "work";
  return null;
}

/** The kind a project item travels with: PROGRAM when any part of its path promises to run things; null for a kind not in PROJECT_REAL_KINDS. */
export function projectRealKind(kind, path) {
  if (!PROJECT_REAL_KINDS.includes(kind)) return null;
  return path.split("/").some((p) => programName(p)) ? "PROGRAM" : kind;
}

/** A row of the state's `projects`, a clean copy in PROJECT_ROW_MEMBERS' order, or null (dap_cloud._project_row). */
function projectRow(r, parseTime) {
  if (!isObject(r)) return null;
  const g = (k) => (own(r, k) && r[k] !== undefined ? r[k] : null);
  const serial = Number.isSafeInteger(g("serial")) ? g("serial") : null;
  const round = Number.isSafeInteger(g("round")) ? g("round") : null;
  const ok =
    isHex16(g("id")) &&
    isHex16(g("wire")) &&
    typeof g("friend") === "string" &&
    RE_DAP_ID.test(g("friend")) &&
    PROJECT_STATES.includes(g("state")) &&
    timeOk(g("deadline"), parseTime) &&
    serial !== null &&
    serial >= 0 &&
    round !== null &&
    round >= 0 &&
    [null, "me", "friend"].includes(g("paused_by")) &&
    [null, "me", "friend"].includes(g("round_from")) &&
    ["round_hash", "start", "agreed", "change"].every((k) => hex64OrNull(g(k))) &&
    (g("keep") === null || timeOk(g("keep"), parseTime));
  if (!ok) return null;
  const out = {};
  for (const k of PROJECT_ROW_MEMBERS) out[k] = g(k);
  return out;
}

/** The state's `projects` as Map(local id -> row): the first STATE_PROJECTS_MAX rows, each id and each (friend, wire) once. */
export function stateProjects(v, { parseTime }) {
  const out = new Map();
  const wires = new Set();
  for (const r of Array.isArray(v) ? v.slice(0, STATE_PROJECTS_MAX) : []) {
    const row = projectRow(r, parseTime);
    if (row === null || out.has(row.id) || wires.has(`${row.friend} ${row.wire}`)) continue;
    wires.add(`${row.friend} ${row.wire}`);
    out.set(row.id, row);
  }
  return out;
}

function projectEntryOk(e) {
  const cls = projectPathClass(e.path);
  return (
    isHex16(e.project) &&
    cls !== null &&
    e.name === e.path.split("/").pop() &&
    Number.isSafeInteger(e.seq) &&
    e.seq >= 1 &&
    own(e, "base") &&
    hex64OrNull(e.base) &&
    (!own(e, "ai") || e.ai === null || isHex16(e.ai))
  );
}

export function grantItems({ list, authors, state, friend, now, shut = [], card = null, itemsMax = GRANT_ITEMS_MAX }, { parseTime, formatTime }) {
  const theCard = isObject(card) ? card : {};
  const owner = theCard.owner;
  const devices = new Set((Array.isArray(theCard.devices) ? theCard.devices : []).filter((k) => typeof k === "string"));
  const shutSet = new Set((Array.isArray(shut) ? shut : []).filter((k) => typeof k === "string"));
  const friends = state.friends;
  const blocked = state.blocked;
  if (!isObject(friends) || !own(friends, friend) || (Array.isArray(blocked) && blocked.includes(friend))) return { items: [], left_out: 0 };

  const vouched = (id, ownerOnly = false) => {
    const keys = isObject(authors) && own(authors, id) ? authors[id] : null;
    if (!Array.isArray(keys) || keys.length === 0) return false;
    return keys.every((k) => typeof k === "string" && (k === owner || (devices.has(k) && !ownerOnly)) && !shutSet.has(k));
  };

  // 1. The entries that may be given.
  const may = new Map();
  const entries = isObject(list) ? list.entries : null;
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!isObject(e) || typeof e.id !== "string" || !RE_HEX16.test(e.id) || may.has(e.id)) continue;
    const place = e.place;
    if (e.removed !== false || !GRANT_PLACES.includes(place)) continue;
    // PROGRAM only in a project; elsewhere the kinds of dap_share.KINDS.
    if (!(place === "project" ? PROJECT_REAL_KINDS : GRANT_KINDS).includes(e.kind)) continue;
    if (typeof e.title !== "string" || e.title === "") continue;
    // Every member the item copies, as an entry has it (§5.4): so a grant never leaves out what
    // Python's would write as null.
    if (typeof e.name !== "string" || e.name === "" || !isCount(e.size_bytes) || !isCount(e.blob_bytes)) continue;
    if (place !== "project" && programName(e.name)) continue; // a name that promises to run things is given to nobody (AIRLOCK_RULES 4's review)
    if (place === "project" && !projectEntryOk(e)) continue; // in a project it travels as PROGRAM instead (projectRealKind)
    if (!isHex64(e.sha256) || !isHex64(e.blob) || !isHex64(e.key)) continue;
    // A project's items are written by the computer alone, under the owner key (THE TABLE OF STEP 5):
    // a version a device wrote is never given (choice H; dap_cloud.grant_items).
    if (!vouched(e.id, place === "project")) continue;
    may.set(e.id, e);
  }

  const found = [];
  const blobs = new Set();
  let cut = 0;
  const push = (out) => {
    if (blobs.has(out.blob)) return false;
    blobs.add(out.blob);
    found.push(out);
    return true;
  };
  const item = (e, id, title, summary, until, live, picked) => {
    const out = { id, title, kind: e.kind, filename: e.name, size_bytes: e.size_bytes, sha256: e.sha256 };
    if (summary !== null) out.summary = summary;
    if (until !== null) out.until = until;
    Object.assign(out, { blob: e.blob, blob_bytes: e.blob_bytes, key: e.key, live, picked });
    return out;
  };
  const projectItem = (e, row, until) => {
    const out = item(e, `p-${row.wire}-${e.id}`, e.title, null, until, false, false);
    out.kind = PROJECT_KIND;
    out.filename = `${e.sha256.slice(0, 16)}.dap`;
    return Object.assign(out, { project: row.wire, path: e.path, real_kind: projectRealKind(e.kind, e.path), seq: e.seq, base: e.base, ai: own(e, "ai") ? e.ai : null });
  };
  // 2. The control items first (docs/AGENTS.md §3.4): a Pause or Stop reaches the friend through
  // them, so neither shares nor the live folder ever push one out.
  const rows = [...stateProjects(state.projects, { parseTime }).values()].filter((r) => r.friend === friend).sort((a, b) => textCompare(a.id, b.id));
  const held = new Map(); // local id -> Map(class -> [entries])
  const paths = new Set();
  for (const e of may.values()) {
    if (e.place !== "project" || paths.has(`${e.project} ${e.path}`)) continue;
    paths.add(`${e.project} ${e.path}`);
    if (!held.has(e.project)) held.set(e.project, new Map());
    const byClass = held.get(e.project);
    const cls = projectPathClass(e.path);
    if (!byClass.has(cls)) byClass.set(cls, []);
    byClass.get(cls).push(e);
  }
  const controls = new Set();
  const files = new Set();
  for (const r of rows) {
    const mine = held.get(r.id) ?? new Map();
    const finalKept = PROJECT_FINAL.includes(r.state) && (r.keep === null || parseTime(r.keep) > now);
    if (mine.has("control") && (PROJECT_CONTROL_GIVEN.includes(r.state) || finalKept) && controls.size < PROJECT_GRANT_MAX) {
      controls.add(r.id);
      push(projectItem(mine.get("control")[0], r, projectControlUntil(r, now, { parseTime, formatTime })));
    }
    const rest = ["template", "brief", "reports", "notes", "work"].some((c) => mine.has(c));
    // Until the deadline and PROJECT_GRACE more (§5.4; dap_cloud.grant_items).
    if (rest && (PROJECT_FILES_GIVEN.includes(r.state) || r.state === "ended") && parseTime(r.deadline) + PROJECT_GRACE_MS > now) files.add(r.id);
  }
  const given = new Set();

  // 3. Then shares: valid now, for friends or naming this friend, the soonest end first.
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
      if (e === undefined || given.has(e.id) || e.place === "project") continue;
      given.add(e.id);
      const title = typeof it.title === "string" && it.title !== "" ? it.title : e.title;
      const summary = typeof it.summary === "string" ? it.summary : null;
      push(item(e, `${id}-${e.id}`, title, summary, formatTime(until), false, e.place === "library"));
    }
  }

  // 4. Then the files of this friend's projects: the slots left of PROJECT_GRANT_MAX split equally
  // (rounded down), then what a project leaves unused given to the others in the same order.
  const each = files.size ? Math.floor((PROJECT_GRANT_MAX - controls.size) / files.size) : 0;
  const lines = [];
  for (const r of rows) {
    if (!files.has(r.id)) continue;
    const mine = held.get(r.id) ?? new Map();
    const day = (e) => e.path.slice(-13, -3);
    const notes = [...(mine.get("notes") ?? [])].sort((a, b) => textCompare(day(b), day(a)) || textCompare(a.id, b.id));
    const work = [...(mine.get("work") ?? [])].sort((a, b) => num(b.modified) - num(a.modified) || textCompare(a.id, b.id));
    const line = ["template", "brief", "reports"].filter((c) => mine.has(c)).map((c) => mine.get(c)[0]).concat(notes.slice(0, PROJECT_NOTES_OFFERED), work);
    lines.push({ r, line, until: formatTime(parseTime(r.deadline) + PROJECT_GRACE_MS), i: 0 });
  }
  let spare = PROJECT_GRANT_MAX - controls.size;
  for (const ln of lines) {
    let n = 0;
    while (ln.i < ln.line.length && n < each) {
      if (push(projectItem(ln.line[ln.i], ln.r, ln.until))) n += 1;
      ln.i += 1;
    }
    spare -= n;
  }
  for (const ln of lines) {
    while (ln.i < ln.line.length && spare > 0) {
      if (push(projectItem(ln.line[ln.i], ln.r, ln.until))) spare -= 1;
      ln.i += 1;
    }
    cut += ln.line.length - ln.i;
  }

  // 5. Then the live folder, the newest first.
  if (state.live === true) {
    const live = [...may.values()].filter((e) => e.place === "share");
    live.sort((a, b) => num(b.modified) - num(a.modified) || textCompare(a.id, b.id));
    for (const e of live) {
      if (given.has(e.id)) continue;
      given.add(e.id);
      push(item(e, e.id, e.title, null, null, true, false));
    }
  }

  // 6. The first itemsMax are the grant's.
  const items = found.slice(0, itemsMax);
  return { items, left_out: found.length - items.length + cut };
}

/**
 * A project item of a friend's grant (kind PROJECT) as a reader that knows projects takes it
 * (dap_cloud.read_project_item): a clean copy, or null. `real_kind` is PROGRAM when any part of
 * the path promises to run things, whatever the item says. An older reader's readItem drops every
 * such item (its kind is not one of KINDS).
 */
/**
 * The `until` of a row's control item in a grant (THE TABLE OF STEP 5), as dap_cloud.project_control_until:
 * in stopped/declined the row's keep; in paused, and in stopped/declined before the computer set keep,
 * the row's deadline and PROJECT_DAYS more (when that is still ahead): a control item with an `until`
 * is the friend's sign that this side narrowed, even where a device signed the grant (docs/AGENTS.md
 * §4.5); else none.
 */
export function projectControlUntil(row, now, { parseTime, formatTime }) {
  if (PROJECT_FINAL.includes(row.state) && row.keep !== null) return formatTime(parseTime(row.keep));
  if (row.state === "paused" || PROJECT_FINAL.includes(row.state)) {
    const until = parseTime(row.deadline) + PROJECT_DAYS * 86400000;
    return until > now ? formatTime(until) : null;
  }
  return null;
}

export function readProjectItem(obj, { parseTime, checkLengths }) {
  if (!isObject(obj) || own(obj, "capability") || own(obj, "summary")) return null;
  const sha = obj.sha256;
  const ok =
    typeof obj.id === "string" &&
    RE_ITEM_ID.test(obj.id) &&
    textOk(obj.title) &&
    points(obj.title) >= 1 &&
    points(obj.title) <= 120 &&
    obj.kind === PROJECT_KIND &&
    isHex64(sha) &&
    obj.filename === `${sha.slice(0, 16)}.dap` &&
    Number.isSafeInteger(obj.size_bytes) &&
    obj.size_bytes >= 0 &&
    obj.size_bytes <= 2 ** 40 &&
    isHex64(obj.blob) &&
    isHex64(obj.key) &&
    Number.isSafeInteger(obj.blob_bytes) &&
    obj.live === false &&
    obj.picked === false &&
    isHex16(obj.project) &&
    projectPathClass(obj.path) !== null &&
    PROJECT_REAL_KINDS.includes(obj.real_kind) &&
    Number.isSafeInteger(obj.seq) &&
    obj.seq >= 1 &&
    own(obj, "base") &&
    hex64OrNull(obj.base) &&
    (!own(obj, "ai") || obj.ai === null || isHex16(obj.ai));
  if (!ok) return null;
  if (own(obj, "until") && !timeOk(obj.until, parseTime)) return null;
  try {
    checkLengths(obj.size_bytes, obj.blob_bytes);
  } catch {
    return null;
  }
  const out = {};
  for (const k of ["id", "title", "kind", "filename", "size_bytes", "sha256"]) out[k] = obj[k];
  if (own(obj, "until")) out.until = obj.until;
  for (const k of ["blob", "blob_bytes", "key", "live", "picked", "project", "path"]) out[k] = obj[k];
  return Object.assign(out, { real_kind: projectRealKind(obj.real_kind, obj.path), seq: obj.seq, base: obj.base, ai: own(obj, "ai") ? obj.ai : null });
}

/**
 * What a reader does with one project item of a friend's grant (dap_cloud.project_item_outcome):
 * "control", "round", "drop", "late", or letIn(level, colour, executable, ownKey, true, overLimit)
 * in a started project before the deadline plus PROJECT_GRACE by this side's clock. There the
 * friend's device counts as the friend at level 3, except for a program (choice H).
 */
export function projectItemOutcome(item, row, level, ownKey, colour, executable, overLimit, now, { parseTime }) {
  if (item.path === ".dap/control") return "control";
  if (row === null || row === undefined || row.state === "sent" || row.state === "starting") return "round";
  if (PROJECT_FINAL.includes(row.state) || row.state === "draft") return "drop";
  if ((row.state !== "started" && row.state !== "ended") || now > parseTime(row.deadline) + PROJECT_GRACE_MS) return "late";
  return letIn(level, colour, executable, ownKey, true, overLimit);
}

/** What the owner's projects hold in the vault (dap_cloud.project_usage): { projects, total, full, total_full }. */
export function projectUsage(list) {
  const per = new Map();
  const entries = isObject(list) && Array.isArray(list.entries) ? list.entries : [];
  for (const e of entries) {
    if (!isObject(e) || e.place !== "project" || e.removed !== false || !isCount(e.size_bytes) || !isHex16(e.project)) continue;
    per.set(e.project, (per.get(e.project) ?? 0) + e.size_bytes);
  }
  const projects = Object.fromEntries([...per].sort((a, b) => textCompare(a[0], b[0])));
  const total = Object.values(projects).reduce((a, b) => a + b, 0);
  return { projects, total, full: Object.keys(projects).filter((k) => projects[k] >= PROJECT_MAX), total_full: total >= PROJECTS_TOTAL_MAX };
}

/** Whether `add` more bytes fit in project `project`: "ok", "project" or "total" (dap_cloud.project_fits). */
export function projectFits(usage, project, add) {
  if ((own(usage.projects, project) ? usage.projects[project] : 0) + add > PROJECT_MAX) return "project";
  if (usage.total + add > PROJECTS_TOTAL_MAX) return "total";
  return "ok";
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
