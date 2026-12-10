/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * Levels per friend: the one decision of docs/AGENTS.md §2.2 and §2.3, for the page (the device
 * and the owner page of a phone-only owner). The same function is `let_in` in
 * clients/python/dap_share.py and `letIn` in src/share/rules.js; test/vectors/friend-levels.json
 * (written by scripts/make-level-vectors.py) holds all three to it (test/friend-levels.test.js,
 * clients/python/test_dap_levels.py).
 *
 *   letIn(level, colour, executable, ownKey, inProject, overLimit)
 *
 *     level       the friend's level now, 1, 2 or 3; a paused friend is handed in as 1
 *     colour      the airlock's colour; only an exact "green" is green
 *     executable  the airlock's program check, whatever kind the offer claims
 *     ownKey      signed by the friend's own key, not only by one of the friend's devices
 *     inProject   the friend's side of a started project with that friend (§3)
 *     overLimit   over a receiving limit or a project's limits
 *
 *   gives "in" | "wait" | "wait-pause" | "refuse". At level 3 a refusal also pauses the friend;
 *   that is the caller's. Closed in every input: a level that is not exactly 1, 2 or 3 is 1;
 *   ownKey and inProject count only when exactly true; executable and overLimit count unless
 *   exactly false. "in" moves a file; nothing received is ever run (§2.4). A program never lands
 *   on a phone at any level: the page's own letting in keeps refusing it whatever this says.
 *
 *   friendLevel(entry), effectiveLevel(entry): the level a friend's entry holds (§2.5): a missing
 *   or unknown `level` is 2 when `receive_without_button` is exactly true or there is a pause mark,
 *   else 1; the standing yes off and not paused is 1 whatever `level` says, and on over a level 1
 *   is 2 (an older reader changed it); paused (any `paused` but null, missing or false) is 1 for
 *   letIn. A level written 2.0 is 2 here as in JSON; dap_share.as_level reads it so too.
 *
 * This module imports nothing and runs in the page and in Node alike.
 */

export const LEVELS = Object.freeze([1, 2, 3]);
export const LEVEL_DEFAULT = 2;
export const LET_IN = Object.freeze(["in", "wait", "wait-pause", "refuse"]);

export function letIn(level, colour, executable, ownKey, inProject, overLimit) {
  const lv = level === 1 || level === 2 || level === 3 ? level : 1;
  const green = colour === "green";
  const program = executable !== false;
  const own = ownKey === true;
  const project = inProject === true;
  if (overLimit !== false) return "refuse";
  if (lv === 1) return "wait";
  if (lv === 2) {
    if (project) return green && !program && own ? "in" : "wait"; // project items never pause (honest-H4)
    if (green && !program) return own ? "in" : "wait";
    return green ? "wait" : "wait-pause";
  }
  if (project) return program ? (own ? "in" : "wait") : "in";
  if (program || !own) return "wait";
  return "in";
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isPaused = (entry) => entry.paused !== null && entry.paused !== undefined && entry.paused !== false;

export function friendLevel(entry) {
  if (!isObject(entry)) return 1;
  const standing = entry.receive_without_button === true;
  const paused = isPaused(entry);
  const lv = entry.level;
  // Before levels: the standing yes on is 2, and so is a pause mark (0.9.x and 0.10.0 paused only a
  // friend whose standing yes was on, writing it off beside the mark: honest-H1).
  if (lv !== 1 && lv !== 2 && lv !== 3) return standing || paused ? 2 : 1;
  if (!standing && !paused) return 1;
  if (standing && !paused && lv === 1) return 2; // an older version turned the standing yes on (honest-L3)
  return lv;
}

export function effectiveLevel(entry) {
  if (!isObject(entry)) return 1;
  return isPaused(entry) ? 1 : friendLevel(entry);
}

/**
 * Whether a state list's friends were written by a computer (or owner page) that knows levels: it
 * writes `level` on every friend. A device facing a computer from before levels (a Mac still on
 * 0.10.0) gives its screen no `level`, so the screen keeps the switch and asks `standing-off`,
 * which every computer knows; that computer would refuse a `level-down` as an unknown kind
 * (honest-M2).
 */
export function levelsKnown(stateFriends) {
  if (stateFriends === null || typeof stateFriends !== "object" || Array.isArray(stateFriends)) return false;
  return Object.keys(stateFriends).some((id) => {
    const f = stateFriends[id];
    return f !== null && typeof f === "object" && !Array.isArray(f) && (f.level === 1 || f.level === 2 || f.level === 3);
  });
}
