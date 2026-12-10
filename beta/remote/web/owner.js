/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * The page of an owner with only a phone (docs/CLOUD.md §11.1, §11.2, §11.6, §10.12): the same
 * screen (app.html) asks through `window.DAP_TRANSPORT`, and the page answers it itself, from the
 * vault, as the owner key, under the same names and in the same shapes as the computer's API. A
 * name that is not here is answered 403, and the state names nothing that leads to one.
 *
 *   const page = createOwnerPage({ store: openDeviceStore(), config: { service, door, web }, onChange });
 *   page.offer()               §11.1: { can, why } for *Gör min DAP-Share här*
 *   await page.make()          §11.2: the keys, the vault key, the first card; then start()
 *   await page.start()         an owner's page opened again: null when the store holds no owner,
 *                              or while it waits to be paired to a computer (`joining`, §11.6)
 *   await page.recover(code)   §11.7: a new page made the owner again from a recovery code; then start()
 *   page.makeCode(), page.confirmCode([a, b]), page.cancelCode()    §11.7: the code shown once and its check
 *   page.join(), page.cancelJoin(), page.joining()   §11.6: *Koppla till en dator*
 *   window.DAP_TRANSPORT = page.transport
 *
 * It builds on device.js's door (createDoor), which already answers what a device does, with the
 * owner key's word in place of a decision that waits for a computer: what the owner presses is
 * done at once (owner-core.js, device-core.js in the role "owner"). What it adds is the owner's
 * own: the address, the cloud's line, the live folder's question, the standing yes turned on, and
 * the tablets paired to this page.
 *
 * No DOM here: what it needs of the browser is handed in, so that Node runs it on a fake store.
 * No optional chaining, no ??: this module also loads on an older WebKit.
 */
import { createDoor, cryptoCan, handOut } from "./device.js";
import { deviceLimits, keptKeys, pageKeys } from "./device-core.js";
import { makeOwner, openOwner, ownerCan, ownerOf, recoverOwner } from "./owner-core.js";
import { createOwnerAgent } from "./agent-friends.js";
import { createMeetWindow, MEET_WINDOW } from "./meet-window.js";

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/**
 * The relay as agents dial it, for the code shown in person while the page has no deputy yet (with
 * one, the deputy's relay from the page's card): `config.dial` ({ host, port }), else the door's host
 * with the agents' port 8090 (docs/RELAY.md).
 */
function dialOf(config) {
  if (config && isObject(config.dial) && typeof config.dial.host === "string" && Number.isSafeInteger(config.dial.port)) return { host: config.dial.host, port: config.dial.port };
  const m = config && typeof config.door === "string" ? /^wss:\/\/([a-z0-9.-]+)(?::\d+)?(?:\/|$)/i.exec(config.door) : null;
  return m ? { host: m[1].toLowerCase(), port: 8090 } : null;
}
const whole = (v) => Number.isSafeInteger(v) && v >= 0;
const isHex = (v, n) => typeof v === "string" && v.length === n && /^[0-9a-f]+$/.test(v);
const isDapId = (v) => typeof v === "string" && /^dap:crypto:[0-9a-f]{16}$/.test(v);
const unref = (t) => {
  if (t && typeof t.unref === "function") t.unref();
  return t;
};

/** What the owner's page answers besides a device's (§11): each name and what it does. */
export const OWNER_POST = Object.freeze(["live", "friends/direction", "friends/level", "owner/pair", "owner/cancel", "owner/answer", "owner/remove", "owner/again", "owner/strangers", "owner/lost_seen"]);
/**
 * What the owner's page answers as the owner's agent (§11.3, part 3b-2's last third), under the
 * computer's own names and in its shapes: the meeting window's code, meeting, finding people and
 * being found, friend requests, *Se mapp* and *Hämta* into the page's airlock, a share with a code,
 * and *Synlig igen?* (`meet/again`). `release`, `discard`, `policy` and `policy/remove` are answered
 * here for what is the agent's (a file fetched from a friend, a share with a code) and by the device's
 * door for the rest.
 */
export const AGENT_POST = Object.freeze(["token", "meet", "find", "listed", "friends", "friends/decline", "friends/ask", "browse", "fetch", "meet/again", "friends/succeed", "friends/again"]);
/** A share with a code lasts at most this long (the computer's screen offers up to a month). */
const CODE_HOURS_MAX = 720;
/** ... and is offered to at most this many identities (dap_share's max_recipients default). */
const CODE_RECIPIENTS = 50;
const RE_ID = /^[0-9a-f]{16}$/;
const iso = (ms) => new Date(Math.floor(ms / 1000) * 1000).toISOString().replace(".000Z", "Z");
const codePoints = (s) => [...s].length;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** The agents' reasons for a fetch that failed (agent-core.js, as dap_share._fetch says them), in the screen's words. */
const REASONS = Object.freeze({
  "connection ended mid-transfer": "anslutningen bröts mitt i filen: tryck Hämta igen",
  "more bytes than offered": "fler byte än det erbjudna: avvisat",
  "sha256 mismatch: content refused": "innehållet stämde inte: avvisat",
  "content header differs from the offer": "filen var inte den erbjudna: avvisat",
  "no header": "vännen svarade inte: tryck Hämta igen",
  airlock: "luftslussen tar inte emot den nu",
  "too slow: the file did not come in time": "filen kom för långsamt: tryck Hämta igen",
});


/**
 * `store`: the page's storage (device-store.js); `config`: { service: { dap_id, public_key } | null,
 * door: the relay's door (wss://…), web: what a pairing code names (a host) }; `nav`, `win`: the
 * browser's (for persist() and display-mode); `limits` (lowered only, for tests); `onChange()`.
 */
export function createOwnerPage({ store, config = {}, nav = typeof navigator !== "undefined" ? navigator : {}, win = typeof window !== "undefined" ? window : {}, limits: lower = null, onChange = null, now = () => Date.now(), WebSocketImpl, openOwnerImpl = openOwner } = {}) {
  const limits = deviceLimits(lower);
  const meetLimit = lower && typeof lower.MEET_WINDOW === "number" && lower.MEET_WINDOW > 0 && lower.MEET_WINDOW < MEET_WINDOW ? lower.MEET_WINDOW : MEET_WINDOW;
  let o = null; // owner-core's owner
  let door = null;
  let agent = null; // agent-friends.js: the page as the owner's agent (§11.3)
  let meetWin = null; // meet-window.js: when the page is registered with the relay
  let codes = []; // the shares with a code (`code_shares`, sealed with `keep`)
  let lastDirectory = null; // what the last registration said of the relay's directory
  let visibleNow = true;
  let persisted = false;
  let loop = null;
  let syncing = null;
  let active = true;
  let lastError = null;
  let crypto1 = null;
  const tell = () => {
    if (onChange) {
      try {
        onChange();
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
  const serviceOk = () => !!(config && isObject(config.service) && isDapId(config.service.dap_id) && isHex(config.service.public_key, 64) && typeof config.door === "string" && config.door);

  /**
   * §11.1: whether *Gör min DAP-Share här* is shown here. Not where the page names no cloud
   * service (a build without one: nothing could be made); else by §10.2's tests: installed, or
   * persistence promised (asked here, once), and the keys WebCrypto must keep.
   */
  async function offer() {
    if (!serviceOk()) return { can: false, why: "service" };
    // Installed, or a browser that promises to keep what the page keeps: asked here, once, as §10.2 asks it.
    if (!standalone() && !persisted) await persist();
    return ownerCan({ standalone: standalone(), persisted, crypto: await hasCrypto() });
  }

  /** §11.2, 6: the browser asked to keep the page's storage, once, and the answer kept (it is said on the page). */
  async function persist() {
    if (nav.storage && typeof nav.storage.persist === "function") {
      try {
        persisted = (await nav.storage.persist()) === true;
      } catch (e) {
        persisted = false;
      }
    }
    try {
      await store.put("persisted", persisted);
    } catch (e) {
      /* asked again next time */
    }
  }

  function syncNow() {
    if (!o || syncing) return syncing;
    syncing = (async () => {
      await o.core.resume();
      await o.turn();
      // A page of 3b-3 kept its agent's requests apart: moved into the state once (§11.12, 1.12).
      if (agent) await agent.contacts.moveOldRequests().catch(() => 0);
      // What was not let in by its time goes (PAGE_HELD_DAYS); a grant the turn signed is put in serving/ while the window is open,
      // and with the window shut a sealed copy no grant names any more goes.
      await o.core.sweepFetched();
      if (agent && agent.registered) agent.fillServing().catch(() => null);
      else if (agent) await agent.pruneServing().catch(() => null);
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

  /** The owner's additions to the device's state (§11, §10.12): `me.owner_page`, the live folder as answered, no shut to press. */
  function more(st) {
    const v = o.view();
    st.me.device.computer = "owner";
    st.me.device.others = [];
    st.me.device.stored = persisted === true;
    st.me.live_folder = v.live === true ? true : v.live === false ? false : null;
    st.me.owner_page = {
      dap_id: v.dap_id,
      deputy: v.deputy,
      invite: v.invite,
      other_install: v.other_install,
      devices: v.devices.map((d) => ({ key: d.public_key, name: d.name, platform: d.platform, on_card: d.on_card, can: d.can, why: d.why })),
      pairing: v.pairing,
      open_before: v.open_before,
      warn: v.warn,
      can_pair: !!(v.deputy && !v.other_install && v.devices.length < 3),
      recovery: v.recovery,
      recovered: v.recovered,
      recovered_at: v.recovered_at,
      // §11.12, 1.2: *Vänförfrågningar när allt är av*, and whether this cloud takes them at all.
      strangers: o.core.strangers(),
      // §11.12, 1.12: friend requests to the old address a take-over left behind, said once.
      requests_lost: v.took_over && whole(v.took_over.requests_lost) ? v.took_over.requests_lost : 0,
      strangers_here: !!(o.core.view().requests && o.core.view().requests.strangers_here),
      // §11.12, 3.4: *Mottaget som väntar på telefonen: X av Y*, and what decided Y.
      held: typeof o.core.held === "function" ? o.core.held() : null,
    };
    return agentState(st);
  }

  /* ---- the page as the owner's agent (§11.3): what the state adds, and the names it answers ---- */

  /** What the agent adds to the state: friend requests, shelves, the directory, the meeting window, shares with a code, files fetched from friends. */
  function agentState(st) {
    if (!agent) return st;
    // §11.12, 3.4: a sender whose offer, meant to come by itself, did not fit; shown until something waiting is let in or discarded.
    const held = typeof o.core.held === "function" ? o.core.held() : null;
    st.room_short = held ? agent.roomShort().filter((x) => held.bytes >= x.bytes && held.items >= x.items).map((x) => ({ dap_id: x.dap_id, display_name: x.display_name })) : [];
    const reqs = agent.contacts.requests();
    st.friend_requests = reqs.map((r) => ({ dap_id: r.dap_id, display_name: r.display_name, at: r.at }));
    // What the agent held back in the hour, and what the deputy refused in it (§11.12, 1.9), added.
    const rv = o.core.view().requests;
    st.requests_held_back = agent.contacts.heldBack() + (rv && whole(rv.held) ? rv.held : 0);
    // docs/CLOUD.md §11.8: a friend's new address asked about, and an old address heard from again after a yes (this page is the owner key holder's own screen).
    st.successions = agent
      .successions()
      .filter((r) => ((r.answer === null && !r.over) || r.heard) && !agent.contacts.isBlocked(r.new) && !agent.contacts.isBlocked(r.dap_id))
      .map((r) => ({ dap_id: r.dap_id, new: r.new, display_name: r.display_name || r.dap_id, ask: r.answer === null && !r.over, heard: !!r.heard }));
    st.shelves = agent.contacts
      .friends()
      .map((f) => shelfOut(f.dap_id))
      .filter(Boolean);
    const reg = agent.registered;
    const listedNow = store ? listedAnswer : null;
    st.me.directory = { available: reg ? agent.agent.directory : lastDirectory !== false, listed: listedNow, listed_now: reg && agent.agent.listed };
    const w = meetWin.view();
    st.me.meet_window = { open: w.open, front: w.front, holds: w.holds, until: w.until, closed: w.closed, error: w.error, limit_min: Math.round(meetLimit / 60000) };
    st.me.can_meet = true; // the page meets and is met through the relay only (§11.3): no nearby, no host of its own
    const t = now();
    for (const c of codes) {
      if (Date.parse(c.valid_until) <= t) continue;
      st.policies.push({ id: c.id, audience: "ANYONE_WITH_CODE", listed: null, valid_until: c.valid_until, context: null, code: "[dold]", items: c.entries.map((e, i) => ({ id: e, filename: c.names[i] || e })) });
    }
    const v = o.core.view();
    for (const f of v.fetched || []) {
      st.inbox.push({
        id: f.id,
        status: "held",
        lane: agent.contacts.friend(f.from) ? "friend" : "stranger",
        item: { filename: f.name, size_bytes: f.size_bytes },
        sender: { dap_id: f.from, display_name: f.display_name || f.from },
        received_at: new Date(f.at * 1000).toISOString(),
        report: { colour: f.colour, executable: !!f.executable, findings: f.findings || [], notes: f.notes || [], what: "" },
        check: null,
        why: null,
        device_pending: false,
      });
    }
    return st;
  }
  let listedAnswer = null; // the owner's answer to being found: null until answered (asked once, as on the computer)
  function shelfOut(id) {
    const sh = agent.agent.shelf(id);
    if (!sh) return null;
    const out = { dap_id: id, display_name: sh.display_name, looked_at: new Date(sh.at).toISOString(), items: sh.items.map((i) => ({ id: i.id, filename: i.filename, kind: i.kind, size_bytes: i.size_bytes, live: i.live, picked: i.picked, have: false, result: i.result })) };
    if (sh.via === "deputy") Object.assign(out, { via: "deputy", as_of: sh.as_of, left_out: sh.left_out || 0 });
    return out;
  }
  const failed = (e) => ({ status: 200, body: { error: String((e && e.message) || e || "gick inte") } });
  /** The agent's results as the screen counts them: let in, held, skipped or failed. */
  const resultsOut = (results) =>
    (results || []).map((r) => (r.status === "received" ? Object.assign({}, r, { status: r.let_in ? "released" : "held" }) : typeof r.reason === "string" && own(REASONS, r.reason) ? Object.assign({}, r, { reason: REASONS[r.reason] }) : r));

  async function loadCodes() {
    const keys = await pageKeys(store);
    const v = await store.get("code_shares");
    const got = v ? await keptKeys.keepOpen(keys.keep, v) : null;
    codes = Array.isArray(got) ? got.filter((c) => c && RE_ID.test(c.id) && typeof c.code === "string" && Array.isArray(c.entries)) : [];
    const l = await store.get("listed");
    listedAnswer = l === true ? true : l === false ? false : null;
  }
  async function saveCodes() {
    const t = now();
    codes = codes.filter((c) => Date.parse(c.valid_until) > t);
    const keys = await pageKeys(store);
    await store.put("code_shares", await keptKeys.keepSeal(keys.keep, codes));
  }
  /** The shares with a code as agent-friends.js serves them: each file the item `shareItem` gives now. */
  function codeShares() {
    return codes.map((c) => ({ id: c.id, code: c.code, valid_from: c.valid_from, valid_until: c.valid_until, max_recipients: CODE_RECIPIENTS, seen: Array.isArray(c.seen) ? c.seen.slice() : [], items: c.entries.map((e) => o.core.shareItem(e)).filter(Boolean) }));
  }
  /** Who a share with a code went to, kept with it (sealed), so that its max_recipients holds when the page is opened again. */
  async function codeSeen(id, seen) {
    const c = codes.find((x) => x.id === id);
    if (!c) return;
    c.seen = seen.slice(0, CODE_RECIPIENTS);
    await saveCodes();
  }
  const random16 = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b < 16 ? "0" : "") + b.toString(16)).join("");
  const policyKey = (p) => [p.audience, p.valid_until].concat((p.items || []).map((it) => it.id)).join("|");

  /** Blocked, or no friend any more: the agent lets go of its sessions, shelf and capabilities at once (dap_share.block); the door then decides. */
  const forget = async (b) => {
    if (agent && isDapId(b.dap_id)) agent.agent.forget(b.dap_id);
    return undefined;
  };
  const AGENT = {
    /** The code shown in person (*Visa min kod*): only while the meeting window is open, so that the one who scans it reaches this page. */
    token: async () => {
      await meetWin.press();
      if (!agent.registered) return { status: 200, body: { error: "inte ansluten till reläet just nu" } };
      return { status: 200, body: agent.proximityToken() };
    },
    meet: async (b) => {
      if (b.host || b.port) return { status: 200, body: { error: "bara genom reläet" } };
      const qr = b.qr && typeof b.qr === "object" ? b.qr : null;
      try {
        const m = await agent.meet({ qr, dap_id: qr ? null : typeof b.dap_id === "string" ? b.dap_id : null, code: typeof b.code === "string" && b.code ? b.code : null, context: typeof b.context === "string" && b.context ? b.context : null, friendRequest: b.friendRequest === true });
        if (m.via === "deputy") return { status: 200, body: { error: "den andra är inte här just nu" } };
        return { status: 200, body: { ok: true, peer: m.peer, via: "relay", received: resultsOut(m.received), offered: m.offered, friend_request: m.friend_request } };
      } catch (e) {
        return failed(e);
      }
    },
    find: async (b) => {
      if (!agent.registered) await meetWin.press();
      try {
        return { status: 200, body: Object.assign({ ok: true }, await agent.find(String(b.query || ""))) };
      } catch (e) {
        return failed(e);
      }
    },
    listed: async (b) => {
      if (typeof b.on !== "boolean") return { status: 200, body: { error: "on is true or false" } };
      await agent.setListed(b.on);
      listedAnswer = b.on;
      return { status: 200, body: { ok: true, listed: b.on } };
    },
    // Accepting a friend request (or making a friend of one met): the owner key's, then the asker told at once.
    friends: async (b) => {
      const id = String(b.dap_id);
      try {
        const c = await agent.contacts.accept(id);
        if (!c) return { status: 200, body: { ok: false, reason: "ingen sådan förfrågan" } };
        agent.tellFriend(id).catch(() => null);
        syncNow();
        return { status: 200, body: { ok: true, contact: Object.assign({ dap_id: id }, c) } };
      } catch (e) {
        return failed(e);
      }
    },
    // §11.8: *Godta* (yes true or left out) or *Nej* to a friend's new address.
    "friends/succeed": async (b) => {
      if (b.yes !== undefined && typeof b.yes !== "boolean") return { status: 200, body: { error: "yes is true or false" } };
      try {
        const r = await agent.succeed(String(b.dap_id), b.yes !== false);
        if (!r) return { status: 200, body: { error: "ingen sådan fråga" } };
        syncNow();
        return { status: 200, body: { ok: true, dap_id: r.dap_id } };
      } catch (e) {
        return failed(e);
      }
    },
    // *Lägg till igen* (yes true or left out): an ordinary friend request to the old address; *Nej*: the line goes.
    "friends/again": async (b) => {
      if (b.yes !== undefined && typeof b.yes !== "boolean") return { status: 200, body: { error: "yes is true or false" } };
      try {
        const r = await agent.again(String(b.dap_id), b.yes !== false);
        if (!r) return { status: 200, body: { error: "ingen sådan fråga" } };
        syncNow();
        return { status: 200, body: Object.assign({ ok: true }, r) };
      } catch (e) {
        return failed(e);
      }
    },
    "friends/decline": async (b) => {
      try {
        return { status: 200, body: { ok: await agent.contacts.decline(String(b.dap_id)) } };
      } catch (e) {
        return failed(e);
      }
    },
    // A friend request: asked now (it meets them if they answer) and again every 90 s while the page is open.
    "friends/ask": async (b) => {
      if (!isDapId(b.dap_id)) return { status: 200, body: { ok: false, error: "inte en adress" } };
      const name = typeof b.display_name === "string" && b.display_name.trim() ? [...b.display_name.trim()].slice(0, 64).join("") : null;
      try {
        const r = await agent.askFriend(b.dap_id, name);
        syncNow();
        return { status: 200, body: r };
      } catch (e) {
        return failed(e);
      }
    },
    browse: async (b) => {
      try {
        await agent.browse(String(b.dap_id));
        return { status: 200, body: { ok: true, shelf: shelfOut(String(b.dap_id)) } };
      } catch (e) {
        return failed(e);
      }
    },
    fetch: async (b) => {
      const ids = b.ids === undefined || b.ids === null ? null : Array.isArray(b.ids) ? b.ids.map(String) : null;
      if (b.ids !== undefined && b.ids !== null && !Array.isArray(b.ids)) return { status: 200, body: { error: "ids is a list, or left out for everything" } };
      try {
        const r = await agent.fetchFrom(String(b.dap_id), ids);
        return { status: 200, body: { ok: true, dap_id: r.dap_id, results: resultsOut(r.results) } };
      } catch (e) {
        return failed(e);
      }
    },
    /** *Synlig igen?* */
    "meet/again": async () => {
      await meetWin.again();
      return { status: 200, body: { ok: true, open: agent.registered } };
    },
  };
  /** Names the device's door answers too: here first for what is the agent's; `undefined` hands the press on to the door. */
  const SHARED = {
    "friends/block": forget,
    "friends/remove": forget,
    release: async (b) => {
      const id = String(b.delivery_id);
      if (!(o.core.view().fetched || []).some((f) => f.id === id)) return undefined;
      try {
        await o.core.letInFetched(id);
        syncNow();
        return ok();
      } catch (e) {
        return no(e);
      }
    },
    discard: async (b) => {
      const id = String(b.delivery_id);
      if (!(o.core.view().fetched || []).some((f) => f.id === id)) return undefined;
      try {
        await o.core.discardFetched(id);
        return ok({ freed: true });
      } catch (e) {
        return no(e);
      }
    },
    // A share with a code (§11.3): the page's own, served while the meeting window is open; for friends and for a list, the door's decision.
    policy: async (b) => {
      if (b.audience !== "ANYONE_WITH_CODE") return undefined;
      const code = typeof b.code === "string" ? b.code.trim() : "";
      if (codePoints(code) < 6 || codePoints(code) > 64) return { status: 200, body: { error: "koden är 6 till 64 tecken" } };
      const names = Array.isArray(b.files) ? b.files.filter((x) => typeof x === "string") : [];
      const files = o.core.view().files.filter((f) => f.place === "share");
      const entries = [];
      const shown = [];
      const skipped = [];
      for (const n of names) {
        const e = files.find((f) => f.name === n);
        if (e && entries.length < 40 && o.core.shareItem(e.id)) {
          entries.push(e.id);
          shown.push(e.name);
        } else skipped.push(n);
      }
      if (!entries.length) return { status: 200, body: { error: "inga filer" } };
      const hours = Number.isFinite(b.hours) && b.hours > 0 ? Math.min(b.hours, CODE_HOURS_MAX) : 24;
      const t = now();
      const c = { id: random16(), code, valid_from: iso(t - 1000), valid_until: iso(t + Math.round(hours * 3600000)), entries, names: shown };
      codes.push(c);
      await saveCodes();
      await meetWin.press();
      if (agent.registered) agent.fillServing().catch(() => null);
      const policy = { id: c.id, audience: "ANYONE_WITH_CODE", listed: null, valid_until: c.valid_until, context: null, code: "[dold]", items: entries.map((e, i) => ({ id: e, filename: shown[i] })) };
      return { status: 200, body: { index: 0, policy, skipped, later: false } };
    },
    "policy/remove": async (b) => {
      const c = codes.find((x) => typeof b.what === "string" && policyKey({ audience: "ANYONE_WITH_CODE", valid_until: x.valid_until, items: x.entries.map((e) => ({ id: e })) }) === b.what);
      if (!c) return undefined;
      codes = codes.filter((x) => x !== c);
      await saveCodes();
      if (agent.registered) agent.fillServing().catch(() => null);
      return ok();
    },
  };
  const ok = (x) => ({ status: 200, body: Object.assign({ ok: true }, x || {}) });
  const no = (e) => {
    if (e && (e.device || e.link || e.word)) return { status: 200, body: { ok: false, error: e.word || e.message || e.code } };
    throw e;
  };
  const EXTRA = {
    live: async (b) => {
      try {
        await o.core.ownerSet({ live: b.on === true });
        return ok();
      } catch (e) {
        return no(e);
      }
    },
    // The owner may turn the standing yes on as well as off (§11: the owner key's own word, no decision).
    "friends/direction": async (b) => {
      if (!isDapId(b.dap_id)) return ok({ ok: false });
      try {
        await o.core.ownerSet({ standing: { dap_id: b.dap_id, on: b.receive_without_button === true } });
        return ok();
      } catch (e) {
        return no(e);
      }
    },
    // A friend's level (docs/AGENTS.md §2.6): the owner page of an owner with only a phone is the owner
    // key's own screen, so it may raise to 3 as the computer's own screen may (the screen asks twice).
    "friends/level": async (b) => {
      if (!isDapId(b.dap_id) || (b.level !== 1 && b.level !== 2 && b.level !== 3)) return ok({ ok: false, error: "nivån är 1, 2 eller 3" });
      try {
        await o.core.ownerSet({ level: { dap_id: b.dap_id, level: b.level } });
        return ok({ ok: true, level: b.level });
      } catch (e) {
        return no(e);
      }
    },
    "owner/pair": async () => {
      try {
        // A tablet being paired holds the meeting window (§11.3, §11.6): its OWNER_HELLO comes on the window's registration.
        return ok(await o.pair({ via: () => meetWin.hold("pair").then((h) => h || Promise.reject(Object.assign(new Error("inte ansluten till reläet just nu"), { device: true }))) }));
      } catch (e) {
        return no(e);
      }
    },
    "owner/cancel": async () => {
      o.cancel();
      return ok();
    },
    "owner/answer": async (b) => ok({ ok: o.answer(b.yes === true) }),
    "owner/remove": async (b) => {
      if (!isHex(b.key, 64)) return ok({ ok: false });
      try {
        const r = await o.removeDevice(b.key);
        syncNow();
        return ok({ ok: r });
      } catch (e) {
        return no(e);
      }
    },
    "owner/lost_seen": async () => {
      await o.core.lostSeen();
      return ok();
    },
    "owner/strangers": async (b) => {
      if (typeof b.on !== "boolean") return ok({ ok: false });
      try {
        const on = await o.core.setStrangers(b.on);
        syncNow();
        return ok({ strangers: on });
      } catch (e) {
        return no(e);
      }
    },
    "owner/again": async () => {
      try {
        await o.core.again();
        syncNow();
        return ok();
      } catch (e) {
        return no(e);
      }
    },
  };

  /** One question of the screen's, answered by the door; a share for friends just made is then delivered at once to each friend whose agent answers, and left at each deputy that answers instead (§9.7 item 14, §7). */
  function asking(method, name, body) {
    const asked = door.ask(method, name, body);
    if (String(method).toUpperCase() === "POST" && name === "policy" && isObject(body) && body.audience !== "ANYONE_WITH_CODE") {
      asked
        .then((r) => {
          const a = agent;
          if (r && r.body && r.body.policy && a) return Promise.resolve(syncNow()).then(() => a.shareMade());
          return null;
        })
        .catch(() => null);
    }
    return asked;
  }

  /** An owner's page opened: its keys taken in, the door made, a turn now and every PAGE_INBOX_EVERY while it is looked at. */
  async function start() {
    if (o) return o;
    if (!(await ownerOf(store))) return null;
    if (await store.get("joining")) return null; // waiting to be paired to a computer (§11.6): the page is a remote meanwhile
    persisted = (await store.get("persisted")) === true;
    // The browser's grant for the airlock's total (§11.12, 3): navigator.storage.estimate where it is.
    const estimate = nav.storage && typeof nav.storage.estimate === "function" ? () => nav.storage.estimate() : null;
    o = await openOwnerImpl({ storage: store, door: config.door, service: config.service || null, web: config.web || null, WebSocketImpl, now, limits: lower, onChange: tell, estimate });
    if (!o) return null;
    // The first reading, after persist() has answered (the page asked it at the offer, or asks it below).
    if (o.core && typeof o.core.readEstimate === "function") o.core.readEstimate().then(tell, () => null);
    if (!o.storage) o.storage = store;
    await loadCodes();
    // The page as the owner's agent (§11.3), registered only while the meeting window says so.
    agent = await createOwnerAgent({
      owner: o,
      door: config.door,
      dial: dialOf(config),
      codeShares,
      codeSeen,
      windowHold: (why) => meetWin.hold(why),
      ownerHello: (link, line) => o.pairingLine(link, line),
      WebSocketImpl,
      now,
      limits: lower,
      onEvent: (e) => {
        if (e && e.event === "registered") lastDirectory = e.directory === true;
        if (e && e.event === "unregistered") meetWin.lost();
        tell();
      },
    });
    meetWin = createMeetWindow({ open: () => agent.open(), close: () => agent.close(), registered: () => agent.registered, limit: meetLimit, now, onChange: tell });
    agent.start();
    door = createDoor({ core: o.core, owner: o.owner, computerName: () => "", persisted: () => persisted, now, ownerPage: true, extra: Object.assign({}, SHARED, AGENT, EXTRA), more });
    clearInterval(loop);
    loop = unref(setInterval(() => (active ? syncNow() : null), Math.max(100, limits.PAGE_INBOX_EVERY)));
    syncNow();
    tell();
    return o;
  }

  return {
    offer,
    isOwner: () => ownerOf(store),
    /** *Gör min DAP-Share här* (§11.2): the keys made (1 to 5), persistence asked (6), and the page started as the owner. Gives { dap_id, device }. */
    async make() {
      const can = await offer();
      if (!can.can) throw Object.assign(new Error(can.why), { code: can.why });
      const made = await makeOwner(store, { now });
      await persist();
      await start();
      return made;
    },
    start,
    /**
     * *Har du en kod?* (§11.7): only where the page can be an owner (§11.1's tests), the page made the
     * owner again from the code, then started. Gives { dap_id }; a device error says why not
     * (`code`, `no-backup`, `backup`, `elsewhere`, `unreachable`).
     */
    async recover(code) {
      const can = await offer();
      if (!can.can) throw Object.assign(new Error(can.why), { code: can.why });
      const made = await recoverOwner(store, { code, door: config.door, WebSocketImpl, now, limits: lower });
      await persist();
      await start();
      return made;
    },
    makeCode: () => o.makeCode(),
    confirmCode: (answers) => o.confirmCode(answers),
    cancelCode: () => o.cancelCode(),
    /** *Koppla till en dator* (§11.6): the page stops as the owner and waits to be paired as a remote; its keys stay until the computer's card names it. */
    async join() {
      if (o) await o.join(true);
      else await store.put("joining", { at: now() });
      clearInterval(loop);
      if (meetWin) await meetWin.stop();
      if (agent) await agent.stop().catch(() => null);
      meetWin = null;
      agent = null;
      if (o) o.stop();
      o = null;
      door = null;
    },
    /** The pairing given up: the page is the owner again. */
    async cancelJoin() {
      await store.delete("joining");
      return start();
    },
    joining: async () => !!(await store.get("joining")),
    transport: (method, name, body) => (door ? asking(method, name, body).then((a) => a.body) : Promise.reject(Object.assign(new Error("no owner"), { code: "not-connected", remote: true }))),
    /** What is in front on the screen (window.DAP_FRONT: "meet", "code"), for the meeting window (§11.3). */
    front: (list) => (meetWin ? meetWin.front(list) : Promise.resolve()),
    /** A press anywhere on the screen: the meeting window lasts MEET_WINDOW from the last one. */
    press: () => (meetWin ? meetWin.press() : Promise.resolve()),
    meetWindow: () => (meetWin ? meetWin.view() : null),
    /** For tests and the console: the page's agent (agent-friends.js) and owner (owner-core.js). */
    agent: () => agent,
    ownerCore: () => o,
    ask: (method, name, body) => asking(method, name, body),
    download: (x) => door.download(x),
    upload: (x) => door.upload(x),
    removeFile: (x) => door.removeFile(x),
    refused: () => (door ? door.refused.slice() : []),
    view: () => (o ? o.core.view() : null),
    owner: () => (o ? o.view() : null),
    sync: syncNow,
    handOut: (name, bytes, x) => handOut(name, bytes, Object.assign({ nav }, x || {})),
    lastError: () => lastError || (o ? o.lastError() : null),
    setActive(on) {
      const was = active;
      active = !!on;
      // The page to the background (visibilitychange to hidden, pagehide): the registration let go at
      // once, so that friends who knock reach the deputy; friend requests and leaving wait (§11.3).
      if (meetWin && was !== active) {
        if (!active) {
          // The window first (so that its own close is not read as the relay letting go), then the agent's clocks.
          const a = agent;
          meetWin.visible(false).then(() => (a ? a.stop() : null)).catch(() => null);
        } else {
          // After whatever the background started has ended: the clocks again, then the window if it is still in time.
          const a = agent;
          const w = meetWin;
          w.settled()
            .then(() => {
              if (!active) return null;
              if (a) a.start();
              return w.visible(true);
            })
            .catch(() => null);
        }
      }
      if (active) syncNow();
      if (!active && o && typeof o.core.headDue === "function" && o.core.headDue() !== null) o.core.flushHeads({ now: true }).catch((e) => {
        lastError = e;
      });
      if (!active && store && typeof store.flush === "function") store.flush().catch(() => {});
    },
    limits,
    /** What remote.js asks of a device page, answered as the owner's (the owner is always "device": answered from the vault). */
    mode: () => "device",
    deviceName: () => "",
    shutBack: () => Promise.resolve({ status: 200, body: { ok: false } }),
    stop() {
      clearInterval(loop);
      if (meetWin) meetWin.stop();
      if (agent) agent.stop().catch(() => null);
      if (o) o.stop();
    },
  };
}
