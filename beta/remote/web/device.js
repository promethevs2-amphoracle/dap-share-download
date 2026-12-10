/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * The screen's door when the page is a device (docs/CLOUD.md §10.1, §10.12): the same screen
 * (app.html) asks through `window.DAP_TRANSPORT`, and while the computer does not answer the page
 * answers it itself, from the effective state and the lists device-core.js holds, under the same
 * names and in the same shapes as the computer's API. A name that is not here is answered 403
 * *bara när datorn är på*, and the state names nothing that leads to one.
 *
 *   const page = createDevicePage({ store: openDeviceStore(), onMode, onChange });
 *   const remote = createRemote({ ..., createIdentity: page.createIdentity, hello: page.hello, onState: (s) => { page.onRemoteState(s); ... } });
 *   page.attach(remote);
 *   window.DAP_TRANSPORT = (m, n, b) => (page.mode() === "device" ? page.transport(m, n, b) : remote.transport(m, n, b));
 *
 * Also here: which of the page's own presses a name is (DEVICE_GET, DEVICE_POST and what each is,
 * §10.12), what the page may say it can do (`can`, §10.2), and the one rule for handing a file to
 * the phone (§10.10): *Öppna med…* only for OPEN_TYPES, *Spara eller dela* as plain bytes, never
 * a program, never shown inside the page.
 *
 * No DOM here: what it needs of the browser is handed in, so that Node runs it on a fake core.
 * No optional chaining, no ??: this module also loads on an older WebKit.
 */
import { createDevice, makeDeviceIdentity, deviceLimits, deviceError, DeputyNo } from "./device-core.js";
import { leaveOwner, takeOver as takeOverDefault, takingMade } from "./owner-core.js";
import { createIdentity as createIdentityDefault } from "./noise.js";
import { formatTime, parseTime } from "./seal.js";
import { DECISION_KINDS } from "./decisions.js";
import { friendLevel } from "./levels.js";
import * as airlockDefault from "./airlock.js";
import { DEVICE_PRESSES, pressDecision, projectOfPlace } from "./projects-core.js";

/** What a device answers itself (§10.12). `folder` is the list Dela picks its files from (the build's decision, §10.12). */
export const DEVICE_GET = Object.freeze(["state", "files", "ping", "folder"]);
/** What a device does when it is pressed (§10.12): each one of what NAME_IS says. */
export const DEVICE_POST = Object.freeze(["release", "discard", "friends", "friends/decline", "friends/block", "friends/unblock", "friends/remove", "friends/direction", "friends/level", "friends/unask", "friends/ask", "policy", "policy/remove", "policy/remove_for", "files/remove", "device/shut", "device/shut_back", "device/fetch", "device/day_bytes", "ai/remove", ...Object.keys(DEVICE_PRESSES)]);
/**
 * What each name of DEVICE_POST is (§10.12): a decision of §10.9 (its kind), a manifest write of
 * §10.7, or one of the four that act on the page alone. A test checks every name against it, and
 * that the door does what it says.
 */
export const NAME_IS = Object.freeze({
  release: ["decision", "let-in"],
  discard: ["decision", "discard"],
  // Part 3b-4 (§11.12, 1.6): *Acceptera* and *Avböj* on a friend request, only when the state carries `answers`.
  friends: ["decision", "accept"],
  "friends/decline": ["decision", "decline"],
  "friends/block": ["decision", "block"],
  "friends/unblock": ["decision", "unblock"],
  "friends/remove": ["decision", "remove"],
  "friends/direction": ["decision", "standing-off"],
  // Levels per friend (docs/AGENTS.md §2.6): a device only lowers, at once, as `level-down`.
  "friends/level": ["decision", "level-down"],
  "friends/unask": ["decision", "unask"],
  "friends/ask": ["decision", "ask"],
  policy: ["decision", "share"],
  "policy/remove": ["decision", "stop-share"],
  "policy/remove_for": ["decision", "stop-share-for"],
  "files/remove": ["manifest", "remove"],
  "device/shut": ["page", "shut"],
  "device/shut_back": ["page", "shut_back"],
  "device/fetch": ["page", "fetch"],
  "device/day_bytes": ["page", "day_bytes"],
  // *Ta bort* on one of the owner's AI connections (docs/AGENTS.md §4.5, §7.3): narrows, at once.
  "ai/remove": ["decision", "ai-remove"],
  // Projects (docs/AGENTS.md §4.5, §7.3's device column): Pausa, Stoppa, Nej tack at once; Starta
  // samarbetet, Fortsätt, Ändra deadline and an answer to a change wait for the computer.
  ...Object.fromEntries(Object.entries(DEVICE_PRESSES).map(([name, kind]) => [name, ["decision", kind]])),
});
/** What every other name is answered (§10.12). */
export const ONLY_COMPUTER = "bara när datorn är på";

/**
 * *Öppna med…* (§10.10): only for these, where both the airlock's look at the bytes (its label)
 * and the name's extension say that type.
 */
export const OPEN_TYPES = Object.freeze({
  PDF: ["application/pdf", ["pdf"]],
  PNG: ["image/png", ["png"]],
  JPEG: ["image/jpeg", ["jpg", "jpeg"]],
  GIF: ["image/gif", ["gif"]],
  text: ["text/plain", ["txt"]],
});
const OCTET = "application/octet-stream";
/** This owner's own unanswered friend requests at most (dap_share.MAX_ASKED, §11.12, 1.9). */
const MAX_ASKED = 50;
const SNIFF_BYTES = 8192;
const DAY = 24 * 3600 * 1000;
/** A phone the computer says is a device but whose box is not ready yet asks `get device` again this soon (§10.3). */
const ASK_AGAIN_MS = 5000;
/** What a forgotten computer leaves of a device: the page's own keys, not what they opened (§10.4). */
export const KEPT_ON_FORGET = Object.freeze(["wrap", "keep", "box", "install", "persisted"]);

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isHex = (v, n) => typeof v === "string" && v.length === n && /^[0-9a-f]+$/.test(v);
const isDapId = (v) => typeof v === "string" && /^dap:crypto:[0-9a-f]{16}$/.test(v);
const whole = (v) => Number.isSafeInteger(v) && v >= 0;
const ext = (name) => {
  const s = String(name || "");
  const dot = s.lastIndexOf(".");
  return dot === -1 ? "" : s.slice(dot + 1).toLowerCase();
};
/** In Node a timer of the page keeps no test waiting; in a browser this does nothing. */
const unref = (t) => {
  if (t && typeof t.unref === "function") t.unref();
  return t;
};
const randomHex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b < 16 ? "0" : "") + b.toString(16)).join("");

/* ------------------------------ what the page is ------------------------------ */

/** What the phone says it is (§10.2): from navigator.userAgentData, else the user agent; only shown, never trusted. */
export function platformOf(nav) {
  const n = nav || {};
  const data = n.userAgentData && typeof n.userAgentData.platform === "string" ? n.userAgentData.platform : "";
  const ua = typeof n.userAgent === "string" ? n.userAgent : "";
  const touchMac = /Macintosh/.test(ua) && n.maxTouchPoints > 1; // an iPad's Safari says it is a Mac
  if (/iPhone|iPad|iPod/.test(ua) || touchMac || /^iOS$/i.test(data)) return "ios";
  if (/Android/i.test(data) || /Android/.test(ua)) return "android";
  if (/macOS/i.test(data) || /Macintosh|Mac OS X/.test(ua)) return "mac";
  if (/Windows/i.test(data) || /Windows/.test(ua)) return "windows";
  if (/Linux|Chrome OS/i.test(data) || /Linux|X11|CrOS/.test(ua)) return "linux";
  return "other";
}

/** Whether this browser has what keeps keys safe (§10.2): Ed25519, X25519, HKDF and AES-KW in WebCrypto, keys that cannot be read out. */
export async function cryptoCan(subtle) {
  const s = subtle || (typeof crypto !== "undefined" ? crypto.subtle : null);
  if (!s) return false;
  try {
    await s.generateKey({ name: "Ed25519" }, false, ["sign", "verify"]);
    await s.generateKey({ name: "X25519" }, false, ["deriveBits"]);
    await s.importKey("raw", new Uint8Array(32), { name: "HKDF" }, false, ["deriveBits"]);
    await s.generateKey({ name: "AES-KW", length: 256 }, false, ["wrapKey", "unwrapKey"]);
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * What `get device` is told (§10.2, §10.3): `can` "1", or "0" with `why` (home, crypto, again, in
 * that order). Decided by what the browser does, never by its name: installed, or a promise to
 * keep what the page keeps; the keys; a key made by this version.
 */
export function canOf({ standalone, persisted, crypto: has, wrapped, platform }) {
  const out = { platform: platform || "other" };
  if (!(standalone === true || persisted === true)) return Object.assign(out, { can: "0", why: "home" });
  if (has !== true) return Object.assign(out, { can: "0", why: "crypto" });
  if (wrapped !== true) return Object.assign(out, { can: "0", why: "again" });
  return Object.assign(out, { can: "1" });
}

/* ------------------------------ handing a file out (§10.10) ------------------------------ */

/** The type *Öppna med…* gives a file, or null: one of OPEN_TYPES, named so by both its bytes and its name. */
export function openType(name, bytes, sniff = airlockDefault.sniff) {
  const head = bytes instanceof Uint8Array ? bytes.subarray(0, SNIFF_BYTES) : new Uint8Array(0);
  const sn = sniff(head, String(name || ""));
  if (!sn || sn.executable || !Object.prototype.hasOwnProperty.call(OPEN_TYPES, sn.label)) return null;
  const t = OPEN_TYPES[sn.label];
  return t[1].indexOf(ext(name)) !== -1 ? t[0] : null;
}

/**
 * What the page may offer for a file in hand, on the owner's press (§10.10):
 *   { program: true }                      a program: nothing, it waits for the computer
 *   { open: File | null, save: "share" | "download" | null, file: File (octet-stream) }
 * `open` is a File of an OPEN_TYPES type the share sheet takes; `save` is the share sheet with
 * plain bytes, else a download, else nothing.
 */
export function handOut(name, bytes, { nav, FileImpl, canDownload = false, sniff = airlockDefault.sniff } = {}) {
  const head = bytes.subarray(0, SNIFF_BYTES);
  const sn = sniff(head, String(name || ""));
  if (!sn || sn.executable) return { program: true, open: null, save: null, file: null };
  const F = FileImpl || (typeof File === "function" ? File : null);
  const n = nav || {};
  const can = (f) => {
    try {
      return !!(f && typeof n.share === "function" && typeof n.canShare === "function" && n.canShare({ files: [f] }));
    } catch (e) {
      return false;
    }
  };
  const type = openType(name, bytes, sniff);
  let open = null;
  if (type && F) {
    const f = new F([bytes], name, { type });
    if (can(f)) open = f;
  }
  const file = F ? new F([bytes], name, { type: OCTET }) : null;
  const save = can(file) ? "share" : canDownload ? "download" : null;
  return { program: false, open, save, file };
}

/* ------------------------------ the door (§10.12) ------------------------------ */

const policyKey = (p) => [p.audience, p.valid_until].concat((p.items || []).map((it) => it.id)).join("|");
const refusal = (error) => ({ status: 403, body: { error } });

/**
 * The screen's door, answered by the device. `core` is device-core.js's device (or a fake one in a
 * test), `owner` { dap_id }, `computerName()` what the pairing calls the computer, `persisted()`
 * whether the browser promised to keep the page's storage. Gives { transport, ask, download,
 * upload, removeFile, refused, busy }. `ask` gives { status, body } as the agent's API does;
 * `transport` the body, as the screen reads it.
 */
export function createDoor({ core, owner, computerName = () => "", persisted = () => false, now = () => Date.now(), ownerPage = false, noComputer = () => false, extra = null, more = null } = {}) {
  const refused = []; // every name answered 403: none, when the screen is as it should be (a test reads it)
  let working = 0; // presses and files on their way

  const view = () => core.view();
  const screen = () => view().screen || { friends: {}, blocked: [], asked: {}, shares: [], live: false, me_name: "", devices: {}, state_shut: [] };
  const nameOf = (dapId) => {
    const s = screen();
    if (isObject(s.friends[dapId])) return s.friends[dapId].display_name;
    if (typeof s.asked[dapId] === "string") return s.asked[dapId];
    return dapId;
  };
  const deviceName = (key) => {
    const n = screen().devices[key];
    return typeof n === "string" && n ? n : "Telefon";
  };
  const entryOf = (place, name, size, modified) => {
    const v = view();
    const rows = place === "received" ? v.received.map((r) => Object.assign({ place: "received" }, r)) : v.files;
    return rows.find((f) => f.place === place && f.name === name && (!whole(size) || f.size_bytes === size) && (!whole(modified) || f.modified === modified)) || null;
  };
  const policies = () =>
    screen().shares.map((s) => ({
      id: s.id,
      audience: s.to === "friends" ? "FRIENDS" : "LISTED",
      listed: s.to === "friends" ? null : s.to.slice(),
      valid_until: s.until,
      context: null,
      items: (s.items || []).map((it) => {
        const e = view().files.find((f) => f.id === it.entry);
        return { id: it.entry, filename: e ? e.name : typeof it.title === "string" ? it.title : it.entry };
      }),
    }));

  /** The state as the screen reads it, for a device (§10.12). */
  function state() {
    const v = view();
    const s = screen();
    const pendingFor = {};
    (v.pending_for || []).forEach((x) => {
      pendingFor[x] = true;
    });
    const contacts = Object.keys(s.friends)
      .sort()
      .map((id) => {
        const f = s.friends[id];
        // `level` only where the computer's state list knows levels (device-core screenOf, honest-M2).
        const c = { dap_id: id, display_name: f.display_name, lane: "friend", receive_without_button: f.receive_without_button === true, paused: f.paused || null, device_pending: !!pendingFor[id] };
        if (typeof f.level === "number") c.level = f.level;
        return c;
      });
    // Part 3b-4 (§11.12, 1.5, 1.6): a request accepted on a device, and the yes of somebody asked,
    // among the friends with *Görs när datorn är på* until the owner key has done them.
    const rq = v.requests || { answers: false, waiting: [], answered: [], yes: [], held: 0 };
    for (const r of [].concat(rq.answered || [], rq.yes || [])) {
      if (contacts.some((c) => c.dap_id === r.dap_id)) continue;
      contacts.push({ dap_id: r.dap_id, display_name: r.display_name || r.dap_id, lane: "friend", receive_without_button: false, level: 2, paused: null, device_pending: true, accepted: true });
    }
    const inbox = v.notes.map((n) => {
      const checkedOk = n.checked === true;
      const check = checkedOk ? null : n.what === "take" && (n.why === null || n.why === "day") ? "fetch" : "wait";
      return {
        id: n.slot,
        status: "held",
        lane: "friend",
        item: { filename: typeof n.name === "string" && n.name ? n.name : "—", size_bytes: whole(n.size_bytes) ? n.size_bytes : 0 },
        sender: { dap_id: n.from, display_name: nameOf(n.from) },
        received_at: n.issued_at || v.as_of || formatTime(now()),
        report: { colour: checkedOk ? n.colour : "", executable: !!n.executable, findings: n.findings || [], notes: n.notes || [], what: "" },
        check,
        why: n.why || null,
        device_pending: !!pendingFor[n.slot],
      };
    });
    const others = Object.keys(s.devices).filter((k) => k !== core.public_key);
    const refusedRows = (v.refused || []).map((r) => {
      let d = null;
      try {
        d = JSON.parse(r.what);
      } catch (e) {
        d = null;
      }
      return { n: r.n, word: r.word, kind: d && typeof d.kind === "string" ? d.kind : null, name: d && isDapId(d.dap_id) ? nameOf(d.dap_id) : null };
    });
    const sh = v.shut;
    const waitingFor = v.notes.filter((n) => !n.checked && !(n.what === "take" && (n.why === null || n.why === "day"))).length + v.received.length;
    const library = v.files.some((f) => f.place === "library");
    return {
      me: {
        dap_id: owner.dap_id,
        display_name: s.me_name || computerName() || "",
        remote: true,
        device: {
          // "none": a tablet of an owner with only a phone (§11.6), which has no computer to wait for.
          computer: noComputer() ? "none" : "not-answering",
          as_of: v.as_of,
          shut: !!sh,
          shut_by: sh && sh.shut_by ? { key: sh.shut_by, name: sh.shut_by === "owner" ? null : deviceName(sh.shut_by) } : null,
          shut_back: !!(sh && sh.shut_back),
          shut_set: (v.shut_set || []).map((k) => ({ key: k, name: deviceName(k), by: null, at: null, signed: s.state_shut.indexOf(k) !== -1 })),
          pending: v.pending,
          refused: refusedRows,
          waiting_for_computer: waitingFor,
          stored: persisted() === true,
          day_bytes: whole(v.day_bytes) ? v.day_bytes : null,
          this: { key: core.public_key, name: deviceName(core.public_key) },
          others: others.map((k) => ({ key: k, name: deviceName(k), shut: (v.shut_set || []).indexOf(k) !== -1 })),
        },
        endpoint: { host: "", port: "" },
        relay: null,
        relay_status: "",
        version: "",
        folder: "Delat",
        received: "Mottaget",
        library: library ? "Bibliotek" : "",
        files: { put: ["share", "library"], remove: true },
        live_folder: s.live === true,
        live_files: v.files.filter((f) => f.place === "share").length,
        can_open: false,
        can_open_folder: false,
        can_quit: false,
        discovery: false,
      },
      contacts,
      inbox,
      // Part 3b-4 (§11.12, 1.5): the requests that wait, as every device shows them; answered here
      // only when the owner key does `accept` and `decline` (the state's `answers`, 1.2).
      friend_requests: rq.answers ? (rq.waiting || []).map((r) => ({ dap_id: r.dap_id, display_name: r.display_name, at: r.at })) : [],
      requests_held_back: whole(rq.held) ? rq.held : 0,
      met: [],
      sessions: [],
      blocked: s.blocked.map((id) => ({ dap_id: id, display_name: id })),
      asked: Object.keys(s.asked).sort(),
      asked_names: Object.assign({}, s.asked),
      policies: policies(),
      // Build step 5 (docs/AGENTS.md §3.8, §7.3): only when the owner key writes the state's projects.
      ...(Array.isArray(v.projects) ? { projects: v.projects } : {}),
      shelves: [],
      advisor: null,
      today: null,
      journal: [],
      left: [],
    };
  }

  const ok = (more) => ({ status: 200, body: Object.assign({ ok: true }, more || {}) });
  const no = (e) => {
    if (e instanceof DeputyNo) return { status: 200, body: { ok: false, error: e.word } };
    if (e && e.device) return { status: 200, body: { ok: false, error: e.message || e.code } };
    throw e;
  };
  async function decide(kind, members) {
    try {
      const d = await core.decide(kind, members);
      // On the owner's page the owner key does it at once (§11): nothing waits for a computer.
      return ok({ later: !ownerPage, n: d && d.n });
    } catch (e) {
      return no(e);
    }
  }

  const POST = {
    release: async (b) => {
      try {
        const r = await core.letIn(String(b.delivery_id));
        return ok({ full: !!(r && r.full), until: r ? r.until : null });
      } catch (e) {
        return no(e);
      }
    },
    discard: async (b) => {
      try {
        const r = await core.discard(String(b.delivery_id));
        return ok({ freed: !(r && r.freed === false) });
      } catch (e) {
        return no(e);
      }
    },
    // Part 3b-4 (§11.12, 1.6): a request answered on a device is a decision; the key is the one this device read.
    friends: (b) => {
      const rq = view().requests;
      const r = isDapId(b.dap_id) && rq && rq.answers ? (rq.waiting || []).find((x) => x.dap_id === b.dap_id) : null;
      return r ? decide("accept", { dap_id: r.dap_id, key: r.key, display_name: [...String(r.display_name || r.dap_id)].slice(0, 64).join("") }) : Promise.resolve(ok({ ok: false, error: "ingen sådan förfrågan" }));
    },
    "friends/decline": (b) => {
      const rq = view().requests;
      const r = isDapId(b.dap_id) && rq && rq.answers ? (rq.waiting || []).find((x) => x.dap_id === b.dap_id) : null;
      return r ? decide("decline", { dap_id: r.dap_id }) : Promise.resolve(ok({ ok: false, error: "ingen sådan förfrågan" }));
    },
    "friends/block": (b) => (isDapId(b.dap_id) ? decide("block", { dap_id: b.dap_id }) : ok({ ok: false })),
    "friends/unblock": (b) => (isDapId(b.dap_id) ? decide("unblock", { dap_id: b.dap_id }) : ok({ ok: false })),
    "friends/remove": (b) => (isDapId(b.dap_id) ? decide("remove", { dap_id: b.dap_id }) : ok({ ok: false })),
    // A remote may only turn the standing yes off (docs/REMOTE.md §4), and so may a device.
    "friends/direction": (b) => (b.receive_without_button !== false ? Promise.resolve(refusal("bara på datorn")) : isDapId(b.dap_id) ? decide("standing-off", { dap_id: b.dap_id, paused: null }) : ok({ ok: false })),
    // A friend's level (docs/AGENTS.md §2.6): lowered from any device at once (`level-down`, which this
    // device applies to what it lets in and the grants it signs before the computer follows); a raise
    // only on the computer's own screen or the owner page of an owner with only a phone.
    "friends/level": (b) => {
      const level = b.level;
      if (!isDapId(b.dap_id) || (level !== 1 && level !== 2 && level !== 3)) return Promise.resolve(ok({ ok: false, error: "nivån är 1, 2 eller 3" }));
      const f = screen().friends[b.dap_id];
      if (!f) return Promise.resolve(ok({ ok: false, reason: "inte en vän" }));
      const now = typeof f.level === "number" ? friendLevel(f) : f.receive_without_button === true ? 2 : 1;
      // Level 1 from a paused line (*OK*) clears the pause mark, as before levels (honest-M3); and a
      // computer from before levels knows no `level-down` (honest-M2): both are `standing-off` with
      // no mark, level 1 on every applier.
      if (level === 1 && (f.paused || (typeof f.level !== "number" && now > 1))) return decide("standing-off", { dap_id: b.dap_id, paused: null });
      if (level > now) return Promise.resolve(refusal("bara på datorn"));
      if (level === now) return Promise.resolve(ok({ ok: true, level: now }));
      return decide("level-down", { dap_id: b.dap_id, level });
    },
    "friends/unask": (b) => (isDapId(b.dap_id) ? decide("unask", { dap_id: b.dap_id }) : ok({ ok: false })),
    "friends/ask": (b) => {
      if (!isDapId(b.dap_id)) return Promise.resolve(ok({ ok: false, error: "inte en adress" }));
      // MAX_ASKED over every device (§11.12, 1.9): the effective `asked` and every device's pending ask, today's sentence.
      const rq = view().requests;
      if (rq && Array.isArray(rq.asked) && rq.asked.indexOf(b.dap_id) === -1 && rq.asked.length >= MAX_ASKED) return Promise.resolve(ok({ ok: false, error: "du har " + MAX_ASKED + " obesvarade vänförfrågningar; vänta på svar innan du frågar fler" }));
      const name = typeof b.display_name === "string" && b.display_name.trim() ? [...b.display_name.trim()].slice(0, 64).join("") : b.dap_id;
      return decide("ask", { dap_id: b.dap_id, display_name: name });
    },
    // A share from a phone is for friends, or names them (the `share` decision, §10.9): no code, no context, no one met in person.
    policy: async (b) => {
      if (b.audience !== "FRIENDS" && b.audience !== "LISTED") return refusal(ONLY_COMPUTER);
      if (b.context || b.code) return refusal(ONLY_COMPUTER);
      const names = Array.isArray(b.files) ? b.files.filter((x) => typeof x === "string") : [];
      const items = [];
      const skipped = [];
      for (const n of names) {
        const e = view().files.find((f) => f.place === "share" && f.name === n);
        if (e && items.length < 40) items.push({ entry: e.id, filename: e.name });
        else skipped.push(n);
      }
      if (!items.length) return { status: 200, body: { error: "inga filer" } };
      let to = "friends";
      if (b.audience === "LISTED") {
        to = (Array.isArray(b.listed) ? b.listed : []).filter(isDapId).filter((x, i, a) => a.indexOf(x) === i).slice(0, 50);
        if (!to.length) return { status: 200, body: { error: "inga adresser" } };
      }
      const hours = Number.isFinite(b.hours) && b.hours > 0 ? Math.min(b.hours, 720) : 24;
      const id = randomHex(8);
      const until = formatTime(now() + Math.round(hours * 3600000));
      try {
        await core.decide("share", { id, to, items: items.map((it) => ({ entry: it.entry })), until });
      } catch (e) {
        return no(e);
      }
      const policy = { id, audience: b.audience, listed: to === "friends" ? null : to, valid_until: until, items: items.map((it) => ({ id: it.entry, filename: it.filename })) };
      return { status: 200, body: { index: policies().length - 1, policy, skipped, later: !ownerPage } };
    },
    // The share named as the screen last saw it (`what`, its policyKey), or by its place in the list.
    "policy/remove": (b) => {
      const list = policies();
      let p = typeof b.what === "string" ? list.find((x) => policyKey(x) === b.what) : null;
      if (!p && typeof b.what !== "string" && whole(b.index)) p = list[b.index] || null;
      return p ? decide("stop-share", { id: p.id }) : Promise.resolve(ok({ ok: false }));
    },
    // *Stoppa alla* on a friend's page: every share that names only that friend.
    "policy/remove_for": async (b) => {
      if (!isDapId(b.dap_id)) return ok({ ok: false });
      let removed = 0;
      for (const p of policies()) {
        if (!(p.listed && p.listed.length && p.listed.every((x) => x === b.dap_id))) continue;
        const r = await decide("stop-share-for", { id: p.id, dap_id: b.dap_id });
        if (r.body.ok) removed++;
      }
      return ok({ removed });
    },
    "files/remove": async (b) => {
      const e = entryOf(String(b.place), String(b.name), b.size, b.modified);
      if (!e) return { status: 404, body: { error: "finns inte" } };
      try {
        const r = await core.remove(e.id);
        return ok({ where: "cloud", freed: !(r && r.freed === false), later: !!(r && r.later) });
      } catch (err) {
        return no(err);
      }
    },
    "device/shut": async (b) => {
      if (!isHex(b.key, 64)) return ok({ ok: false });
      try {
        await core.shut(b.key);
        return ok();
      } catch (e) {
        return no(e);
      }
    },
    "device/shut_back": async () => {
      try {
        await core.shutBack();
        return ok();
      } catch (e) {
        return no(e);
      }
    },
    "device/fetch": async (b) => {
      try {
        const n = await core.check(String(b.slot));
        return ok({ checked: !!(n && n.checked), held: n && n.held ? n.held : null });
      } catch (e) {
        return no(e);
      }
    },
    "device/day_bytes": async (b) => {
      if (!whole(b.n)) return ok({ ok: false });
      await core.setDayBytes(b.n);
      return ok();
    },
    "ai/remove": (b) => (typeof b.id === "string" && /^[0-9a-f]{16}$/.test(b.id) ? decide("ai-remove", { conn: b.id }) : ok({ ok: false })),
    ...Object.fromEntries(Object.keys(DEVICE_PRESSES).map((name) => [name, (b) => projectPress(name, b)])),
  };

  /**
   * A project's press on a device (docs/AGENTS.md §4.5, §7.3): the decision of its kind about the
   * row the screen showed, as the effective state has it now. Narrowing ones act at once; widening
   * ones wait (`later`, *Görs när datorn är på*).
   */
  function projectPress(name, b) {
    const rows = view().projects;
    if (!Array.isArray(rows)) return Promise.resolve(refusal(ONLY_COMPUTER));
    const shown = rows.find((p) => p.id === b.id) || null;
    const row = shown ? { id: shown.id, state: shown.state, round: shown.round ? shown.round.n : 0, round_hash: shown.round ? shown.round.hash : null, round_from: shown.round ? (shown.round.from_me ? "me" : "friend") : null, paused_by: shown.paused_by, change: shown.change ? shown.change.hash : null, deadline: shown.my_deadline } : null;
    const r = pressDecision(name, b, row, { parseTime, formatTime });
    if (r.error) return Promise.resolve(r.error === ONLY_COMPUTER ? refusal(ONLY_COMPUTER) : ok({ ok: false, error: r.error }));
    return decide(r.kind, r.members);
  }

  /** One question of the screen's, answered as the agent's API answers it: { status, body }. */
  async function ask(method, name, body) {
    const how = String(method || "GET").toUpperCase();
    const b = isObject(body) ? body : {};
    if (how === "GET") {
      if (name === "state") return { status: 200, body: stateOut() };
      if (name === "ping") return { status: 200, body: { ok: true } };
      if (name === "files") {
        const place = String(b.place);
        const v = view();
        if (place === "received") return { status: 200, body: { place, files: v.received.map((r) => ({ name: r.name, size: r.size_bytes, modified: whole(r.modified) ? r.modified : 0, waits: true })) } };
        const pid = projectOfPlace(place);
        if (pid) {
          // A project's files on the phone (docs/AGENTS.md §3.8, §7.1): my side's, as the vault holds them, by path.
          const p = (v.projects || []).find((x) => x.id === pid);
          if (!p) return { status: 404, body: { error: "ingen sådan plats" } };
          return { status: 200, body: { place, project: { id: p.id, name: p.name, friend_name: p.friend_name }, files: core.projectFiles(pid).map((f) => ({ name: f.path, size: f.size_bytes, modified: whole(f.modified) ? f.modified : 0, kind: f.kind })) } };
        }
        if (place !== "share" && place !== "library") return { status: 404, body: { error: "ingen sådan plats" } };
        return { status: 200, body: { place, files: v.files.filter((f) => f.place === place).map((f) => ({ name: f.name, size: f.size_bytes, modified: whole(f.modified) ? f.modified : 0, later: !!f.later, held: !!f.held })) } };
      }
      if (name === "folder") {
        return { status: 200, body: { folder: "Delat", files: view().files.filter((f) => f.place === "share").map((f) => ({ filename: f.name, kind: f.kind, size_bytes: f.size_bytes, shareable: true })) } };
      }
    } else if (extra && Object.prototype.hasOwnProperty.call(extra, name)) {
      working++;
      let r;
      try {
        r = await extra[name](b);
      } finally {
        working--;
      }
      // `undefined`: the owner's page hands the press on to what a device does (owner.js, a name both answer).
      if (r !== undefined || !Object.prototype.hasOwnProperty.call(POST, name)) return r;
      working++;
      try {
        return await POST[name](b);
      } finally {
        working--;
      }
    } else if (Object.prototype.hasOwnProperty.call(POST, name)) {
      working++;
      try {
        return await POST[name](b);
      } finally {
        working--;
      }
    }
    refused.push(how + " " + name);
    return refusal(ONLY_COMPUTER);
  }
  /** The state, with what the owner's page adds (owner.js, §11). */
  const stateOut = () => (more ? more(state()) : state());

  return {
    ask,
    /** What the screen asks through: the body, a refusal included, as remote-core's transport gives it. */
    transport: (method, name, body) => ask(method, name, body).then((a) => a.body),
    state: stateOut,
    refused,
    busy: () => working > 0,
    /** A file of the vault to the phone (an own file, or one let in), whole and checked (§10.10). Gives { name, size, bytes }. */
    async download({ place, name, onProgress = null }) {
      const pid = projectOfPlace(String(place));
      if (pid) {
        // Fetched when the owner opens it, kept within the phone's project budget (§3.8).
        working++;
        try {
          const r = await core.projectFile(pid, String(name), { onProgress: onProgress ? (got, total) => onProgress(got, total) : null });
          return { name: r.name, size: r.bytes.length, bytes: r.bytes };
        } catch (e) {
          if (e && e.device) throw Object.assign(new Error("finns inte"), { code: "refused", status: 404, remote: true });
          throw e;
        } finally {
          working--;
        }
      }
      const e = entryOf(String(place), String(name));
      if (!e) throw Object.assign(new Error("finns inte"), { code: "refused", status: 404, remote: true });
      working++;
      try {
        const bytes = await core.fetchEntry(e.id, { onProgress: onProgress ? (got, total) => onProgress(got, total) : null });
        return { name: e.name, size: bytes.length, bytes };
      } finally {
        working--;
      }
    },
    /** A file from the phone into the vault (§10.7): sealed, put from `have`, written in a head. */
    async upload({ data, name, place = "share", onProgress = null }) {
      working++;
      try {
        const entry = await core.add({ name, place, data, onProgress: onProgress ? (sent, total) => onProgress(sent, total, false) : null });
        return { name: entry ? entry.name : name, size: entry ? entry.size_bytes : data.size };
      } catch (e) {
        throw Object.assign(new Error(e.message), { code: e.code === "too-big" ? "too-big" : "refused", status: 403, remote: true, device: e.code || null });
      } finally {
        working--;
      }
    },
    /** *Ta bort* on a file (§10.7): withdrawn, the grants, the removal, the drop. Gives { where: "cloud", freed }. */
    async removeFile({ place, name, size, modified }) {
      const a = await ask("POST", "files/remove", { place, name, size, modified });
      if (a.status === 404) throw Object.assign(new Error(""), { code: "refused", status: 404, remote: true });
      if (!a.body.ok) throw Object.assign(new Error(a.body.error || ""), { code: "refused", status: 403, remote: true });
      return { where: "cloud", folder: null, freed: a.body.freed, later: true };
    },
  };
}

/* ------------------------------ the page as a device (§10.1) ------------------------------ */

/** What device-core does, one at a time: a sync and a press, or two presses, never write over each other's heads and grants. */
const SERIAL = ["start", "takeDevice", "sync", "resume", "flushHeads", "add", "cancel", "remove", "decide", "shut", "shutBack", "check", "letIn", "discard", "fetchEntry", "projectFile", "setDayBytes"];
export function oneAtATime(core) {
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

/**
 * The switch (§10.1) and everything the page does as a device. `store` is the device's storage
 * (device-store.js in the page), `nav` and `win` the browser's navigator and window (for the
 * share sheet, persist(), display-mode), `limits` window.DAP_DEVICE_LIMITS (may only lower),
 * `onMode(mode, why)` told "device", "remote" (why "back" when it was a device), "gone",
 * `onChange()` whenever what the screen shows may have changed.
 */
export function createDevicePage({ store, nav = typeof navigator !== "undefined" ? navigator : {}, win = typeof window !== "undefined" ? window : {}, limits: lower = null, onMode = null, onChange = null, now = () => Date.now(), createDeviceImpl = createDevice, WebSocketImpl, config = null, takeOverImpl = takeOverDefault } = {}) {
  const limits = deviceLimits(lower);
  const platform = platformOf(nav);
  let remote = null;
  let core = null;
  let coreOf = null; // the owner's dap_id core was made for
  let making = null;
  let mode = "remote";
  let door = null;
  let crypto1 = null;
  let persisted = false;
  let settleFrom = null;
  let settleTimer = null;
  let syncTimer = null;
  let syncing = null;
  let active = true;
  let lastAsk = 0;
  let asking = null;
  let lastError = null;
  let againTimer = null;
  // A tablet of an owner with only a phone (§11.6): a device always. There is no computer to be a
  // remote of; the owner's page answered its pairing and `get device` once, with `always`.
  let always = false;

  let headTimer = null;
  /** The head of files added one after another (§10.7, PAGE_HEAD_EVERY): written when its time is up, one at a time with the rest. */
  const headSoon = () => {
    const ms = core && typeof core.headDue === "function" ? core.headDue() : null;
    if (ms === null || headTimer) return;
    headTimer = unref(
      setTimeout(() => {
        headTimer = null;
        if (core && mode === "device") core.flushHeads().then(headSoon, (e) => {
          lastError = e;
        });
      }, ms + 20)
    );
  };
  const tell = () => {
    headSoon();
    if (onChange) {
      try {
        onChange();
      } catch (e) {
        /* the page's display */
      }
    }
  };
  const say = (m, why) => {
    if (onMode) {
      try {
        onMode(m, why || null);
      } catch (e) {
        /* the page's display */
      }
    }
  };
  const hasCrypto = () => {
    if (!crypto1) crypto1 = cryptoCan(typeof crypto !== "undefined" ? crypto.subtle : null);
    return crypto1;
  };
  const standalone = () => {
    try {
      return nav.standalone === true || !!(win.matchMedia && win.matchMedia("(display-mode: standalone)").matches);
    } catch (e) {
      return false;
    }
  };

  /** The device's own key, made by this version where the browser can keep it (§10.2, §10.4); otherwise the remote's. */
  async function createIdentity() {
    if (await hasCrypto()) return makeDeviceIdentity(store);
    return createIdentityDefault();
  }

  /** The device for this owner, made once (its box key with it); a page that was another owner's forgets that one's vault first. */
  function ensureCore(owner) {
    if (core && coreOf === owner.dap_id) return Promise.resolve(core);
    if (!making) {
      making = (async () => {
        if (!(await hasCrypto())) return null;
        const id = await remote.identity();
        const of = await store.get("of");
        if (of && of !== owner.dap_id) await store.wipe(KEPT_ON_FORGET);
        await store.put("of", owner.dap_id);
        persisted = (await store.get("persisted")) === true;
        always = (await store.get("always")) === true;
        if (core) core.close();
        // The deputy's door (§10.5): the card's `web` when it names one, else the door this page reaches the
        // computer through (the pairing's relay: a deputy runs beside its owner's relay, §9.1), else wss:// and the relay's host.
        const via = typeof owner.relay === "string" ? owner.relay : remote && remote.pairing && typeof remote.pairing.relay === "string" ? remote.pairing.relay : null;
        core = oneAtATime(createDeviceImpl({ storage: store, identity: id, owner: { dap_id: owner.dap_id, public_key: owner.public_key }, door: via, platform, limits: lower, onChange: tell, WebSocketImpl }));
        coreOf = owner.dap_id;
        door = createDoor({ core, owner, computerName: () => (remote && remote.pairing ? remote.pairing.name : ""), persisted: () => persisted, now, noComputer: () => always });
        await core.start();
        return core;
      })().finally(() => {
        making = null;
      });
    }
    return making;
  }
  const ownerOf = () => (remote && remote.pairing ? { dap_id: remote.pairing.dap_id, public_key: remote.pairing.public_key, relay: remote.pairing.relay } : null);

  /** What OWNER_HELLO says besides (§10.2): the box key, once its write is done, and the platform. */
  async function hello(to) {
    if (!to || !isHex(to.public_key, 64)) return null;
    // A pairing with another computer (a code scanned): its OWNER_HELLO gets the page's own box key,
    // and nothing of the vault this page holds for the first computer is touched before the new
    // pairing is made and kept (ensureCore wipes then, from `get device` to the new computer).
    const of = await store.get("of");
    if (of && of !== to.dap_id) {
      const b = await store.get("box");
      return b && isHex(b.public_key, 64) ? { box_key: b.public_key, platform } : null;
    }
    const c = await ensureCore(to);
    return c ? c.helloFields() : null;
  }

  /** `can` and its `why` for `get device` (§10.2): asks the browser to keep the page's storage once, and keeps the answer. */
  async function fields() {
    if (!persisted && nav.storage && typeof nav.storage.persist === "function") {
      try {
        persisted = (await nav.storage.persist()) === true;
      } catch (e) {
        persisted = false;
      }
      try {
        await store.put("persisted", persisted);
      } catch (e) {
        /* asked again next time */
      }
    }
    const id = remote ? await remote.identity() : null;
    return canOf({ standalone: standalone(), persisted, crypto: await hasCrypto(), wrapped: !!(id && id.wrapped), platform });
  }

  /** `get device` over the owner's channel (§10.3): with no vault key, a box wanted, a card behind, or once a day. */
  function askDevice(force) {
    if (asking || !remote) return asking;
    const owner = ownerOf();
    if (!owner) return null;
    asking = (async () => {
      let c = await ensureCore(owner);
      const v = c ? c.view() : null;
      if (!force && v && v.device && !v.wants_box && !v.behind && now() - lastAsk < DAY) return;
      const f = await fields();
      const a = await remote.ask("GET", "device", f);
      lastAsk = now();
      if (c && a && a.status === 200 && isObject(a.body) && (await store.get("owner"))) {
        // A page that was the owner with only a phone, paired to the computer that took over with its
        // code (docs/CLOUD.md §11.6): it is the owner until a card signed by the owner key names its
        // device key; then everything it kept as the owner goes, and it is a device as any phone is.
        const id = await remote.identity();
        if (!(await leaveOwner(store, a.body, { device_key: id ? id.public_key : null, now }))) {
          tell();
          return;
        }
        core.close();
        core = null;
        coreOf = null;
        c = await ensureCore(owner);
        if (!c) return;
      }
      if (c && a && a.status === 200 && isObject(a.body)) {
        await c.takeDevice(a.body);
        if (a.body.always === true && c.view().device) {
          // The owner's page (§11.6): a device from now on, and the page it paired with is not knocked for again.
          always = true;
          await store.put("always", true);
          stayDevice();
          tell();
          return;
        }
        // A device on the newest card whose vault key is not sealed yet (just after a removal, §10.3): asked again soon.
        if (a.body.device === true && !c.view().device) {
          clearTimeout(againTimer);
          againTimer = unref(
            setTimeout(() => {
              if (mode === "remote" && remote && remote.state.phase === "connected") askDevice(true);
            }, ASK_AGAIN_MS)
          );
        }
      }
      tell();
    })()
      .catch((e) => {
        lastError = e;
      })
      .finally(() => {
        asking = null;
      });
    return asking;
  }

  /* ---- the successor (docs/CLOUD.md §11.8) ---- */

  let lastLook = null; // when this page last checked the succession it holds
  let lookingNow = null;
  let toldTakeOver = null; // the check the screen was last told of
  /**
   * While the computer does not answer, a page that holds a succession checks it before it offers
   * anything (§11.8): at most once a SUCCESSOR_LOOK (or now, `force`), and only once the newest card
   * it holds has run out SUCCESSOR_WAIT ago (device-core.js takeOverCheck knocks for nobody before).
   * When it holds, the screen is told (`onMode("takeover", { since })`), and asks the owner.
   */
  function lookTakeOver(force) {
    if (lookingNow) return lookingNow;
    const c = core;
    if (!c || typeof c.takeOverCheck !== "function" || !c.view().successor) return Promise.resolve(null);
    if (!force && lastLook !== null && now() - lastLook < limits.SUCCESSOR_LOOK) return Promise.resolve(c.view().take_over);
    lastLook = now();
    lookingNow = c
      .takeOverCheck()
      .then((info) => {
        if (info && info.holds && (!toldTakeOver || toldTakeOver.checked_at !== info.checked_at)) {
          toldTakeOver = info;
          say("takeover", { since: info.since });
        }
        return info;
      })
      .catch((e) => {
        lastError = e;
        return null;
      })
      .finally(() => {
        lookingNow = null;
      });
    return lookingNow;
  }

  /**
   * *Ja, fortsätt härifrån* (§11.8): the page becomes an owner with only a phone under a new address
   * (owner-core.js takeOver), on a check made within SUCCESSOR_ASKED. The device stops; the screen
   * then opens the page as the owner (owner.js), whose first turn writes the heads, the card and the
   * grants at the new deputy and takes the old inbox. Gives { dap_id, public_key, device }.
   */
  async function takeOver() {
    const cfg = config || {};
    // A take-over whose deputy the service made, cut before the owner's records were all written:
    // the owner's yes was given; it is finished from what `taking` kept, with no check and no
    // second `make`, before the device's records (which step 5 may have begun to replace) are read.
    const resume = await takingMade(store);
    if (resume) {
      const id0 = await remote.identity();
      const made0 = await takeOverImpl(store, { identity: id0, old: resume, askedAt: null, service: cfg.service || null, door: cfg.door || null, WebSocketImpl, now, limits: lower });
      stopAsDevice();
      return made0;
    }
    const owner = ownerOf();
    if (!owner) throw deviceError("none", "no computer is paired");
    const c = await ensureCore(owner);
    if (!c) throw deviceError("crypto", "this browser cannot keep the keys");
    let info = c.view().take_over;
    if (!info || !info.holds || now() - info.asked_at > limits.SUCCESSOR_ASKED) info = await lookTakeOver(true);
    if (!info || !info.holds) throw deviceError(info && info.word ? info.word : "none", "the succession does not hold now");
    const id = await remote.identity();
    let made;
    try {
      made = await takeOverImpl(store, { identity: id, old: { dap_id: owner.dap_id, public_key: owner.public_key }, askedAt: info.asked_at, service: cfg.service || null, door: cfg.door || null, WebSocketImpl, now, limits: lower });
    } catch (e) {
      // Cut after the service made the deputy (a write that failed, the quota): the device's records
      // may be half replaced and the old deputy takes only drops from this key. The device stops
      // here; the screen offers *Försök igen*, which finishes it (takingMade).
      if (await takingMade(store).catch(() => null)) stopAsDevice();
      throw e;
    }
    stopAsDevice();
    return made;
  }
  /** The page is the new owner's from here: the device and its line to the old computer stop. */
  function stopAsDevice() {
    clearTimeout(headTimer);
    clearInterval(syncTimer);
    clearInterval(settleTimer);
    clearTimeout(againTimer);
    if (core) core.close();
    core = null;
    coreOf = null;
    door = null;
    mode = "remote";
    if (remote && typeof remote.stop === "function") remote.stop();
  }

  const deviceable = () => {
    if (!core) return false;
    const v = core.view();
    return v.device === true && !v.removed;
  };

  /** Something on its way (§10.1, §10.4): a press, a file, what waits in `queue`, a sealing whose put was cut. */
  async function busy() {
    if (door && door.busy()) return true;
    if (core && typeof core.waiting === "function" && core.waiting() > 0) return true;
    if (syncing) return true;
    if (core && core.view().queue > 0) return true;
    try {
      return (await store.list("sealing/")).length > 0;
    } catch (e) {
      return false;
    }
  }

  function syncNow() {
    if (mode !== "device" || !core || syncing) return syncing;
    syncing = (async () => {
      await core.resume();
      await core.sync();
      await lookTakeOver();
    })()
      .catch((e) => {
        lastError = e;
      })
      .finally(() => {
        syncing = null;
        tell();
      });
    return syncing;
  }
  function loop() {
    clearInterval(syncTimer);
    syncTimer = unref(
      setInterval(() => {
        if (active) syncNow();
      }, Math.max(100, limits.PAGE_INBOX_EVERY))
    );
  }

  function becomeDevice() {
    if (mode === "device") return;
    mode = "device";
    settleFrom = null;
    if (remote && typeof remote.setRetry === "function") remote.setRetry(Math.max(1, limits.DEVICE_RETRY));
    loop();
    say("device");
    syncNow();
  }
  /** A device always (§11.6): the remote's line is let go, and nothing turns the page back into a remote. */
  function stayDevice() {
    if (remote && typeof remote.stop === "function") remote.stop();
    if (mode !== "device") becomeDevice();
  }
  function becomeRemote() {
    if (mode !== "device" || always) return;
    mode = "remote";
    clearInterval(syncTimer);
    syncTimer = null;
    clearInterval(settleTimer);
    settleTimer = null;
    settleFrom = null;
    if (remote && typeof remote.setRetry === "function") remote.setRetry(null);
    if (core) core.close();
    say("remote", "back");
    askDevice(false);
  }
  /** The computer answers again: a remote once it has answered for DEVICE_SETTLE and nothing is on its way (§10.1). */
  function settle() {
    if (settleFrom === null) settleFrom = now();
    if (settleTimer) return;
    settleTimer = unref(setInterval(async () => {
      if (mode !== "device" || settleFrom === null) {
        clearInterval(settleTimer);
        settleTimer = null;
        return;
      }
      if (now() - settleFrom >= limits.DEVICE_SETTLE && !(await busy())) becomeRemote();
    }, 250));
  }

  /**
   * A page opened while the computer is off (the icon opened again after iOS let the page go): the
   * device it kept for this pairing is taken in from its store, and it is a device at once (§10.1).
   */
  let waking = null;
  function wake() {
    if (core || waking) return waking;
    const owner = ownerOf();
    if (!owner) return null;
    waking = (async () => {
      if ((await store.get("of")) !== owner.dap_id) return;
      await ensureCore(owner);
      const s = remote ? remote.state : null;
      if (s && s.phase === "unreachable" && s.why === "offline" && mode === "remote" && deviceable()) becomeDevice();
    })()
      .catch((e) => {
        lastError = e;
      })
      .finally(() => {
        waking = null;
      });
    return waking;
  }

  /**
   * A file sealed here whose put was cut (the page closed mid-put) is put again whenever the page
   * holds one, a remote too: the deputy takes it, its head is written, and the computer places it
   * from the head (§10.7, step 4). Until then its row says *Väntar på att skickas*.
   */
  let resuming = null;
  function resumeKept() {
    if (resuming || mode !== "remote" || !core) return resuming;
    const v = core.view();
    if (!v.device || !v.sealing || !v.sealing.length) return null;
    resuming = core
      .resume()
      .then(() => core.flushHeads({ now: true }))
      .catch((e) => {
        lastError = e;
      })
      .finally(() => {
        resuming = null;
        tell();
      });
    return resuming;
  }

  /** Every state of the remote's main line (remote-core.js): where the switch is decided (§10.1). */
  function onRemoteState(s) {
    if (!s) return;
    if (always) {
      if (s.phase === "gone") return gone();
      if (s.phase === "none" || s.phase === "starting" || s.phase === "pairing") return;
      if (deviceable()) return stayDevice();
      const owner = ownerOf();
      if (owner)
        ensureCore(owner)
          .then(() => {
            if (deviceable()) stayDevice();
          })
          .catch((e) => {
            lastError = e;
          });
      return;
    }
    if (s.phase === "connected") {
      if (mode === "device") settle();
      else {
        const a = askDevice(false);
        Promise.resolve(a).then(resumeKept);
      }
      return;
    }
    settleFrom = null;
    // "The computer does not answer" is exactly `peer not registered` (§6.2): link.js calls it offline.
    if (s.phase === "unreachable" && s.why === "offline") {
      if (mode === "remote" && deviceable()) becomeDevice();
      else if (mode === "remote" && !core) Promise.resolve(wake()).then(() => lookTakeOver(false));
      else lookTakeOver(false);
      return;
    }
    if (s.phase === "gone") gone();
  }

  /** OWNER_NO `unknown` twice (§10.1): what waits in `queue` is posted, then the device forgets its keys and lists. */
  async function gone() {
    const c = core;
    const was = c && c.view().device ? "device" : "remote";
    mode = "remote";
    clearInterval(syncTimer);
    clearInterval(settleTimer);
    // What is still on its way: decisions in `queue`, decisions not posted (`pending` counts those
    // the computer has not applied), and files sealed here whose head is not in.
    const left = () => {
      const v = c.view();
      return { queue: v.queue, files: (v.sealing || []).map((f) => f.name) };
    };
    let sent = true;
    let unsent = { queue: 0, files: [] };
    if (c) {
      try {
        const v = c.view();
        if (v.device && (v.queue > 0 || (v.sealing && v.sealing.length))) {
          await c.resume();
          if (typeof c.flushHeads === "function") await c.flushHeads({ now: true });
          await c.sync();
        }
      } catch (e) {
        /* told below by what is left */
      }
      unsent = left();
      sent = unsent.queue === 0 && unsent.files.length === 0;
      c.close();
    }
    core = null;
    coreOf = null;
    door = null;
    // Forgotten at once only when nothing is left; otherwise only on the owner's *Glöm datorn* (forget()), §10.1.
    if (sent) {
      try {
        await store.wipe(KEPT_ON_FORGET);
      } catch (e) {
        /* what is left is useless without the pairing */
      }
    }
    say("gone", { sent, was, files: unsent.files, queue: unsent.queue });
  }

  return {
    createIdentity,
    hello,
    attach(r) {
      remote = r;
      // A tablet of an owner with only a phone opens as the device it is, without knocking for anybody (§11.6).
      store
        .get("always")
        .then((yes) => {
          if (yes !== true) return;
          always = true;
          const owner = ownerOf();
          if (!owner) return;
          return ensureCore(owner).then(() => {
            if (deviceable()) stayDevice();
          });
        })
        .catch((e) => {
          lastError = e;
        });
    },
    always: () => always,
    onRemoteState,
    mode: () => mode,
    view: () => (core ? core.view() : null),
    transport: (method, name, body) => (door ? door.transport(method, name, body) : Promise.reject(Object.assign(new Error("no device"), { code: "not-connected", remote: true }))),
    ask: (method, name, body) => door.ask(method, name, body),
    download: (o) => door.download(o),
    upload: (o) => door.upload(o),
    removeFile: (o) => door.removeFile(o),
    refused: () => (door ? door.refused.slice() : []),
    shutBack: () => door.ask("POST", "device/shut_back", {}),
    sync: syncNow,
    askDevice,
    /** §11.8: the check of the succession this page holds (now), and the take-over on the owner's yes. */
    lookTakeOver: () => lookTakeOver(true),
    takeOver,
    /** Whether a take-over the owner said yes to waits to be finished (owner-core.js takingMade). */
    takeOverBegun: async () => !!(await takingMade(store)),
    lastError: () => lastError,
    deviceName(key) {
      const v = core ? core.view() : null;
      return v && v.screen && typeof v.screen.devices[key] === "string" && v.screen.devices[key] ? v.screen.devices[key] : "";
    },
    /** The page in front or not: a device syncs only while it is looked at, and at once when it comes in front (§10.1). */
    setActive(on) {
      active = !!on;
      if (active && mode === "device") syncNow();
      // A page in the background may be closed at any moment: the head of the files that wait is written now (§10.7).
      if (!active && core && mode === "device" && typeof core.headDue === "function" && core.headDue() !== null) core.flushHeads({ now: true }).catch((e) => {
        lastError = e;
      });
      if (!active && store && typeof store.flush === "function") store.flush().catch(() => {});
    },
    /** *Glöm den här datorn*: the device forgets the vault with the computer; the page's own keys stay (§10.4). */
    async forget() {
      if (core) core.close();
      core = null;
      coreOf = null;
      door = null;
      mode = "remote";
      clearInterval(syncTimer);
      clearInterval(settleTimer);
      await store.wipe(KEPT_ON_FORGET);
    },
    handOut: (name, bytes, o) => handOut(name, bytes, Object.assign({ nav }, o || {})),
    limits,
    stop() {
      clearTimeout(headTimer);
      clearInterval(syncTimer);
      clearInterval(settleTimer);
      clearTimeout(againTimer);
      if (core) core.close();
    },
  };
}

export { deviceError, DECISION_KINDS };
export { openDeviceStore } from "./device-store.js";
