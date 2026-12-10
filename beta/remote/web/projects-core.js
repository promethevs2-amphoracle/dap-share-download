/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * Projects on the phone (docs/AGENTS.md §3.8, §4, §7.3, build step 5): what a paired phone shows of
 * the owner's projects while the computer is off, which presses it may make there, and the phone's
 * project budget. No DOM: device-core.js and device.js use it, and Node tests run it as it is.
 *
 * What a device knows of a project is what the owner key wrote (the state's `projects` rows, THE
 * TABLE OF STEP 5 in §3.4), with every narrowing decision done (decisions.js effectiveState), and
 * the owner's own vault: the entries with place "project" (my side's items, sealed by the computer).
 * The friend's side is not in my vault, so a device shows my side's files only; their names, the
 * BRIEF and the friend's round come to the screen when the computer is on.
 *
 * The surface:
 *
 *   PAGE_PROJECT_MAX, PAGE_PROJECTS_MAX     what a phone keeps of opened project files (§3.8)
 *   DEVICE_PRESSES                          screen press -> decision kind (the device column of §7.3)
 *   rowCan(row)                             the presses a device may offer for a row (dap_projects._can)
 *   projectEntries(list, id)                my side's current files of one project, by path
 *   screenProjects({...})                   the screen's `state.projects`, as the computer's view gives them
 *   pressDecision(name, body, row, {...})   { kind, members } or { error } for one press
 *   keepPlan(kept, add, limits)             what a phone keeps after opening one more file
 *   placeOf(id), projectOfPlace(place)      "project:<id>" and back
 */
import { PROJECT_DAYS, PROJECT_FINAL, projectPathClass } from "./grants.js";

const MiB = 1024 * 1024;
const DAY_MS = 24 * 3600 * 1000;
/** At most this many bytes of one project's opened files are kept on a phone (§3.8, honest-M11). */
export const PAGE_PROJECT_MAX = 64 * MiB;
/** And of every project together. */
export const PAGE_PROJECTS_MAX = 128 * MiB;

/**
 * The presses of a project a device makes as decisions (§4.5, §7.3's device column; the same names
 * as dap_projects.DEVICE_OK). Pause, Stop and No thanks narrow and act at once on every device; the
 * rest widen and wait for the computer (*Görs när datorn är på*). A round (`project-round`) needs a
 * round sealed on the phone, which is not built: it is not offered.
 */
export const DEVICE_PRESSES = Object.freeze({
  "projects/pause": "project-pause",
  "projects/stop": "project-stop",
  "projects/decline": "project-decline",
  "projects/resume": "project-resume",
  "projects/start": "project-start",
  "projects/extend": "project-extend",
  "projects/change_answer": "project-change-answer",
});
/** Why a press is not made now: the computer's own lines (dap_projects), which the screen has in English. */
const NOT_NOW = Object.freeze({
  "projects/pause": "bara ett projekt som pågår kan pausas",
  "projects/stop": "projektet är redan slut",
  "projects/decline": "projektet är redan slut",
  "projects/resume": "bara den som pausade kan fortsätta",
  "projects/start": "det finns ingen omgång från vännen att starta",
  "projects/extend": "deadline kan bara ändras efter start",
  "projects/change_answer": "inget att svara på",
});
const AFTER_START = ["started", "paused", "done", "ended"];
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isHex = (v, n) => typeof v === "string" && v.length === n && /^[0-9a-f]+$/.test(v);

export const placeOf = (id) => "project:" + id;
/** The local id of a "project:<id>" place, or null. */
export const projectOfPlace = (place) => (typeof place === "string" && /^project:[0-9a-f]{16}$/.test(place) ? place.slice(8) : null);

/** The presses a device may offer for a state row: dap_projects._can, the device column only. */
export function rowCan(row) {
  if (!isObject(row)) return [];
  const st = row.state;
  const out = [];
  if (st === "sent" && row.round_from === "friend" && row.round >= 1 && isHex(row.round_hash, 64)) out.push("projects/start", "projects/decline");
  if (st === "starting") out.push("projects/decline", "projects/stop");
  if (st === "started") out.push("projects/pause", "projects/stop", "projects/extend");
  if (st === "paused") out.push("projects/stop", "projects/extend", ...(row.paused_by === "me" ? ["projects/resume"] : []));
  if (st === "ended" || st === "done") out.push("projects/extend", "projects/stop");
  if (isHex(row.change, 64) && AFTER_START.includes(st)) out.push("projects/change_answer");
  return [...new Set(out)].sort();
}

/**
 * My side's current files of one project in the list held, the control item and project.json left
 * out: [{ id, path, name, size_bytes, sha256, modified, kind, ai }], by path. A path that is no
 * project path is never shown.
 */
export function projectEntries(list, id) {
  const out = [];
  for (const e of Array.isArray(list) ? list : []) {
    if (!isObject(e) || e.removed !== false || e.place !== "project" || e.project !== id) continue;
    const c = projectPathClass(e.path);
    if (c === null || c === "control" || c === "template") continue;
    out.push({ id: e.id, path: e.path, name: e.name, size_bytes: e.size_bytes, sha256: e.sha256, modified: e.modified, kind: e.kind, ai: typeof e.ai === "string" ? e.ai : null });
  }
  return out.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

/** The project's name as my vault says it: the title of its control item's entry (the computer writes the name there). */
function nameOf(list, id) {
  for (const e of Array.isArray(list) ? list : []) if (isObject(e) && e.removed === false && e.place === "project" && e.project === id && e.path === ".dap/control" && typeof e.title === "string" && e.title && e.title !== "control") return e.title;
  return null;
}

/**
 * The screen's `state.projects` on a device (§7.1, §7.3): one row per state row, in the shape the
 * computer's view gives (dap_projects.Projects._row), with what a device cannot know left empty
 * (`known: false`: the screen says less, never a guess). `pending`: the local ids a decision of
 * this device waits on. `place` names the phone's files view of the project.
 */
export function screenProjects({ rows, list, friends, pending = [], blocked = [], now, parseTime, keepDays = 30 }) {
  const out = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!isObject(r) || blocked.includes(r.friend)) continue;
    // Stopped and declined rows show for 30 days after their `keep` (or, with none, while the row is there).
    if (PROJECT_FINAL.includes(r.state) && r.keep !== null) {
      let k = null;
      try {
        k = parseTime(r.keep);
      } catch (e) {
        k = null;
      }
      if (k !== null && k + keepDays * DAY_MS < now) continue;
    }
    const f = isObject(friends) && isObject(friends[r.friend]) ? friends[r.friend] : null;
    const files = projectEntries(list, r.id);
    const before = r.state === "sent" || r.state === "starting";
    const round = before && r.round >= 1 ? { n: r.round, hash: r.round_hash, from_me: r.round_from === "me", files: [], changes: [], known: false } : null;
    out.push({
      id: r.id,
      friend: r.friend,
      friend_name: f && typeof f.display_name === "string" && f.display_name ? f.display_name : r.friend,
      name: nameOf(list, r.id) || "",
      description: null,
      state: r.state,
      mine: r.round_from === "me" && r.round === 1,
      deadline: r.deadline,
      my_deadline: r.deadline,
      friend_deadline: null,
      tz: null,
      report_every: null,
      round,
      start: r.start,
      agreed: r.agreed,
      paused_by: r.paused_by,
      stopped_by: null,
      notice: null,
      change: isHex(r.change, 64) && AFTER_START.includes(r.state) ? { from_me: false, hash: r.change, changes: [] } : null,
      extend_asked: null,
      rebind: null,
      files: files.filter((x) => x.path.startsWith("files/") || x.path.startsWith("results/")).length,
      clashes: [],
      waiting: 0,
      drops: 0,
      drop_list: [],
      folder: null,
      notes: [],
      reports: [],
      known: false,
      place: placeOf(r.id),
      my_files: files.length,
      device_pending: pending.includes(r.id),
      can: rowCan(r),
    });
  }
  return out;
}

/** A time the screen gives (an ISO time, "…Z") in the 24 characters the decisions take, or null. */
function timeOf(text, formatTime) {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/.test(text)) return null;
  const t = Date.parse(text);
  return Number.isFinite(t) ? formatTime(t) : null;
}

/**
 * One press of the screen made a decision for `row` (the effective row): { kind, members }, or
 * { error } with the agent's Swedish line when it is not one a device makes now. The device column
 * only; everything else is the computer's (`bara på datorn`).
 */
export function pressDecision(name, body, row, { parseTime, formatTime }) {
  const kind = DEVICE_PRESSES[name];
  if (!kind) return { error: "bara på datorn" };
  const b = isObject(body) ? body : {};
  if (!isObject(row) || row.id !== b.id) return { error: "projektet finns inte" };
  if (rowCan(row).indexOf(name) === -1) return { error: NOT_NOW[name] };
  const id = row.id;
  switch (kind) {
    case "project-start":
      // Start on exactly the round the row names (§4.2): the screen sends the hash it showed. A red
      // file ticked to come in anyway is the computer's, which holds the round's files.
      if (b.round_hash !== row.round_hash) return { error: NOT_NOW[name] };
      if (Array.isArray(b.red) && b.red.length) return { error: "bara på datorn" };
      return { kind, members: { id, round: row.round, round_hash: row.round_hash } };
    case "project-extend": {
      const deadline = timeOf(b.deadline, formatTime);
      if (deadline === null) return { error: "tiden går inte att läsa" };
      if (parseTime(deadline) > parseTime(row.deadline) + PROJECT_DAYS * DAY_MS) return { error: "ny deadline: högst 30 dagar fram" };
      return { kind, members: { id, deadline } };
    }
    case "project-change-answer":
      if (typeof b.yes !== "boolean" || b.change_hash !== row.change) return { error: NOT_NOW[name] };
      return { kind, members: { id, change_hash: row.change, yes: b.yes } };
    default:
      return { kind, members: { id } };
  }
}

/**
 * What a phone keeps after opening one more project file (§3.8): `kept` is [{ project, path,
 * sha256, size, at }] (`at`: when it was opened), `add` the one opened now. Only the newest version
 * of a path stays; over PAGE_PROJECT_MAX for its project or PAGE_PROJECTS_MAX in all, the file
 * opened longest ago goes first (it stays at the friend's and in the vault). A file larger than the
 * project's budget is not kept at all. Gives { keep, drop }, both lists of kept rows.
 */
export function keepPlan(kept, add, { perProject = PAGE_PROJECT_MAX, total = PAGE_PROJECTS_MAX } = {}) {
  const rows = (Array.isArray(kept) ? kept : []).filter(isObject);
  const drop = rows.filter((k) => k.project === add.project && k.path === add.path && k.sha256 !== add.sha256);
  let keep = rows.filter((k) => drop.indexOf(k) === -1);
  if (add.size > perProject || add.size > total) return { keep, drop: drop, fits: false };
  if (!keep.some((k) => k.project === add.project && k.sha256 === add.sha256 && k.path === add.path)) keep.push(add);
  else keep = keep.map((k) => (k.project === add.project && k.path === add.path ? Object.assign({}, k, { at: add.at }) : k));
  const sum = (xs) => xs.reduce((n, k) => n + k.size, 0);
  const oldestFirst = () => keep.slice().sort((a, b) => a.at - b.at);
  for (const k of oldestFirst()) {
    if (sum(keep.filter((x) => x.project === add.project)) <= perProject) break;
    if (k.project !== add.project || (k.path === add.path && k.sha256 === add.sha256)) continue;
    keep = keep.filter((x) => x !== k);
    drop.push(k);
  }
  for (const k of oldestFirst()) {
    if (sum(keep) <= total) break;
    if (k.project === add.project && k.path === add.path && k.sha256 === add.sha256) continue;
    keep = keep.filter((x) => x !== k);
    drop.push(k);
  }
  return { keep, drop, fits: true };
}
