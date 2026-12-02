/* DAP-Share, the invitation-only download at /beta/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/*
 * The page fetches DAP-Share.zip.locked (or dap-share.pyz.locked) from next to itself, asks for the
 * password, unlocks it here with WebCrypto and hands the browser the file to save. The format is
 * scripts/lock-download.py's (docs/BETA.md): "DAPLOCK1", the header's length, a JSON header, then
 * AES-256-GCM. PBKDF2-HMAC-SHA256 gives one 32-byte block k; the key is HMAC-SHA256(k, "DAPLOCK1 key"),
 * the check the first 16 bytes of HMAC-SHA256(k, "DAPLOCK1 check"); everything before the ciphertext
 * is the authenticated data. The password goes into PBKDF2 and nowhere else: no request carries it, and
 * nothing is stored.
 *
 * No ?. and no ??, as in app.html: this runs on older Safari too. window.dapBeta is what a test
 * uses: { normalize, readHeader, unlock }.
 */
(function () {
  "use strict";

  var MAGIC = "DAPLOCK1";
  var HEADER_MAX = 4096;
  var NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
  var FILES = {
    zip: { name: "DAP-Share.zip", type: "application/zip" },
    pyz: { name: "dap-share.pyz", type: "application/octet-stream" },
  };

  var WORDS = {
    sv: {
      fetching: "Hämtar…",
      opening: "Låser upp…",
      wrong: "Fel lösenord",
      empty: "Skriv lösenordet först.",
      damaged: "Filen gick inte att öppna. Ladda om sidan och försök igen.",
      fetchFailed: "Filen kunde inte hämtas. Kontrollera nätet och försök igen.",
      old: "Den här webbläsaren kan inte låsa upp filen. Använd en nyare Safari, Chrome eller Firefox.",
      framed: "Öppna sidan direkt: dapshare.app/beta",
      saved: "Klar: {name}. Ligger den inte bland dina hämtningar: Spara den här, nedan.",
    },
    en: {
      fetching: "Fetching…",
      opening: "Unlocking…",
      wrong: "Wrong password",
      empty: "Type the password first.",
      damaged: "The file could not be opened. Reload the page and try again.",
      fetchFailed: "The file could not be fetched. Check the network and try again.",
      old: "This browser cannot unlock the file. Use a newer Safari, Chrome or Firefox.",
      framed: "Open the page directly: dapshare.app/beta",
      saved: "Done: {name}. Not among your downloads: Save it here, below.",
    },
  };

  function WrongPassword() { this.wrong = true; }
  function Damaged(why) { this.damaged = true; this.why = why; }

  /*
   * The separators, exactly as SEPARATORS in scripts/lock-download.py (not \s, which differs between
   * Python and JavaScript): ASCII space, tab, CR, LF, FF, VT, the hyphen, the no-break spaces, the
   * ideographic space, U+FEFF, the dashes U+2010-U+2015 and the minus U+2212.
   */
  var SEP = "[ \\t\\r\\n\\f\\v\\-\\u00a0\\u2007\\u202f\\u3000\\ufeff\\u2010-\\u2015\\u2212]";
  var EDGES = new RegExp("^" + SEP + "+|" + SEP + "+$", "g");
  var RUNS = new RegExp(SEP + "+", "g");
  /** The password as scripts/lock-download.py uses it: trimmed of separators, every run of them one hyphen, A-Z lowercase. */
  function normalize(password) {
    var p = String(password).replace(EDGES, "").replace(RUNS, "-");
    return p.replace(/[A-Z]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 32); });
  }

  function hex(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length; i++) out += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    return out;
  }
  function fromHex(text) {
    var out = new Uint8Array(text.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(text.substr(2 * i, 2), 16);
    return out;
  }
  function isHex(v, bytes) {
    return typeof v === "string" && v.length === 2 * bytes && /^[0-9a-f]*$/.test(v);
  }
  function utf8(bytes) {
    if (typeof TextDecoder === "function") return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(s));
  }
  function encode(text) {
    if (typeof TextEncoder === "function") return new TextEncoder().encode(text);
    var s = unescape(encodeURIComponent(text));
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  /** { header, headLength } of a locked file, or throws Damaged. */
  function readHeader(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 12) throw new Damaged("short");
    for (var i = 0; i < 8; i++) if (bytes[i] !== MAGIC.charCodeAt(i)) throw new Damaged("magic");
    var n = ((bytes[8] << 24) >>> 0) + (bytes[9] << 16) + (bytes[10] << 8) + bytes[11];
    if (n < 1 || n > HEADER_MAX || bytes.length < 12 + n + 16) throw new Damaged("length");
    var h;
    try {
      h = JSON.parse(utf8(bytes.subarray(12, 12 + n)));
    } catch (e) {
      throw new Damaged("header");
    }
    var ok = h && typeof h === "object" && h.v === 1 && h.kdf === "PBKDF2-HMAC-SHA256" && h.cipher === "AES-256-GCM" &&
      typeof h.iterations === "number" && h.iterations % 1 === 0 && h.iterations >= 100000 && h.iterations <= 10000000 &&
      isHex(h.salt, 16) && isHex(h.nonce, 12) && isHex(h.check, 16) && isHex(h.sha256, 32) &&
      typeof h.name === "string" && NAME.test(h.name) &&
      typeof h.size === "number" && h.size === bytes.length - 12 - n - 16;
    if (!ok) throw new Damaged("version");
    return { header: h, headLength: 12 + n };
  }

  /**
   * Unlock a locked file: resolves { name, data (Uint8Array), sha256 (hex) }; rejects with
   * WrongPassword ({ wrong: true }) or Damaged ({ damaged: true }). `expected`: the name it must have.
   */
  function unlock(bytes, password, expected) {
    var subtle = window.crypto && window.crypto.subtle;
    if (!subtle) return Promise.reject(new Error("no WebCrypto"));
    var read;
    try {
      read = readHeader(bytes);
    } catch (e) {
      return Promise.reject(e);
    }
    var h = read.header;
    if (expected && h.name !== expected) return Promise.reject(new Damaged("name"));
    var head = bytes.subarray(0, read.headLength);
    var data;
    return subtle.importKey("raw", encode(normalize(password)), { name: "PBKDF2" }, false, ["deriveBits"])
      .then(function (base) {
        return subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromHex(h.salt), iterations: h.iterations }, base, 256);
      })
      .then(function (bits) {
        return subtle.importKey("raw", bits, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      })
      .then(function (k) {
        return Promise.all([subtle.sign("HMAC", k, encode("DAPLOCK1 check")), subtle.sign("HMAC", k, encode("DAPLOCK1 key"))]);
      })
      .then(function (both) {
        if (hex(new Uint8Array(both[0]).subarray(0, 16)) !== h.check) throw new WrongPassword();
        return subtle.importKey("raw", both[1], { name: "AES-GCM" }, false, ["decrypt"]);
      })
      .then(function (key) {
        return subtle.decrypt({ name: "AES-GCM", iv: fromHex(h.nonce), additionalData: head, tagLength: 128 }, key, bytes.subarray(read.headLength)).then(null, function () {
          throw new Damaged("tag");
        });
      })
      .then(function (plain) {
        data = new Uint8Array(plain);
        if (data.length !== h.size) throw new Damaged("size");
        return subtle.digest("SHA-256", data);
      })
      .then(function (digest) {
        var sha = hex(new Uint8Array(digest));
        if (sha !== h.sha256) throw new Damaged("sha256");
        return { name: h.name, data: data, sha256: sha };
      });
  }

  window.dapBeta = { SEP: SEP, normalize: normalize, readHeader: readHeader, unlock: unlock };

  /* ---- the page ---- */
  var $ = function (id) { return document.getElementById(id); };
  if (!$("unlock")) return; // loaded by a test without the page
  var lang = "sv";
  var m = /[?&]lang=(sv|en)\b/.exec(location.search);
  if (m) lang = m[1];
  else if (!/^sv\b/i.test(navigator.language || "") && !/^(nb|nn|no|da)\b/i.test(navigator.language || "")) lang = "en";
  document.documentElement.lang = lang;
  var W = WORDS[lang];

  var busy = false;
  var saved = null; // the object URL of the last unlocked file: one at a time
  var fetched = {}; // which -> the locked file's bytes, as fetched
  function say(text, bad) {
    var s = $("status");
    s.textContent = text;
    s.className = bad ? "status bad" : "status";
  }
  function setBusy(on) {
    busy = on;
    $("zip").disabled = on;
    $("pyz").disabled = on;
  }

  if (window.top !== window.self) {
    $("unlock").hidden = true;
    var p = document.createElement("p");
    p.textContent = W.framed;
    $("unlock").parentNode.insertBefore(p, $("unlock"));
    return;
  }
  if (!window.crypto || !window.crypto.subtle || typeof window.fetch !== "function" || typeof Blob !== "function" || !window.URL || !URL.createObjectURL) {
    say(W.old, true);
    setBusy(true);
    return;
  }

  function save(file, got) {
    if (saved) URL.revokeObjectURL(saved);
    saved = URL.createObjectURL(new Blob([got.data], { type: file.type }));
    var link = $("save");
    link.href = saved;
    link.setAttribute("download", got.name);
    $("doneName").textContent = got.name;
    $("doneSha").textContent = got.sha256;
    $("done").hidden = false;
    // The browser saves it now; the link above stays for a browser that did not (an older Safari).
    var a = document.createElement("a");
    a.href = saved;
    a.setAttribute("download", got.name);
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    say(W.saved.replace("{name}", got.name), false);
  }

  function get(which) {
    if (busy) return;
    var file = FILES[which];
    var password = $("pw").value;
    if (!normalize(password)) {
      say(W.empty, true);
      $("pw").focus();
      return;
    }
    setBusy(true);
    $("done").hidden = true;
    say(W.fetching, false);
    // The locked file only: no password, no cookie, no referrer goes with it. Fetched once a visit:
    // a password typed again tries the same bytes.
    (fetched[which] ? Promise.resolve(fetched[which]) : fetch(file.name + ".locked", { cache: "no-cache", credentials: "omit", referrerPolicy: "no-referrer" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.arrayBuffer();
      }))
      .then(
        function (buf) {
          fetched[which] = buf;
          say(W.opening, false);
          return unlock(new Uint8Array(buf), password, file.name).then(
            function (got) { save(file, got); },
            function (e) {
              if (e && e.wrong) {
                say(W.wrong, true);
                $("pw").select();
              } else if (e && e.damaged) {
                fetched[which] = null; // fetched again on the next try
                say(W.damaged, true);
              }
              else say(W.old, true);
            }
          );
        },
        function () { say(W.fetchFailed, true); }
      )
      .then(function () { setBusy(false); });
  }

  $("zip").addEventListener("click", function () { get("zip"); });
  $("pyz").addEventListener("click", function () { get("pyz"); });
  $("pw").addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.keyCode === 13) {
      e.preventDefault();
      get("zip");
    }
  });
  $("save").addEventListener("click", function (e) {
    if (!saved) e.preventDefault();
  });
})();
