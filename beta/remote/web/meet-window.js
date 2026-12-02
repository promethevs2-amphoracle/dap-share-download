/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * The meeting window of an owner with only a phone (docs/CLOUD.md §11.3, part 3b-2's last third):
 * when the owner's page is registered with the relay as the owner's address, so that knocks for the
 * owner reach the page and not the deputy. No DOM: owner.js gives it what opens and closes the
 * registration, and the screen says what is in front; Node tests run it on a fake clock.
 *
 *   const w = createMeetWindow({ open, close, registered });
 *   w.front(["meet"])       what is in front: "meet" (*Lägg till vän*: show my code, scan theirs, find
 *                           people), "code" (a share with a code being made or shown); entering one is a press
 *   w.press()               a press on the screen: the window lasts MEET_WINDOW from the last one
 *   const release = await w.hold("pair")   a tablet being paired, or a share delivered at once: open
 *                           while held (only while the page is in front); null when it cannot open
 *   w.visible(false)        the page went to the background (visibilitychange, pagehide): let go at once
 *   w.again()               *Synlig igen?* pressed: a press, and the window open again
 *   w.view()                { open, front, holds, until, closed, error } for the screen
 *
 * The rule: registered only while the page is visible and (something holds it, or something of
 * "meet" or "code" is in front and the last press is less than MEET_WINDOW ago). Nothing on the local
 * network: the registration through the relay's door is the page's only way to be met.
 *
 * No optional chaining, no ??: this module also loads on an older WebKit.
 */

/** docs/CLOUD.md §11.9: a page registered with the relay after the last press (the owner's choice L, §11.10). */
export const MEET_WINDOW = 10 * 60 * 1000;
/** What may be in front and keep the window open (§11.3). Nearby is not offered: a page has no network of its own. */
export const FRONT = Object.freeze(["meet", "code"]);

const unref = (t) => {
  if (t && typeof t.unref === "function") t.unref();
  return t;
};

/**
 * `open()` registers (a promise; it may fail), `close()` lets the registration go, `registered()`
 * says whether it is up now. `limit` is MEET_WINDOW unless a test lowers it. `onChange()` is told
 * whenever what view() says changes.
 */
export function createMeetWindow({ open, close, registered = () => false, limit = MEET_WINDOW, now = () => Date.now(), onChange = null } = {}) {
  const span = typeof limit === "number" && limit > 0 && limit <= MEET_WINDOW ? limit : MEET_WINDOW;
  let front = new Set();
  const holds = new Map(); // id -> reason
  const closers = new Map(); // hold id -> what to tell when the registration ends under it
  let shown = true;
  let lastPress = 0;
  let closed = null; // why the window is shut although something is in front: "time", "hidden", "lost"
  let error = null; // the last open that failed: "unreachable", or "other-tab" (another tab of the page is the owner's agent)
  let timer = null;
  let up = false; // what this window last did: opened (true) or closed (false)
  let chain = Promise.resolve();
  let nextHold = 1;
  const tell = () => {
    if (onChange) {
      try {
        onChange();
      } catch (e) {
        /* the screen's fault */
      }
    }
  };
  const inTime = () => front.size > 0 && now() - lastPress < span;
  const wanted = () => shown && (holds.size > 0 || inTime());

  function schedule() {
    clearTimeout(timer);
    timer = null;
    if (!front.size) return;
    const left = lastPress + span - now();
    if (left <= 0) return;
    timer = unref(
      setTimeout(() => {
        timer = null;
        if (front.size && !inTime()) {
          if (up) closed = "time";
          apply();
        }
      }, left + 5),
    );
  }

  /** Open or close as the rule says, one at a time. */
  function apply() {
    chain = chain.then(async () => {
      const want = wanted();
      if (want && !(up && registered())) {
        try {
          await open();
          up = true;
          error = null;
          closed = null;
        } catch (e) {
          up = false;
          error = e && e.code === "busy" ? "other-tab" : "unreachable";
          for (const [id, fn] of closers) {
            closers.delete(id);
            fn("unreachable");
          }
        }
      } else if (!want && up) {
        up = false;
        try {
          await close();
        } catch (e) {
          /* let go either way */
        }
        for (const [id, fn] of closers) {
          closers.delete(id);
          fn("closed");
        }
      }
      tell();
    });
    return chain;
  }

  function press() {
    lastPress = now();
    closed = null;
    schedule();
    return apply();
  }

  return {
    /** What is in front now (FRONT's words); something new in front counts as a press. */
    front(list) {
      const next = new Set((Array.isArray(list) ? list : []).filter((x) => FRONT.indexOf(x) !== -1));
      const added = [...next].some((x) => !front.has(x));
      front = next;
      if (!front.size) closed = null;
      if (added) return press();
      schedule();
      return apply();
    },
    press() {
      return front.size ? press() : apply();
    },
    /** *Synlig igen?* */
    again() {
      error = null;
      return press();
    },
    /**
     * Held open for a pairing or a delivery; gives { close(), onClose(fn) } (owner-core's `via` reads
     * it as a registration), or null while the page is in the background or the relay cannot be reached.
     */
    async hold(reason) {
      if (!shown) return null;
      const id = nextHold++;
      holds.set(id, String(reason || "hold"));
      await apply();
      if (!up || !registered()) {
        holds.delete(id);
        await apply();
        return null;
      }
      const enders = [];
      let ended = false;
      const end = (why) => {
        if (ended) return;
        ended = true;
        for (const fn of enders.splice(0)) {
          try {
            fn(why);
          } catch (e) {
            /* one listener's fault */
          }
        }
      };
      closers.set(id, end);
      const release = () => {
        if (!holds.has(id)) return;
        holds.delete(id);
        closers.delete(id);
        end("released");
        apply();
      };
      release.close = release;
      release.onClose = (fn) => {
        if (ended) fn("closed");
        else enders.push(fn);
      };
      Object.defineProperty(release, "closed", { get: () => ended });
      return release;
    },
    /** The page in front (true) or in the background (false: visibilitychange to hidden, pagehide). */
    visible(on) {
      const was = shown;
      shown = on !== false;
      if (was && !shown && up) closed = "hidden";
      // Back in front: open again within MEET_WINDOW of the last press, else *Synlig igen?*.
      if (!was && shown && closed === "hidden") closed = inTime() ? null : front.size ? "time" : null;
      return apply();
    },
    /** The relay let the registration go (its pings, a network that changed): said, and opened again only on a press. */
    lost() {
      if (!up) return;
      up = false;
      if (wanted()) closed = "lost";
      for (const [id, fn] of closers) {
        closers.delete(id);
        fn("lost");
      }
      holds.clear();
      lastPress = 0;
      clearTimeout(timer);
      timer = null;
      tell();
    },
    view() {
      return {
        open: up && registered(),
        front: [...front],
        holds: [...holds.values()],
        until: front.size && inTime() ? lastPress + span : null,
        closed: front.size ? closed : null,
        error,
      };
    },
    /** Let go for good (the page stops as the owner). */
    stop() {
      front = new Set();
      holds.clear();
      clearTimeout(timer);
      timer = null;
      return apply();
    },
    settled: () => chain,
  };
}
