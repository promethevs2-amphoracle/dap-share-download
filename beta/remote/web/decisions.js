/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * Decisions a device writes (docs/CLOUD.md §10.9) and the shut set (§10.11): the same pure
 * functions as clients/python/dap_cloud.py (`read_decision`, `effective_state`, `decision_plan`,
 * `shut_set`). The document is the specification and both must match it;
 * test/vectors/cloud-decisions.json (written by scripts/make-decision-vectors.py) holds both to it
 * (clients/python/test_dap_cloud.py and test/cloud-decisions.test.js).
 *
 *   readDecision(d, { parseTime })                 the decision as the closed list has it, or null (`kind`)
 *   decisionBytes(d)                               its length as UTF-8 JSON
 *   decisionSubject(d)                             "friend:<dap_id>", "share:<id>", "note:<32 hex>", or null
 *   readDecisionDocument(body, signer)             { device, card, decisions, next, grants } or null (`shape`)
 *   shutSet(deputy, stateShut, seen, stateSerial)  { shut: [keys], seen: { key: serial } }
 *   effectiveState(state, documents, shut, card, { parseTime })
 *                                                  { friends, blocked, asked, shares, discarded, let_in, waiting, pending }
 *   decisionPlan(state, documents, shut, card, stateSerial, subjects, applied, { parseTime })
 *                                                  [{ by, n, kind, do }]
 *   waitingRequests(state, documents, shut, card, rows, now, { parseTime })
 *                                                  { yes, waiting, answered, take, refused, requests, seen }
 *                                                  (part 3b-4, §11.12, 1.5 and 1.8: `waiting_requests`)
 *
 * Build step 5 (docs/AGENTS.md §4.5, THE TABLE OF STEP 5 in §3.4): the project decisions
 * (`project-pause`, `-stop`, `-decline` narrow and act at once; `-resume`, `-start`, `-extend`,
 * `-round`, `-change-answer` widen and wait for the owner key's turn) and `ai-remove` (narrow), and,
 * for a state that has a `projects` list, `projects` and `ai_removed` in effectiveState's answer.
 *
 * The time function is handed in (src/share/seal.js's or src/share/web/seal.js's), so this module
 * imports only ./levels.js and ./grants.js (whose imports import nothing) and runs in the page and in Node alike. It is in /remote/
 * (scripts/build-remote.py) since step 3a-5, for the page as a device. No lookbehind and no RegExp flag
 * an older WebKit lacks (§10.10's port rules).
 */

import { friendLevel } from "./levels.js";
import { PROJECT_DAYS, PROJECT_FINAL, PROJECT_ROW_MEMBERS, stateProjects } from "./grants.js";

export const DECISION_MAX = 16384;
export const DECISION_ITEMS = 40;
export const DECISION_TO_MAX = 50;
export const DECISION_TITLE_CHARS = 120;
export const DECISION_TITLE_BYTES = 240;
export const DECISION_NAME_CHARS = 64;
export const PENDING_WIDE = 32;
export const REFUSED_KEPT = 64;
export const MAX_FRIEND_REQUESTS = 100; // the state's `requests` (§11.12, 1.8): the oldest by `at` leaves first
export const MAX_SEEN = 2000; // the state's `seen`: the oldest leaves first
const REQUEST_MEMBERS = ["dap_id", "key", "display_name", "id", "issued_at", "expires_at", "at", "via", "card"];

// kind -> [narrows, widens or is a record; its members besides n, issued_at, basis and kind]
export const DECISION_KINDS = Object.freeze({
  block: ["narrow", ["dap_id"]],
  unblock: ["wide", ["dap_id"]],
  remove: ["narrow", ["dap_id"]],
  "standing-off": ["narrow", ["dap_id", "paused"]],
  // Levels per friend (docs/AGENTS.md §2.5): a friend's level lowered to 1 or 2, by any device, at
  // once. No `level-up`: raising is the owner key's alone (§2.6). `standing-off` is read as a
  // `level-down` to 1 that also carries the pause mark.
  "level-down": ["narrow", ["dap_id", "level"]],
  unask: ["narrow", ["dap_id"]],
  ask: ["wide", ["dap_id", "display_name"]],
  // From part 3b-4 (§11.12, 1.6): the owner's yes to a request, and a no.
  accept: ["wide", ["dap_id", "key", "display_name"]],
  decline: ["narrow", ["dap_id"]],
  share: ["wide", ["id", "to", "items", "until"]],
  "stop-share": ["narrow", ["id"]],
  "stop-share-for": ["narrow", ["id", "dap_id"]],
  "let-in": ["wide", ["slot", "note", "colour"]],
  discard: ["narrow", ["slot", "note"]],
  shut: ["record", ["key"]],
  // Projects through the cloud (docs/AGENTS.md §4.5, build step 5). `id` is the project's local id.
  "project-pause": ["narrow", ["id"]],
  "project-stop": ["narrow", ["id"]],
  "project-decline": ["narrow", ["id"]],
  "project-resume": ["wide", ["id"]],
  "project-start": ["wide", ["id", "round", "round_hash"]],
  "project-extend": ["wide", ["id", "deadline"]],
  "project-round": ["wide", ["id", "round", "round_hash", "blob"]],
  "project-change-answer": ["wide", ["id", "change_hash", "yes"]],
  "ai-remove": ["narrow", ["conn"]],
});
export const PROJECT_DECISIONS = Object.freeze(Object.keys(DECISION_KINDS).filter((k) => k.startsWith("project-")));
const isProjectKind = (kind) => PROJECT_DECISIONS.includes(kind) || kind === "ai-remove";
const DAY_MS = 24 * 3600 * 1000;

const RE_HEX16 = /^[0-9a-f]{16}$/;
const RE_HEX32 = /^[0-9a-f]{32}$/;
const RE_HEX64 = /^[0-9a-f]{64}$/;
const RE_DAP_ID = /^dap:crypto:[0-9a-f]{16}$/;
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const whole = (v) => (Number.isSafeInteger(v) ? v : null);
const isHex64 = (v) => typeof v === "string" && RE_HEX64.test(v);
const isDapId = (v) => typeof v === "string" && RE_DAP_ID.test(v);
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const codePoints = (s) => [...s].length;
const utf8 = (s) => new TextEncoder().encode(s).length;

/** No half of a surrogate pair: Python and the page would write it differently. */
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
function textsOk(v, depth = 0) {
  if (depth > 8) return false;
  if (typeof v === "string") return textOk(v);
  if (Array.isArray(v)) return v.every((x) => textsOk(x, depth + 1));
  if (isObject(v)) return Object.keys(v).every((k) => textOk(k) && textsOk(v[k], depth + 1));
  return true;
}

export const decisionBytes = (d) => utf8(JSON.stringify(d));

function timeOk(v, parseTime) {
  try {
    parseTime(v);
    return true;
  } catch {
    return false;
  }
}

export function readDecision(d, { parseTime }) {
  if (!isObject(d) || typeof d.kind !== "string" || !own(DECISION_KINDS, d.kind)) return null;
  const [, members] = DECISION_KINDS[d.kind];
  const allowed = new Set(["n", "issued_at", "basis", "kind", ...members]);
  if (Object.keys(d).some((k) => !allowed.has(k)) || ["n", "issued_at", "basis", ...members].some((k) => !own(d, k))) return null;
  const n = whole(d.n);
  const basis = whole(d.basis);
  if (n === null || n < 1 || basis === null || basis < 0 || !timeOk(d.issued_at, parseTime) || !textsOk(d)) return null;
  const kind = d.kind;
  if (members.includes("dap_id") && !isDapId(d.dap_id)) return null;
  if (kind === "standing-off") {
    const p = d.paused;
    if (p !== null && !(isObject(p) && Object.keys(p).length === 2 && own(p, "colour") && own(p, "at") && (p.colour === "red" || p.colour === "yellow") && timeOk(p.at, parseTime))) return null;
  }
  if (kind === "level-down" && d.level !== 1 && d.level !== 2) return null;
  if (kind === "ask" || kind === "accept") {
    if (typeof d.display_name !== "string" || codePoints(d.display_name) < 1 || codePoints(d.display_name) > DECISION_NAME_CHARS) return null;
  }
  if (kind === "accept" && !isHex64(d.key)) return null;
  if (members.includes("id") && !(typeof d.id === "string" && RE_HEX16.test(d.id))) return null;
  if (kind === "share") {
    const { to, items } = d;
    if (!(to === "friends" || (Array.isArray(to) && to.length >= 1 && to.length <= DECISION_TO_MAX && to.every(isDapId) && new Set(to).size === to.length))) return null;
    if (!Array.isArray(items) || items.length < 1 || items.length > DECISION_ITEMS) return null;
    for (const it of items) {
      if (!isObject(it) || Object.keys(it).some((k) => k !== "entry" && k !== "title") || !(typeof it.entry === "string" && RE_HEX16.test(it.entry))) return null;
      if (own(it, "title")) {
        const t = it.title;
        if (typeof t !== "string" || !t || codePoints(t) > DECISION_TITLE_CHARS || utf8(JSON.stringify(t)) - 2 > DECISION_TITLE_BYTES) return null;
      }
    }
    if (!timeOk(d.until, parseTime)) return null;
  }
  if (kind === "let-in" || kind === "discard") {
    if (!(typeof d.slot === "string" && RE_HEX16.test(d.slot) && typeof d.note === "string" && RE_HEX32.test(d.note))) return null;
    if (kind === "let-in" && d.colour !== "green" && d.colour !== "yellow") return null;
  }
  if (kind === "shut" && !isHex64(d.key)) return null;
  if (kind === "project-start" || kind === "project-round") {
    const round = whole(d.round);
    if (round === null || round < 1 || !isHex64(d.round_hash) || (kind === "project-round" && !isHex64(d.blob))) return null;
  }
  if (kind === "project-extend" && !timeOk(d.deadline, parseTime)) return null;
  if (kind === "project-change-answer" && (!isHex64(d.change_hash) || typeof d.yes !== "boolean")) return null;
  if (kind === "ai-remove" && !(typeof d.conn === "string" && RE_HEX16.test(d.conn))) return null;
  if (decisionBytes(d) > DECISION_MAX) return null;
  return d;
}

export function decisionSubject(d) {
  if (d.kind === "let-in" || d.kind === "discard") return `note:${d.note}`;
  if (d.kind === "share" || d.kind === "stop-share" || d.kind === "stop-share-for") return `share:${d.id}`;
  if (PROJECT_DECISIONS.includes(d.kind)) return `project:${d.id}`;
  if (d.kind === "ai-remove") return `ai:${d.conn}`;
  if (own(d, "dap_id")) return `friend:${d.dap_id}`;
  return null;
}
const way = (d) => DECISION_KINDS[d.kind][0];

export function decisionWhat(key) {
  return `dec-${[...key.slice(0, 16)].map((c) => "abcdefghijklmnop"[parseInt(c, 16)]).join("")}`;
}

export function readDecisionDocument(body, signer) {
  if (!isObject(body) || body.device !== signer || body.what !== decisionWhat(signer)) return null;
  return {
    device: signer,
    card: whole(body.card),
    decisions: Array.isArray(body.decisions) ? body.decisions : [],
    next: whole(body.next),
    grants: isObject(body.grants) ? body.grants : {},
  };
}

function appliedOf(state, key) {
  const a = isObject(state) ? state.applied : null;
  const v = isObject(a) && own(a, key) ? whole(a[key]) : null;
  return v !== null && v >= 0 ? v : 0;
}

function documentsOf(documents) {
  const out = new Map();
  for (const doc of Array.isArray(documents) ? documents : []) {
    const key = isObject(doc) ? doc.device : null;
    if (!isHex64(key) || out.has(key)) continue;
    const seen = new Set();
    const rows = [];
    for (const d of Array.isArray(doc.decisions) ? doc.decisions : []) {
      const n = isObject(d) ? whole(d.n) : null;
      if (n === null || n < 1 || seen.has(n)) continue;
      seen.add(n);
      rows.push([n, d]);
    }
    rows.sort((a, b) => a[0] - b[0]);
    out.set(key, rows);
  }
  return out;
}

export function shutSet(deputy, stateShut, seen, stateSerial) {
  const listed = new Set((Array.isArray(deputy) ? deputy : []).filter((r) => isObject(r) && isHex64(r.key)).map((r) => r.key));
  const owner = new Set((Array.isArray(stateShut) ? stateShut : []).filter(isHex64));
  const had = isObject(seen) ? seen : {};
  const keep = {};
  for (const k of [...new Set([...Object.keys(had), ...listed])].sort(cmp)) {
    if (!isHex64(k)) continue;
    let at = own(had, k) ? whole(had[k]) : null;
    if (at === null || at < 0) at = stateSerial;
    if (listed.has(k)) keep[k] = own(had, k) ? Math.min(at, stateSerial) : stateSerial;
    else if (stateSerial > at && !owner.has(k)) continue;
    else keep[k] = at;
  }
  return { shut: [...new Set([...listed, ...owner, ...Object.keys(keep)])].sort(cmp), seen: keep };
}

function working(state, parseTime) {
  const s = isObject(state) ? state : {};
  const friends = isObject(s.friends) ? s.friends : {};
  const asked = isObject(s.asked) ? s.asked : {};
  const sorted = (o) => Object.fromEntries(Object.keys(o).sort(cmp).map((k) => [k, o[k]]));
  return {
    friends: sorted(friends),
    blocked: Array.isArray(s.blocked) ? s.blocked.filter((x) => typeof x === "string").sort(cmp) : [],
    asked: sorted(asked),
    shares: Array.isArray(s.shares) ? s.shares.filter(isObject) : [],
    discarded: [],
    let_in: [],
    // Part 3b-4 (§11.12, 1.5, 1.8): the owner key's noes, and the requests that wait for its answer.
    declined: Array.isArray(s.declined) ? s.declined.filter(isDapId) : [],
    requests: stateRequests(s.requests, parseTime),
    // Build step 5 (docs/AGENTS.md §3.4): the state's projects, and the AI connections a device took away.
    projects: stateProjects(s.projects, { parseTime }),
    ai_removed: [],
  };
}

/** A friend's level as a state list's entry holds it (docs/AGENTS.md §2.5; dap_cloud.state_level). */
export const stateLevel = (f) => friendLevel(f);

/**
 * A state list's friend entry with its level lowered to `level` (never raised), the pause mark kept,
 * and `receive_without_button` written beside it as the computer writes it: level 2 or 3 and not
 * paused (dap_cloud.state_level_down).
 */
export function stateLevelDown(f, level) {
  const lv = Math.min(friendLevel(f), level);
  const paused = isObject(f.paused) ? f.paused : null;
  return { ...f, level: lv, paused, receive_without_button: lv >= 2 && paused === null };
}

const sameTo = (to, who) => Array.isArray(to) && to.length === 1 && to[0] === who;
const addSorted = (list, x) => (list.includes(x) ? list : [...list, x].sort(cmp));

/** A friend blocked or removed: every project with them is stopped on this side (docs/AGENTS.md §4.1). */
function stopProjectsOf(eff, who) {
  for (const [lid, r] of eff.projects) if (r.friend === who && !PROJECT_FINAL.includes(r.state)) eff.projects.set(lid, { ...r, state: "stopped", keep: null });
}

/** A project decision applied to the working copy's `projects` (dap_cloud._project_apply). */
function projectApply(eff, d, parseTime) {
  if (projectAlready(eff, d, parseTime) !== false) return; // only a change that fits the row now: a narrowing position acts at once, but never on a row it does not fit
  if (d.kind === "ai-remove") {
    eff.ai_removed = addSorted(eff.ai_removed, d.conn);
    return;
  }
  let r = eff.projects.get(d.id);
  if (d.kind === "project-round") {
    if (r === undefined) {
      // A new project from a device: who it is with is in the sealed round, which the computer opens.
      r = Object.fromEntries(PROJECT_ROW_MEMBERS.map((k) => [k, null]));
      Object.assign(r, { id: d.id, serial: 0 });
    }
    eff.projects.set(d.id, { ...r, state: "sent", round: d.round, round_hash: d.round_hash, round_from: "me" });
    return;
  }
  if (r === undefined) return;
  switch (d.kind) {
    case "project-pause":
      r = { ...r, state: "paused", paused_by: "me" };
      break;
    case "project-stop":
      r = { ...r, state: "stopped", keep: null };
      break;
    case "project-decline":
      r = { ...r, state: "declined", keep: null };
      break;
    case "project-resume":
      r = { ...r, state: "started", paused_by: null };
      break;
    case "project-start":
      r = { ...r, state: "starting", start: d.round_hash };
      break;
    case "project-extend":
      r = { ...r, deadline: d.deadline, state: r.state === "done" || r.state === "ended" ? "started" : r.state };
      break;
    case "project-change-answer":
      r = { ...r, change: null, agreed: d.yes ? d.change_hash : r.agreed };
      break;
  }
  eff.projects.set(d.id, r);
}

/** already() for the project kinds and ai-remove (dap_cloud._project_already). */
function projectAlready(eff, d, parseTime) {
  if (d.kind === "ai-remove") return eff.ai_removed.includes(d.conn);
  const r = eff.projects.get(d.id);
  if (d.kind === "project-round") {
    if (r === undefined) return false;
    if (r.state !== "sent" || r.round === null) return "gone";
    if (r.round_from === "friend") return d.round === r.round + 1 ? false : "gone";
    if (d.round !== r.round) return "gone";
    return r.round_hash === d.round_hash; // the same round again is done; another hash replaces it (*Ändra*)
  }
  if (r === undefined) return "gone";
  const st = r.state;
  const after = ["started", "paused", "done", "ended"];
  switch (d.kind) {
    case "project-pause":
      return st === "paused" ? true : st === "started" ? false : "gone";
    case "project-stop":
      return PROJECT_FINAL.includes(st) ? true : ["starting", ...after].includes(st) ? false : "gone";
    case "project-decline":
      return PROJECT_FINAL.includes(st) ? true : st === "sent" || st === "starting" ? false : "gone";
    case "project-resume":
      return st === "started" ? true : st === "paused" && r.paused_by === "me" ? false : "gone";
    case "project-start":
      if (["starting", ...after].includes(st) && r.start === d.round_hash) return true;
      return st === "sent" && r.round_from === "friend" && r.round === d.round && r.round_hash === d.round_hash ? false : "gone";
    case "project-extend": {
      if (!after.includes(st)) return "gone";
      const old = parseTime(r.deadline);
      const neu = parseTime(d.deadline);
      if (neu <= old) return true;
      return neu > old + PROJECT_DAYS * DAY_MS ? "gone" : false;
    }
    case "project-change-answer":
      if (r.change === d.change_hash && after.includes(st)) return false;
      if (r.agreed === d.change_hash) return d.yes ? true : "gone";
      return d.yes ? "gone" : true;
  }
  return false;
}

function apply(eff, d, parseTime) {
  const who = d.dap_id;
  if (isProjectKind(d.kind)) {
    projectApply(eff, d, parseTime);
    return;
  }
  if (d.kind === "block" || d.kind === "remove") stopProjectsOf(eff, who);
  switch (d.kind) {
    case "block":
      delete eff.friends[who];
      delete eff.asked[who];
      eff.requests.delete(who);
      eff.blocked = addSorted(eff.blocked, who);
      break;
    case "unblock":
      eff.blocked = eff.blocked.filter((x) => x !== who);
      break;
    case "remove":
      delete eff.friends[who];
      break;
    case "standing-off":
      // Read as a `level-down` to 1 with the pause mark (docs/AGENTS.md §2.5): the standing yes off
      // is level 1 by friendLevel (or paused, which letIn reads as 1), so no member is added and the
      // cases written before levels stay as they were.
      if (isObject(eff.friends[who])) eff.friends[who] = { ...eff.friends[who], receive_without_button: false, paused: d.paused };
      break;
    case "level-down":
      if (isObject(eff.friends[who])) eff.friends[who] = stateLevelDown(eff.friends[who], d.level);
      break;
    case "unask":
      delete eff.asked[who];
      break;
    case "ask":
      eff.asked[who] = { display_name: d.display_name, public_key: null };
      break;
    case "accept":
      // §11.12, 1.6: done as `friends`, with the standing yes on as today's accept.
      eff.friends[who] = { public_key: d.key, display_name: d.display_name, receive_without_button: true, paused: null }; // level 2 by friendLevel
      delete eff.asked[who];
      eff.requests.delete(who);
      break;
    case "decline":
      // A no about somebody who is a friend now changes nothing: *Ta bort* is the way (§11.12, 1.5).
      if (!own(eff.friends, who)) {
        if (!eff.declined.includes(who)) eff.declined = [...eff.declined, who];
        eff.requests.delete(who);
      }
      break;
    case "share":
      if (!eff.shares.some((s) => s.id === d.id)) eff.shares.push({ id: d.id, to: d.to, items: d.items, until: d.until });
      break;
    case "stop-share":
      eff.shares = eff.shares.filter((s) => s.id !== d.id);
      break;
    case "stop-share-for":
      eff.shares = eff.shares.filter((s) => !(s.id === d.id && sameTo(s.to, who)));
      break;
    case "discard":
      eff.discarded = addSorted(eff.discarded, d.note);
      break;
    case "let-in":
      eff.let_in = addSorted(eff.let_in, d.note);
      break;
  }
}

function already(eff, d, parseTime) {
  if (isProjectKind(d.kind)) return projectAlready(eff, d, parseTime);
  const who = d.dap_id;
  const share = own(d, "id") ? eff.shares.find((s) => s.id === d.id) ?? null : null;
  switch (d.kind) {
    case "block":
      return eff.blocked.includes(who);
    case "remove":
      return !own(eff.friends, who);
    case "unask":
      return !own(eff.asked, who);
    case "stop-share":
      return share === null;
    case "stop-share-for":
      return share === null || !sameTo(share.to, who);
    case "standing-off":
      return own(eff.friends, who) ? false : "gone";
    case "level-down":
      // Only lower than the friend's level now (docs/AGENTS.md §2.5): at or below it already is done.
      return own(eff.friends, who) ? friendLevel(eff.friends[who]) <= d.level : "gone";
    case "unblock":
      return eff.blocked.includes(who) ? false : "gone";
    case "ask":
      return own(eff.friends, who) || eff.blocked.includes(who) ? "gone" : own(eff.asked, who);
    case "accept": {
      // §11.12, 1.6: done when a friend with that key already; gone when blocked or declined, or when
      // no request from it with that key waits.
      const f = eff.friends[who];
      if (isObject(f) && f.public_key === d.key) return true;
      if (eff.blocked.includes(who) || eff.declined.includes(who) || own(eff.friends, who)) return "gone";
      const r = eff.requests.get(who);
      return r && r.key === d.key ? false : "gone";
    }
    case "decline":
      return own(eff.friends, who) || !eff.requests.has(who) ? "gone" : false;
    case "share":
      return share !== null;
  }
  return false;
}

function positionsOf(rows, card, shut, floor, parseTime) {
  const devices = new Set(isObject(card) && Array.isArray(card.devices) ? card.devices : []);
  const out = new Map();
  for (const key of [...rows.keys()].sort(cmp)) {
    if (!devices.has(key) || shut.has(key)) continue;
    const mine = new Map();
    for (const [n, d] of rows.get(key)) {
      if (n <= floor(key)) continue;
      const r = readDecision(d, { parseTime });
      if (r === null || decisionSubject(r) === null) continue;
      mine.set(decisionSubject(r), r);
    }
    for (const [subject, r] of mine) {
      if (!out.has(subject)) out.set(subject, []);
      out.get(subject).push([key, r]);
    }
  }
  return out;
}

export function effectiveState(state, documents, shut, card, { parseTime }) {
  const { eff, waiting, pending } = effective(state, documents, shut, card, parseTime);
  const out = { friends: eff.friends, blocked: eff.blocked, asked: eff.asked, shares: eff.shares, discarded: eff.discarded, let_in: eff.let_in, waiting, pending };
  // A state written since build step 5 (one with a `projects` list) also gives its project rows,
  // every narrowing project decision and every block and remove done, and the AI connections a
  // device took away; a state without one gives neither, as before (dap_cloud.effective_state).
  if (isObject(state) && Array.isArray(state.projects)) Object.assign(out, { projects: [...eff.projects.values()], ai_removed: eff.ai_removed });
  return out;
}

function effective(state, documents, shut, card, parseTime) {
  const rows = documentsOf(documents);
  const devices = new Set(isObject(card) && Array.isArray(card.devices) ? card.devices : []);
  const shutKeys = new Set(Array.isArray(shut) ? shut : []);
  const eff = working(state, parseTime);
  const pending = {};
  for (const key of [...rows.keys()].sort(cmp)) {
    if (devices.has(key) && !shutKeys.has(key)) pending[key] = rows.get(key).filter(([n]) => n > appliedOf(state, key)).map(([n]) => n);
  }
  const waiting = [];
  const positions = positionsOf(rows, card, shutKeys, (k) => appliedOf(state, k), parseTime);
  for (const subject of [...positions.keys()].sort(cmp)) {
    const pos = positions.get(subject);
    const narrow = pos.filter(([, d]) => way(d) === "narrow");
    for (const [, d] of narrow) apply(eff, d, parseTime);
    for (const [k, d] of pos) {
      if (way(d) !== "wide") continue;
      if (narrow.length) waiting.push({ by: k, n: d.n, kind: d.kind, why: "conflict" });
      else if (d.kind === "share" || d.kind === "let-in") apply(eff, d, parseTime);
      else waiting.push({ by: k, n: d.n, kind: d.kind, why: "computer" });
    }
  }
  waiting.sort((a, b) => cmp(a.by, b.by) || a.n - b.n);
  return { eff, waiting, pending, positions };
}

export function decisionPlan(state, documents, shut, card, stateSerial, subjects, applied, { parseTime }) {
  const rows = documentsOf(documents);
  const devices = new Set(isObject(card) && Array.isArray(card.devices) ? card.devices : []);
  const shutKeys = new Set(Array.isArray(shut) ? shut : []);
  const kept = isObject(applied) ? applied : {};
  const eff = working(state, parseTime);
  // subject -> [serial, the device whose decision changed it or null for the owner key's press, its kind or null]
  const subj = {};
  for (const [k, v] of Object.entries(isObject(subjects) ? subjects : {})) {
    if (whole(v) !== null) subj[k] = [v, null, null];
    else if (Array.isArray(v) && (v.length === 2 || v.length === 3) && whole(v[0]) !== null && isHex64(v[1])) {
      // A kind that is not a decision kind is read as none: a change by that device all the same.
      subj[k] = [v[0], v[1], v.length === 3 && typeof v[2] === "string" && own(DECISION_KINDS, v[2]) ? v[2] : null];
    }
  }
  const floor = (key) => Math.max(appliedOf(state, key), (own(kept, key) ? whole(kept[key]) : null) ?? 0);
  const positions = positionsOf(rows, card, shutKeys, floor, parseTime);
  const narrowFirst = [];
  const wideAfter = [];
  for (const key of [...rows.keys()].sort(cmp)) {
    for (const [n, d] of rows.get(key)) {
      if (n <= floor(key)) continue;
      const r = readDecision(d, { parseTime });
      const row = { by: key, n, kind: typeof d.kind === "string" ? d.kind : null };
      if (!devices.has(key)) row.do = "card";
      else if (shutKeys.has(key)) row.do = "held";
      else if (r === null) row.do = "kind";
      else if (way(r) === "record") row.do = "done";
      if (own(row, "do") || way(r) === "narrow") narrowFirst.push([row, r]);
      else wideAfter.push([row, r]);
    }
  }
  const out = [];
  const turn = new Map(); // subject -> Map(device -> kind) of the decisions the computer did about it now
  const did = (subject, by, kind) => {
    if (!turn.has(subject)) turn.set(subject, new Map());
    turn.get(subject).set(by, kind);
  };
  for (const [row, r] of narrowFirst) {
    if (!own(row, "do")) {
      const got = already(eff, r, parseTime);
      if (got === "gone") row.do = "gone";
      else if (got) row.do = "done";
      else {
        row.do = "do";
        apply(eff, r, parseTime);
        did(decisionSubject(r), row.by, r.kind);
      }
    }
    out.push(row);
  }
  for (const [row, r] of wideAfter) {
    const subject = decisionSubject(r);
    const pos = positions.get(subject) ?? [];
    const mine = pos.filter(([k]) => k === row.by).map(([, d]) => d);
    const others = pos.filter(([k]) => k !== row.by).map(([, d]) => d);
    const got = already(eff, r, parseTime);
    const was = own(subj, subject) ? subj[subject] : [0, null, null];
    const stale = was[0] > r.basis && was[1] !== row.by;
    const nowBy = [...(turn.get(subject) ?? new Map())].filter(([k]) => k !== row.by).map(([, kind]) => kind);
    // Another device decided the same thing, now or at an earlier turn: done, never `conflict`.
    const sameNow = nowBy.length > 0 && nowBy.every((kind) => kind === r.kind);
    const sameBefore = stale && was[1] !== null && was[2] === r.kind;
    const same = (sameNow || sameBefore) && !(stale && !sameBefore) && !(nowBy.length && !sameNow);
    const narrowOthers = others.some((d) => way(d) === "narrow");
    if (mine.length && mine[0].n !== row.n && way(mine[0]) === "narrow") row.do = "gone";
    else if (same && got && r.basis <= stateSerial && !narrowOthers) row.do = "done";
    else if (got === "gone") row.do = "gone";
    else if (r.basis > stateSerial || stale || narrowOthers || nowBy.length) row.do = "conflict";
    else if (got) row.do = "done";
    else {
      row.do = "do";
      apply(eff, r, parseTime);
      did(subject, row.by, r.kind);
    }
    out.push(row);
  }
  return out;
}

/* ---------------------------- friend requests (§11.12, 1.5 to 1.8) ---------------------------- */

const RE_HEX32_ID = /^[0-9a-f]{32}$/;

/** A request row as the state holds it, or with `slot` first as a device read it; null for another shape (`_req_row`). */
function requestRow(r, slot, parseTime) {
  if (!isObject(r)) return null;
  if (slot && !(typeof r.slot === "string" && RE_HEX16.test(r.slot))) return null;
  const via = slot ? (own(r, "via") ? r.via : "deputy") : r.via;
  const name = r.display_name;
  const card = own(r, "card") ? r.card : null;
  if (
    !(isDapId(r.dap_id) && isHex64(r.key) && typeof name === "string" && codePoints(name) >= 1 && codePoints(name) <= DECISION_NAME_CHARS && textOk(name) &&
      typeof r.id === "string" && RE_HEX32_ID.test(r.id) && ["issued_at", "expires_at", "at"].every((k) => timeOk(r[k], parseTime)) &&
      (via === "agent" || via === "deputy") && (card === null || card === undefined || isHex64(card)))
  )
    return null;
  if (parseTime(r.issued_at) >= parseTime(r.expires_at)) return null;
  const out = slot ? { slot: r.slot } : {};
  for (const k of REQUEST_MEMBERS) out[k] = k === "via" ? via : k === "card" ? (card === undefined ? null : card) : r[k];
  return out;
}

function stateRequests(v, parseTime) {
  const out = new Map();
  if (!Array.isArray(v)) return out;
  for (const r of v) {
    const n = requestRow(r, false, parseTime);
    if (n && !out.has(n.dap_id)) out.set(n.dap_id, n);
  }
  return out;
}

function stateSeen(v, parseTime) {
  const out = new Map();
  for (const e of Array.isArray(v) ? v : []) {
    if (isObject(e) && isDapId(e.dap_id) && timeOk(e.issued_at, parseTime) && timeOk(e.until, parseTime) && !out.has(e.dap_id)) out.set(e.dap_id, { dap_id: e.dap_id, issued_at: e.issued_at, until: e.until });
  }
  return out;
}

/**
 * What every device of the owner shows of friend requests, and what the owner key takes in
 * (§11.12, 1.5 and 1.8): clients/python/dap_cloud.py `waiting_requests`, held to the same vectors.
 * `rows` are the rows read from the deputy and opened ({slot, dap_id, key, display_name, id,
 * issued_at, expires_at, at, card}: a box that opened, a statement taken, its signer the
 * fingerprint of `dap_id`); `now` a time.
 */
export function waitingRequests(state, documents, shut, card, rows, now, { parseTime }) {
  const nowMs = parseTime(now);
  const T = (x) => parseTime(x);
  const byAt = (a, b) => T(a.at) - T(b.at) || cmp(a.dap_id, b.dap_id);
  const { eff, positions } = effective(state, documents, shut, card, parseTime);
  const mine = working(state, parseTime);
  const ownRequests = mine.requests;
  const seen = stateSeen(isObject(state) ? state.seen : null, parseTime);
  const held = new Map();
  const hold = (k, v) => {
    if (!held.has(k)) held.set(k, new Set());
    held.get(k).add(v);
  };
  for (const [k, f] of Object.entries(mine.friends)) if (isObject(f) && isHex64(f.public_key)) hold(k, f.public_key);
  for (const [k, a] of Object.entries(mine.asked)) if (isObject(a) && isHex64(a.public_key)) hold(k, a.public_key);
  for (const [k, r] of ownRequests) hold(k, r.key);
  const read = (Array.isArray(rows) ? rows : []).map((r) => {
    const n = requestRow(r, true, parseTime);
    return n ? [n.slot, n] : [isObject(r) && typeof r.slot === "string" ? r.slot : null, null];
  });
  read.sort((x, y) => {
    if (x[1] && y[1]) return T(x[1].at) - T(y[1].at) || cmp(x[1].dap_id, y[1].dap_id) || T(x[1].issued_at) - T(y[1].issued_at) || cmp(x[1].slot, y[1].slot);
    if (x[1] || y[1]) return x[1] ? -1 : 1;
    return cmp(x[0] === null ? "" : x[0], y[0] === null ? "" : y[0]);
  });
  const passed = new Map();
  let refused = [];
  for (const [slot, n] of read) {
    if (n === null || T(n.expires_at) <= nowMs) {
      refused.push(slot);
      continue;
    }
    const had = seen.get(n.dap_id);
    if ([...(held.get(n.dap_id) || [])].some((k) => k !== n.key) || (had && T(n.issued_at) <= T(had.issued_at))) {
      refused.push(slot);
      continue;
    }
    const old = passed.get(n.dap_id);
    if (old && (old.key !== n.key || T(old.issued_at) >= T(n.issued_at))) {
      refused.push(slot);
      continue;
    }
    if (old) refused.push(old.slot);
    passed.set(n.dap_id, n);
  }
  const posKinds = new Map();
  const accepts = new Map();
  for (const [subject, pos] of positions) {
    if (!subject.startsWith("friend:")) continue;
    const who = subject.slice("friend:".length);
    posKinds.set(who, new Set(pos.map(([, d]) => d.kind)));
    const acc = pos.filter(([, d]) => d.kind === "accept").map(([, d]) => d);
    if (acc.length && !pos.some(([, d]) => way(d) === "narrow")) accepts.set(who, acc[0]);
  }
  const stranger = (who) => !own(mine.friends, who) && !mine.blocked.includes(who) && !mine.declined.includes(who) && !own(mine.asked, who);
  const yes = [];
  const take = [];
  for (const [who, n] of passed) {
    if (own(eff.asked, who)) yes.push(n);
    else if (!ownRequests.has(who) && stranger(who)) take.push(n);
    else refused.push(n.slot);
  }
  yes.sort(byAt);
  take.sort(byAt);
  const taken = new Set([...take, ...yes].map((n) => n.slot));
  refused = refused.filter((x) => !taken.has(x));
  const plain = (n) => Object.fromEntries(REQUEST_MEMBERS.map((k) => [k, n[k]]));
  let after = [...ownRequests.values()].filter((r) => T(r.expires_at) > nowMs && stranger(r.dap_id)).concat(take.map(plain));
  after.sort(byAt);
  after = after.slice(-MAX_FRIEND_REQUESTS);
  const newSeen = new Map([...seen].filter(([, e]) => T(e.until) > nowMs));
  for (const n of passed.values()) newSeen.set(n.dap_id, { dap_id: n.dap_id, issued_at: n.issued_at, until: n.expires_at });
  const seenList = [...newSeen.values()].sort((a, b) => T(a.issued_at) - T(b.issued_at) || cmp(a.dap_id, b.dap_id)).slice(-MAX_SEEN);
  const shown = new Map([...ownRequests].filter(([, r]) => T(r.expires_at) > nowMs));
  for (const n of take) if (!shown.has(n.dap_id)) shown.set(n.dap_id, plain(n));
  const narrowing = ["accept", "decline", "block", "remove"];
  const waiting = [...shown.values()]
    .filter((r) => !own(eff.friends, r.dap_id) && !eff.blocked.includes(r.dap_id) && !eff.declined.includes(r.dap_id) && !narrowing.some((k) => (posKinds.get(r.dap_id) || new Set()).has(k)))
    .sort(byAt);
  const answered = [...accepts.keys()].sort(cmp).map((who) => ({ dap_id: who, key: accepts.get(who).key, display_name: accepts.get(who).display_name }));
  return { yes, waiting: waiting.slice(0, MAX_FRIEND_REQUESTS), answered, take, refused, requests: after, seen: seenList };
}
