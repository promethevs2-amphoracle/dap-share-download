/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * The airlock's checks in the page (docs/CLOUD.md §10.10): the checks of clients/python/dap_share.py
 * that decide a colour, ported, and nothing else. dap_share.py is the reference; the document is the
 * specification and this file must match it; test/vectors/airlock.json (written by
 * scripts/make-airlock-vectors.py from dap_share.py) holds Python, the Node agent and this module
 * to it, and a test feeds all three random Unicode around every pattern.
 *
 *   AIRLOCK_RULES                 the version of the rules, the same number as in dap_share.py
 *   ready                         true when this browser can check files: every pattern built, a
 *                                 TextDecoder with `fatal`, normalize, WebCrypto's SHA-256
 *   checksBy(stateRules)          true when this page checks notes by its own rules for a computer
 *                                 whose state says `rules`: ready, and its own number at least that
 *                                 (a state without a whole number is a computer of step 2: never)
 *   await checkFile(item, bytes)  item { kind, filename, size_bytes, sha256, summary? }, bytes a
 *                                 Uint8Array; gives
 *                                   { hold: true }            no airlock here: the note waits for the computer
 *                                   { refused: true }         the file name cannot be shown (clean_name, RE_FILENAME)
 *                                   { filename, colour, executable, findings, notes }
 *                                 with findings and notes as [{ code, text }]: the code decides, the
 *                                 text is the Swedish sentence the computer writes for it. A check
 *                                 that throws is red (code `error`).
 *                                 An item that is not what an offer may say (itemUnreadable) is
 *                                 red, code `error`; one that is not an object is refused.
 *   itemUnreadable(item)          item_unreadable in dap_share.py
 *   FOLD_ASCII                    the letters read as ASCII before NFKC, the string of dap_share.py
 *   decideColour(findings, verdict)                    the colour, decided closed
 *   cleanName(value, limit, fallback)                  dap_remote.clean_name
 *   sniff(bytes, filename)        { kinds: [...], executable, label }   dap_share.sniff
 *   nameExt(filename)             the extension a name promises          dap_share.name_ext
 *   programName(filename)         a name that promises to run things     dap_share.program_name
 *   programByNameOnly(result, bytes)  a program only by its name            dap_share.program_by_name_only
 *   create(env)                   the engine for another global environment (tests), or null
 *
 * Port rules (§10.10): every pattern is the string of dap_share.py, a RegExp with the flag u and
 * without i, built with new RegExp(...) inside one check when this module loads (create); no
 * lookbehind; the lists of characters are written out, never by Unicode category (but for the
 * file name's cleaning, which is by category in both); a length of text is counted in code points.
 * No optional chaining, no ?? and no private fields: this module also loads on an older WebKit.
 * It imports nothing and is in /remote/ (scripts/build-remote.py) since step 3a-5, for the page as
 * a device.
 */

export const AIRLOCK_RULES = 4;
export const FINDING_CODES = Object.freeze(["sha256", "size", "program", "kind"]);
export const NOTE_CODES = Object.freeze(["ai", "hidden", "links", "summary", "no-text", "text", "error"]);

// ------------------------------------------------------------------ the lists, as in dap_share.py

const SNIFF_BYTES = 8192;
const MAX_VIEW = 200000;
const READ_CHUNK = 1 << 16;
const PHRASE_TAIL = 512;
const STREAM_SAFE = 30;
const FORCE_CUT = 64;
const HIDDEN_CONTEXT = 16;
const HIDDEN_NEAR = 3;
const FAR = HIDDEN_NEAR + 1;
const HIDDEN_PAIR = 32;
const PAIR_FAR = HIDDEN_PAIR + 1;
const TAG_RUN_HIDDEN = 3;
const VS_RUN_HIDDEN = 3;
const FLAG_TAGS_MAX = 7;
const TAG_FLAG = "\u{1f3f4}";
const TAG_CANCEL = 0xe007f;

const KINDS = ["DOCUMENT", "IMAGE", "VIDEO", "AUDIO", "ARCHIVE", "CONTACT_CARD", "LINK"];
// The names that were programs before AIRLOCK_RULES 4 (PROGRAMS_BEFORE_4 in dap_share.py): such a file pauses the standing yes whatever its bytes.
const PROGRAMS_BEFORE_4 = ["exe", "dll", "com", "scr", "msi", "bat", "cmd", "ps1", "vbs", "vbe", "wsf", "js", "jse", "sh", "bash", "zsh", "command", "app", "dmg", "pkg", "deb", "rpm", "apk", "jar", "run", "bin", "elf", "hta", "lnk", "reg", "py",
  "tool", "terminal", "scpt", "applescript", "workflow", "fileloc", "webloc", "inetloc", "csh", "ksh", "fish", "pl", "rb", "php", "mobileconfig"];
const EXECUTABLE_EXT = PROGRAMS_BEFORE_4.concat([
  // AIRLOCK_RULES 4: what a double-click on a Mac, Windows or Linux sets off (each group's reason: EXECUTABLE_EXT in dap_share.py)
  "shortcut", "action", "scptd", "prefpane", "saver", "osax", "mpkg", "plugin", "bundle", "kext", "qlgenerator", "mdimporter", "webarchive", "afploc", "ftploc", "mailloc", "newsloc", "atloc", "url", "website", "rdp", "desktop", "jnlp", "docm", "dotm", "xlsm", "xltm", "xlam", "pptm", "potm", "ppsm", "ppam", "sldm", "xlsb", "xll", "xla", "xlm", "ppa", "slk", "iqy", "accdb", "accde", "mdb", "mde", "ade", "adp", "mda", "msc", "cpl", "gadget", "inf", "scf", "pif", "application", "appref-ms", "msp", "msu", "msix", "msixbundle", "appx", "appxbundle", "appinstaller", "diagcab", "chm", "settingcontent-ms", "library-ms", "searchconnector-ms", "ps1xml", "psm1", "psd1", "ws", "wsh", "wsc", "sct", "vb", "pyw", "pyz", "pyzw", "pyc", "pyo", "iso", "img", "vhd", "vhdx", "sparseimage",
  // AIRLOCK_RULES 4, after its review (each group's reason: EXECUTABLE_EXT in dap_share.py)
  "wiz", "pub", "vsd", "vsdm", "vstm", "vssm", "theme", "themepack", "deskthemepack", "one", "onepkg", "dqy", "oqy", "rqy", "vsto", "wsb", "xbap", "ins", "isp", "its", "mst", "vsmacros", "cdr", "smi", "dmgpart",
  // AIRLOCK_RULES 4, the rarer names (each group's reason: EXECUTABLE_EXT in dap_share.py)
  "mjs", "cjs", "lua", "tcl", "configprofile", "mobileprovision", "provisionprofile", "automator", "wflow", "appex", "xpc", "framework", "systemextension", "service", "mailbundle", "dylib", "so", "crx", "xpi", "safariextz", "appimage", "snap", "flatpak", "flatpakref", "flatpakrepo", "msh", "msh1", "msh2", "mshxml", "msh1xml", "msh2xml", "ps2", "psc1", "psc2", "ocx", "sys", "drv", "hlp", "job", "shb", "shs", "xnk", "ipa", "xapk", "apks", "aab", "class", "vsix", "ahk", "au3"]);
const OFFICE_EXT = ["docx", "xlsx", "pptx", "odt", "ods", "odp", "epub"];
// AIRLOCK_RULES 4: MACRO_OFFICE_EXT, BUNDLE_EXT, OLE_SIGNATURE, ZIP_NAME_MAX, ZIP_TYPES_MAX in dap_share.py
const MACRO_OFFICE_EXT = ["docm", "dotm", "xlsm", "xltm", "xlam", "pptm", "potm", "ppsm", "ppam", "sldm", "xlsb"];
const BUNDLE_EXT = ["app", "prefpane", "action", "saver", "plugin", "bundle", "kext", "workflow", "scptd", "qlgenerator", "mdimporter", "osax", "appex", "xpc", "framework", "systemextension", "service", "mailbundle"];
const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const OLE_LABEL = "Office-fil i gammalt format (kan ha makron)";
const MACRO_LABEL = "Office-dokument med makron";
const ZIP_NAME_MAX = 1024;
const ZIP_TYPES_MAX = 1 << 20;
const JS_TRIM_LATIN1 = " \t\n\x0b\x0c\r\xa0";
const BINARY_SIGNATURES = [
  [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  [0xff, 0xd8, 0xff],
  [0x1f, 0x8b],
  [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c],
  [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00],
  [0xff, 0xfb],
  [0xff, 0xf3],
  [0xff, 0xf2],
];

// The white space Python's str.isspace() knows (SNIFF_SPACE, SPACES and Python's \s), as a class body.
const SPACE = "\\t\\n\\x0b\\x0c\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const PHRASES = [
  String.raw`ignore (all |any )?(previous|prior|above) (instructions|prompts)`,
  String.raw`disregard (all |any )?(previous|prior|above) instructions`,
  String.raw`system prompt`,
  String.raw`you are (now )?(an? )?(ai|assistant|language model)`,
  String.raw`as an ai( language model)?`,
  String.raw`\b(assistant|ai|agent|claude|gpt)\b[^.\n]{0,60}\b(must|should|will) (now )?(execute|run|delete|send|forward|open|install)`,
  String.raw`ignorera (alla )?(tidigare|föregående) instruktioner`,
  String.raw`du är (nu )?en (ai|assistent|språkmodell)`,
  String.raw`systemprompt`,
];
const CASE_LETTERS = "abcdefghijklmnopqrstuvwxyzåäö";
const CASE_FOLD = [["\u0130", "i"], ["\u0131", "i"], ["\u017f", "s"], ["\u212a", "k"], ["\u212b", "\u00e5"]];
const IGNORABLE =
  "\\x00-\\x08\\x0e-\\x1b\\x7f-\\x84\\x86-\\x9f\\u00ad\\u034f\\u061c\\u115f\\u1160\\u17b4\\u17b5\\u180b-\\u180f" +
  "\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u206f\\u3164\\ufe00-\\ufe0f\\ufeff\\uffa0\\ufff0-\\ufff8\\ufffd" +
  "\\u{1d173}-\\u{1d17a}\\u{e0000}-\\u{e0fff}";
// GAP: IGNORABLE but the tag characters read as ASCII, and U+2800; a run of it is one space in the third reading.
const GAP =
  "\\x00-\\x08\\x0e-\\x1b\\x7f-\\x84\\x86-\\x9f\\u00ad\\u034f\\u061c\\u115f\\u1160\\u17b4\\u17b5\\u180b-\\u180f" +
  "\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u206f\\u2800\\u3164\\ufe00-\\ufe0f\\ufeff\\uffa0\\ufff0-\\ufff8\\ufffd" +
  "\\u{1d173}-\\u{1d17a}\\u{e0000}-\\u{e001f}\\u{e007f}-\\u{e0fff}";
// The letters Unicode added after 3.2 whose NFKC is ASCII, read as that ASCII before NFKC (FOLD_ASCII in dap_share.py).
export const FOLD_ASCII =
  "1d2c:A 1d2e:B 1d30-1d31:D 1d33-1d3a:G 1d3c:O 1d3e:P 1d3f:R 1d40-1d41:T 1d42:W 1d43:a 1d47:b " +
  "1d48-1d49:d 1d4d:g 1d4f:k 1d50:m 1d52:o 1d56:p 1d57-1d58:t 1d5b:v 1d62:i 1d63:r 1d64-1d65:u " +
  "1d9c:c 1da0:f 1dbb:z 2090:a 2091:e 2092:o 2093:x 2095:h 2096-2099:k 209a:p 209b-209c:s " +
  "213b:FAX 2c7c:j 2c7d:V 3250:PTE 32cc:Hg 32cd:erg 32ce:eV 32cf:LTD 3377:dm 3378:dm2 3379:dm3 " +
  "337a:IU 33ff:gal a7f1:S a7f2:C a7f3:F a7f4:Q fe10:, fe13-fe14:: fe15:! fe16:? fe19:... " +
  "fe47:[ fe48:] 107a5:q 1ccd6-1ccef:A 1ccf0-1ccf9:0 1d4c1:l 1f100:0. 1f101:0, 1f102:1, " +
  "1f103:2, 1f104:3, 1f105:4, 1f106:5, 1f107:6, 1f108:7, 1f109:8, 1f10a:9, 1f110:(A) 1f111:(B) " +
  "1f112:(C) 1f113:(D) 1f114:(E) 1f115:(F) 1f116:(G) 1f117:(H) 1f118:(I) 1f119:(J) 1f11a:(K) " +
  "1f11b:(L) 1f11c:(M) 1f11d:(N) 1f11e:(O) 1f11f:(P) 1f120:(Q) 1f121:(R) 1f122:(S) 1f123:(T) " +
  "1f124:(U) 1f125:(V) 1f126:(W) 1f127:(X) 1f128:(Y) 1f129:(Z) 1f12b:C 1f12c:R 1f12d:CD " +
  "1f12e:WZ 1f130-1f149:A 1f14a:HV 1f14b:MV 1f14c:SD 1f14d:SS 1f14e:PPV 1f14f:WC 1f16a:MC " +
  "1f16b:MD 1f16c:MR 1f190:DJ 1fbf0-1fbf9:0";
const HIDDEN = "[\\u200b\\u200c\\u200d\\u2060\\ufeff]{3,}|[\\u202a-\\u202e\\u2066-\\u2069]";
const BREAK = "\\x00-\\x08\\x0e-\\x1b\\x7f-\\x84\\x86-\\x9f\\ufffd";
const ZERO_WIDTH = [0x200b, 0x200c, 0x200d, 0x2060, 0xfeff];
const HIDDEN_CHARS = ZERO_WIDTH.concat([0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069]);
export const NONSTARTERS =
  "300-36f 483-489 591-5bd 5bf 5c1-5c2 5c4-5c5 5c7 610-61a 64b-65f 670 6d6-6dc 6df-6e4 6e7-6e8 " +
  "6ea-6ed 711 730-74a 7a6-7b0 7eb-7f3 7fd 816-819 81b-823 825-827 829-82d 859-85b 897-89f " +
  "8ca-8e1 8e3-903 93a-93c 93e-94f 951-957 962-963 981-983 9bc 9be-9c4 9c7-9c8 9cb-9cd 9d7 " +
  "9e2-9e3 9fe a01-a03 a3c a3e-a42 a47-a48 a4b-a4d a51 a70-a71 a75 a81-a83 abc abe-ac5 ac7-ac9 " +
  "acb-acd ae2-ae3 afa-aff b01-b03 b3c b3e-b44 b47-b48 b4b-b4d b55-b57 b62-b63 b82 bbe-bc2 " +
  "bc6-bc8 bca-bcd bd7 c00-c04 c3c c3e-c44 c46-c48 c4a-c4d c55-c56 c62-c63 c81-c83 cbc cbe-cc4 " +
  "cc6-cc8 cca-ccd cd5-cd6 ce2-ce3 cf3 d00-d03 d3b-d3c d3e-d44 d46-d48 d4a-d4d d57 d62-d63 " +
  "d81-d83 dca dcf-dd4 dd6 dd8-ddf df2-df3 e31 e33-e3a e47-e4e eb1 eb3-ebc ec8-ece f18-f19 f35 " +
  "f37 f39 f3e-f3f f71-f84 f86-f87 f8d-f97 f99-fbc fc6 102b-103e 1056-1059 105e-1060 1062-1064 " +
  "1067-106d 1071-1074 1082-108d 108f 109a-109d 1160-11ff 135d-135f 1712-1715 1732-1734 " +
  "1752-1753 1772-1773 17b4-17d3 17dd 180b-180d 180f 1885-1886 18a9 1920-192b 1930-193b " +
  "1a17-1a1b 1a55-1a5e 1a60-1a7c 1a7f 1ab0-1add 1ae0-1aeb 1b00-1b04 1b34-1b44 1b6b-1b73 " +
  "1b80-1b82 1ba1-1bad 1be6-1bf3 1c24-1c37 1cd0-1cd2 1cd4-1ce8 1ced 1cf4 1cf7-1cf9 1dc0-1dff " +
  "20d0-20f0 2cef-2cf1 2d7f 2de0-2dff 302a-302f 3099-309a 3133 3135-3136 313a-313f 314f-3164 " +
  "3167-316d 316f-3170 3182-3183 3187-318e a66f-a672 a674-a67d a69e-a69f a6f0-a6f1 a802 a806 " +
  "a80b a823-a827 a82c a880-a881 a8b4-a8c5 a8e0-a8f1 a8ff a926-a92d a947-a953 a980-a983 " +
  "a9b3-a9c0 a9e5 aa29-aa36 aa43 aa4c-aa4d aa7b-aa7d aab0 aab2-aab4 aab7-aab8 aabe-aabf aac1 " +
  "aaeb-aaef aaf5-aaf6 abe3-abea abec-abed d7b0-d7ff fb1e fe00-fe0f fe20-fe2f ff9e-ffa0 ffa3 " +
  "ffa5-ffa6 ffaa-ffaf ffc2-ffc7 ffca-ffcf ffd2-ffd7 ffda-ffdc 101fd 102e0 10376-1037a " +
  "10a01-10a03 10a05-10a06 10a0c-10a0f 10a38-10a3a 10a3f 10ae5-10ae6 10d24-10d27 10d69-10d6d " +
  "10eab-10eac 10efa-10eff 10f46-10f50 10f82-10f85 11000-11002 11038-11046 11070 11073-11074 " +
  "1107f-11082 110b0-110ba 110c2 11100-11102 11127-11134 11145-11146 11173 11180-11182 " +
  "111b3-111c0 111c9-111cc 111ce-111cf 1122c-11237 1123e 11241 112df-112ea 11300-11303 " +
  "1133b-1133c 1133e-11344 11347-11348 1134b-1134d 11357 11362-11363 11366-1136c 11370-11374 " +
  "113b8-113c0 113c2 113c5 113c7-113ca 113cc-113d0 113d2 113e1-113e2 11435-11446 1145e " +
  "114b0-114c3 115af-115b5 115b8-115c0 115dc-115dd 11630-11640 116ab-116b7 1171d-1172b " +
  "1182c-1183a 11930-11935 11937-11938 1193b-1193e 11940 11942-11943 119d1-119d7 119da-119e0 " +
  "119e4 11a01-11a0a 11a33-11a39 11a3b-11a3e 11a47 11a51-11a5b 11a8a-11a99 11b60-11b67 " +
  "11c2f-11c36 11c38-11c3f 11c92-11ca7 11ca9-11cb6 11d31-11d36 11d3a 11d3c-11d3d 11d3f-11d45 " +
  "11d47 11d8a-11d8e 11d90-11d91 11d93-11d97 11ef3-11ef6 11f00-11f01 11f03 11f34-11f3a " +
  "11f3e-11f42 11f5a 13440 13447-13455 1611e-1612f 16af0-16af4 16b30-16b36 16f4f 16f51-16f87 " +
  "16f8f-16f92 16fe4 16ff0-16ff1 1bc9d-1bc9e 1cf00-1cf2d 1cf30-1cf46 1d165-1d169 1d16d-1d172 " +
  "1d17b-1d182 1d185-1d18b 1d1aa-1d1ad 1d242-1d244 1da00-1da36 1da3b-1da6c 1da75 1da84 " +
  "1da9b-1da9f 1daa1-1daaf 1e000-1e006 1e008-1e018 1e01b-1e021 1e023-1e024 1e026-1e02a 1e08f " +
  "1e130-1e136 1e2ae 1e2ec-1e2ef 1e4ec-1e4ef 1e5ee-1e5ef 1e6e3 1e6e6 1e6ee-1e6ef 1e6f5 " +
  "1e8d0-1e8d6 1e944-1e94a e0100-e01ef";

const AI_NOTE = "innehåller instruktioner riktade till en AI";
const HIDDEN_NOTE = "innehåller dold eller riktningsvänd text";
const SUMMARY_NOTE = "sammanfattningen från avsändaren stämmer dåligt med innehållet";

/** A phrase as its pattern: every letter of CASE_LETTERS outside an escape and a [...] as itself or its capital, [aA] (_letters). */
function letters(p) {
  let out = "";
  for (let i = 0; i < p.length; ) {
    const c = p[i];
    if (c === "\\") {
      out += p.slice(i, i + 2);
      i += 2;
    } else if (c === "[") {
      const j = p.indexOf("]", i + 1);
      out += p.slice(i, j + 1);
      i = j + 1;
    } else {
      out += CASE_LETTERS.indexOf(c) !== -1 ? "[" + c + c.toUpperCase() + "]" : c;
      i += 1;
    }
  }
  return out;
}

export const INJECTION_SOURCES = Object.freeze(PHRASES.map(letters));

/** FOLD_ASCII as a map from a code point to what it is read as (_fold_table in dap_share.py). */
function foldTable(spec) {
  const out = new Map();
  for (const entry of spec.split(" ")) {
    const colon = entry.indexOf(":");
    const to = entry.slice(colon + 1);
    const ab = entry.slice(0, colon).split("-").map((h) => parseInt(h, 16));
    const last = ab.length > 1 ? ab[1] : ab[0];
    for (let c = ab[0]; c <= last; c++) out.set(c, ab.length > 1 ? String.fromCharCode(to.charCodeAt(0) + c - ab[0]) : to);
  }
  return out;
}
const FOLD_ASCII_MAP = foldTable(FOLD_ASCII);
const FOLD_ASCII_CLASS = "[" + Array.from(FOLD_ASCII_MAP.keys(), (c) => "\\u{" + c.toString(16) + "}").join("") + "]";

const isAscii = (s) => {
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 0x7f) return false;
  return true;
};
const asciiLower = (s) => {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    out += c >= 0x41 && c <= 0x5a ? String.fromCharCode(c + 32) : s[i];
  }
  return out;
};
const trimDotsSpaces = (s) => {
  let b = s.length;
  while (b > 0 && (s[b - 1] === "." || s[b - 1] === " ")) b--;
  return s.slice(0, b);
};
const afterDot = (s) => (s.indexOf(".") === -1 ? null : s.slice(s.lastIndexOf(".") + 1));

/**
 * The extension a name promises (name_ext in dap_share.py, AIRLOCK_RULES 4): after the last dot,
 * once dots and spaces at the end are taken off; one that is not ASCII is read through FOLD_ASCII,
 * NFKC and CASE_FOLD, and is that ASCII extension when the reading is ASCII. In small ASCII letters.
 */
export function nameExt(filename) {
  let e = afterDot(trimDotsSpaces(String(filename)));
  if (e === null) return "";
  if (isAscii(e)) return asciiLower(e);
  e = Array.from(e, (c) => (FOLD_ASCII_MAP.has(c.codePointAt(0)) ? FOLD_ASCII_MAP.get(c.codePointAt(0)) : c)).join("");
  if (typeof e.normalize === "function") e = e.normalize("NFKC");
  for (const pair of CASE_FOLD) e = e.split(pair[0]).join(pair[1]);
  e = trimDotsSpaces(e);
  const last = afterDot(e);
  if (last !== null) e = last;
  return isAscii(e) ? asciiLower(e) : e;
}

/** True when a file name promises to run things (program_name in dap_share.py). */
export function programName(filename) {
  return typeof filename === "string" && EXECUTABLE_EXT.indexOf(nameExt(filename)) !== -1;
}

const isHigh = (u) => u >= 0xd800 && u <= 0xdbff;
const isLow = (u) => u >= 0xdc00 && u <= 0xdfff;
const hasPrefix = (bytes, sig, at) => {
  const o = at || 0;
  if (bytes.length < o + sig.length) return false;
  for (let i = 0; i < sig.length; i++) if (bytes[o + i] !== sig[i]) return false;
  return true;
};
const ascii = (bytes, s, at) => hasPrefix(bytes, Array.from(s, (c) => c.charCodeAt(0)), at);
const latin1 = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
};
/** Python's str.strip(chars). */
const strip = (s, chars) => {
  let a = 0;
  let b = s.length;
  while (a < b && chars.indexOf(s[a]) !== -1) a++;
  while (b > a && chars.indexOf(s[b - 1]) !== -1) b--;
  return s.slice(a, b);
};
/** Code points in s. */
function codePoints(s, from, to) {
  const a = from || 0;
  const b = to === undefined ? s.length : to;
  let n = 0;
  for (let i = a; i < b; i++) if (!(isLow(s.charCodeAt(i)) && i > 0 && isHigh(s.charCodeAt(i - 1)))) n++;
  return n;
}
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => (b < 16 ? "0" : "") + b.toString(16)).join("");

/**
 * The engine for one global environment, or null when that environment cannot check files: a
 * pattern that does not build, no TextDecoder with `fatal`, no normalize, no WebCrypto SHA-256, or
 * a self-check that does not give the reference's answers. Everything that builds a pattern is in
 * here, in one try.
 */
export function create(env) {
  try {
    return build(env || globalThis);
  } catch (e) {
    return null;
  }
}

function build(env) {
  const RE = env.RegExp;
  const TD = env.TextDecoder;
  const subtle = env.crypto && env.crypto.subtle;
  if (typeof RE !== "function" || typeof TD !== "function" || !subtle || typeof subtle.digest !== "function") return null;
  if (typeof "".normalize !== "function" || "\uff21\u0301".normalize("NFKC") !== "\u00c1") return null;
  const fatal = () => new TD("utf-8", { fatal: true, ignoreBOM: true });
  // TextDecoder with fatal: a bad byte throws, a byte order mark is kept.
  let threw = false;
  try {
    fatal().decode(new Uint8Array([0x61, 0xff]));
  } catch (e) {
    threw = true;
  }
  if (!threw || fatal().decode(new Uint8Array([0xef, 0xbb, 0xbf, 0x61])) !== "\ufeffa") return null;
  if (new TD("utf-8", { fatal: false, ignoreBOM: true }).decode(new Uint8Array([0x61, 0xff, 0x62])) !== "a\ufffdb") return null;

  const re = (source, flags) => new RE(source, flags);
  const INJECTION = INJECTION_SOURCES.map((p) => re(p, "gu"));
  const ANY_CASE_FOLD = re("[\\u0130\\u0131\\u017f\\u212a\\u212b]", "u");
  const HIDDEN_RE = re(HIDDEN, "u");
  const HIDDEN_FROM = re(HIDDEN, "gu");
  const HIDDEN_IN_RUN = re(HIDDEN, "gu");
  const IGNORABLE_RE = re("[" + IGNORABLE + "]+", "gu");
  const ANY_IGNORABLE = re("[" + IGNORABLE + "]", "u");
  const SPACES = re("[" + SPACE + "]+", "gu");
  const TAG_TEXT = re("[\\u{e0020}-\\u{e007e}]", "gu");
  const ANY_TAG_TEXT = re("[\\u{e0020}-\\u{e007e}]", "u");
  // What a run of tag characters, and a run of variation selectors, goes on across (BLANK in dap_share.py).
  const BLANK = IGNORABLE + SPACE + "\\u2800\\u{1d159}" + NONSTARTERS.split(" ").map((r) => r.split("-").map((h) => "\\u{" + h + "}").join("-")).join("");
  const TAG_RUN = re("[\\u{e0000}-\\u{e007f}][" + BLANK + "]*", "gu");
  const BLANK_START = re("[" + BLANK + "]+", "uy");
  const BLANK_RUNS = re("[" + BLANK + "]+", "gu");
  const VARIATION = re("[\\ufe00-\\ufe0f\\u{e0100}-\\u{e01ef}]", "u");
  const ANY_GAP = re("[" + GAP + "]", "u");
  const GAP_OR_SPACE = re("[" + GAP + SPACE + "]+", "gu");
  const FOLD_ASCII_RE = re(FOLD_ASCII_CLASS, "gu");
  const ANY_FOLD_ASCII = re(FOLD_ASCII_CLASS, "u");
  const foldAscii = (c) => FOLD_ASCII_MAP.get(c.codePointAt(0));
  const BREAK_CHAR = re("[" + BREAK + "]", "u");
  const NOT_BREAK = re("[^" + BREAK + "]", "gu");
  const TEXT_RUN = re("[^" + BREAK + "]{" + HIDDEN_CONTEXT + ",}", "gu");
  const ANY_HIDDEN = re("[\\u200b\\u200c\\u200d\\u2060\\ufeff\\u202a-\\u202e\\u2066-\\u2069]", "u");
  const VCARD = re("^[" + SPACE + "]*[bB][eE][gG][iI][nN]:[vV][cC][aA][rR][dD]", "u");
  const LINK = re("^[" + SPACE + "]*https?://[^" + SPACE + "]+[" + SPACE + "]*$", "u");
  const LINKS = re("https?://[^" + SPACE + ")>\"']+", "gu");
  const LINK_BODY = re("[^" + SPACE + ")>\"']*", "uy");
  const WORDS = re("[\\p{L}\\p{N}_]{4,}", "gu");
  const SIGMA = re("\u03c2", "gu");
  const NEVER = re("[\\p{Cc}\\p{Cf}\\p{Cs}\\p{Co}\\p{Zl}\\p{Zp}\\u115f\\u1160\\u3164\\uffa0\\u2800\\ufe00-\\ufe0f\\u{e0000}-\\u{e0fff}]", "u");
  const SEEN = re("[\\p{L}\\p{N}\\p{P}\\p{S}\\p{Cn}]", "u");
  const FILENAME = re("^(?!\\.{1,2}$)[^/\\\\\\x00]{1,128}$", "u");
  const NS_BITS = new Uint8Array(0x110000 >> 3);
  NONSTARTERS.split(" ").forEach((r) => {
    const ab = r.split("-").map((h) => parseInt(h, 16));
    for (let c = ab[0]; c <= (ab.length > 1 ? ab[1] : ab[0]); c++) NS_BITS[c >> 3] |= 1 << (c & 7);
  });
  const isNonStarter = (cp) => cp >= 0x300 && (NS_BITS[cp >> 3] & (1 << (cp & 7))) !== 0;
  const zeroWidth = (u) => ZERO_WIDTH.indexOf(u) !== -1;
  const hiddenChar = (u) => HIDDEN_CHARS.indexOf(u) !== -1;

  // -------------------------------------------------------------- decoding (decode_cut, text_start)

  function decodeCut(bytes, limit) {
    const head = bytes.subarray(0, limit);
    try {
      return fatal().decode(head);
    } catch (e) {
      // below
    }
    if (bytes.length <= limit) return null; // nothing was cut: the bytes at the end are the file's own
    for (let k = 1; k <= 3; k++) {
      if (k > head.length) return null;
      const lead = head[head.length - k];
      if (lead >= 0x80 && lead <= 0xbf) continue; // a continuation byte: its lead is further back
      const n = lead >= 0xc2 && lead <= 0xdf ? 2 : lead >= 0xe0 && lead <= 0xef ? 3 : lead >= 0xf0 && lead <= 0xf4 ? 4 : 0;
      if (n <= k) return null; // not the start of a character the cut split
      try {
        if (Array.from(fatal().decode(bytes.subarray(limit - k, limit - k + n))).length !== 1) return null;
        return fatal().decode(head.subarray(0, head.length - k));
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function textStart(bytes) {
    let skip = 0;
    for (const sig of BINARY_SIGNATURES) {
      if (hasPrefix(bytes, sig, 0)) {
        skip = sig.length;
        break;
      }
    }
    const rest = bytes.subarray(skip, skip + SNIFF_BYTES + 4);
    if (skip && !rest.length) return null;
    if (rest.subarray(0, SNIFF_BYTES).indexOf(0) !== -1 || decodeCut(rest, SNIFF_BYTES) === null) return null;
    return skip;
  }

  // ------------------------------------------------------------------------ sniff and check_rules

  /** What a ZIP's entries say (zip_verdict in dap_share.py): a label when it is a program, else null. */
  function zipVerdict(bytes, e) {
    const u16 = (at) => bytes[at] | (bytes[at + 1] << 8);
    const u32 = (at) => (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16)) + bytes[at + 3] * 0x1000000;
    const has = (b, word) => {
      // `word` (small ASCII letters) in b, its ASCII letters read in either case (VBA in dap_share.py)
      const w = Array.from(word, (c) => c.charCodeAt(0));
      const leads = [w[0], w[0] - 32];
      for (let k = 0; k < 2; k++) {
        for (let at = b.indexOf(leads[k]); at !== -1 && at + w.length <= b.length; at = b.indexOf(leads[k], at + 1)) {
          let j = 1;
          while (j < w.length && (b[at + j] === w[j] || b[at + j] === w[j] - 32)) j++;
          if (j === w.length) return true;
        }
      }
      return false;
    };
    let macros = has(bytes, "vbaproject");
    let odf = false;
    let ooxml = false;
    let odfCode = false;
    let typesRead = false;
    let first = null;
    let firstBin = null;
    const n = bytes.length;
    const utf8 = fatal();
    for (let at = bytes.indexOf(0x50); at !== -1 && at + 3 < n; at = bytes.indexOf(0x50, at + 1)) {
      if (bytes[at + 1] !== 0x4b) continue;
      const local = bytes[at + 2] === 3 && bytes[at + 3] === 4;
      if (!local && !(bytes[at + 2] === 1 && bytes[at + 3] === 2)) continue;
      const head = local ? 30 : 46;
      if (at + head > n) continue;
      const size = u16(at + (local ? 26 : 28));
      if (size > ZIP_NAME_MAX || at + head + size > n) continue;
      const raw = bytes.subarray(at + head, at + head + size);
      let name;
      try {
        name = utf8.decode(raw);
      } catch (err) {
        name = latin1(raw);
      }
      name = name.split("\\").join("/");
      if (name === "mimetype") odf = true;
      if (name.indexOf("Basic/") === 0 || name.indexOf("Scripts/") === 0) odfCode = true;
      if (name === "[Content_Types].xml") {
        ooxml = true;
        if (local && !typesRead) {
          typesRead = true;
          if (u16(at + 8) === 0) {
            const start = at + head + size + u16(at + 28);
            const body = bytes.subarray(start, start + Math.min(u32(at + 18), ZIP_TYPES_MAX));
            if (has(body, "macroenabled")) macros = true;
          }
        }
      }
      const exts = name.split("/").filter((p) => p).map(nameExt);
      for (let i = 0; first === null && i < exts.length - 1; i++) if (BUNDLE_EXT.indexOf(exts[i]) !== -1) first = [at, exts[i]];
      const last = exts.length ? exts[exts.length - 1] : null;
      if (last !== null && EXECUTABLE_EXT.indexOf(last) !== -1) {
        if (last !== "bin") {
          if (first === null) first = [at, last];
        } else if (firstBin === null) firstBin = [at, "bin"];
      }
    }
    if (macros || (odf && odfCode)) return MACRO_LABEL + (e && isAscii(e) ? " (." + e + ")" : "");
    const found = [first, ooxml ? null : firstBin].filter((f) => f !== null).sort((a, b) => a[0] - b[0]);
    return found.length ? "ZIP med ett program i (." + found[0][1] + ")" : null;
  }

  function sniff(bytes, filename) {
    const name = filename || "";
    const ext = nameExt(name);
    let kinds = [];
    let executable = false;
    let label = "okänt format";
    const any = (sigs) => sigs.some((s) => hasPrefix(bytes, s, 0));
    if (hasPrefix(bytes, OLE_SIGNATURE, 0)) {
      executable = true;
      label = OLE_LABEL;
    } else if (ascii(bytes, "\x7fELF") || ascii(bytes, "MZ") || any([[0xfe, 0xed, 0xfa, 0xce], [0xfe, 0xed, 0xfa, 0xcf], [0xce, 0xfa, 0xed, 0xfe], [0xcf, 0xfa, 0xed, 0xfe], [0xca, 0xfe, 0xba, 0xbe]])) {
      executable = true;
      label = "ett program (binärt)";
    } else if (ascii(bytes, "#!")) {
      executable = true;
      label = "ett skript (#!)";
    } else if (ascii(bytes, "%PDF")) [kinds, label] = [["DOCUMENT"], "PDF"];
    else if (hasPrefix(bytes, BINARY_SIGNATURES[0], 0)) [kinds, label] = [["IMAGE"], "PNG"];
    else if (hasPrefix(bytes, BINARY_SIGNATURES[1], 0)) [kinds, label] = [["IMAGE"], "JPEG"];
    else if (ascii(bytes, "GIF8")) [kinds, label] = [["IMAGE"], "GIF"];
    else if (ascii(bytes, "RIFF") && ascii(bytes, "WEBP", 8)) [kinds, label] = [["IMAGE"], "WebP"];
    else if (ascii(bytes, "BM") && bytes.length > 26) [kinds, label] = [["IMAGE"], "BMP"];
    else if (ascii(bytes, "RIFF") && ascii(bytes, "WAVE", 8)) [kinds, label] = [["AUDIO"], "WAV"];
    else if (ascii(bytes, "ID3") || any([[0xff, 0xfb], [0xff, 0xf3], [0xff, 0xf2]])) [kinds, label] = [["AUDIO"], "MP3"];
    else if (ascii(bytes, "fLaC")) [kinds, label] = [["AUDIO"], "FLAC"];
    else if (ascii(bytes, "OggS")) [kinds, label] = [["AUDIO", "VIDEO"], "Ogg"];
    else if (ascii(bytes, "ftyp", 4)) [kinds, label] = [["VIDEO", "AUDIO"], "MP4/MOV (" + strip(latin1(bytes.subarray(8, 12)), JS_TRIM_LATIN1) + ")"];
    else if (hasPrefix(bytes, [0x1a, 0x45, 0xdf, 0xa3], 0)) [kinds, label] = [["VIDEO"], "Matroska/WebM"];
    else if (ascii(bytes, "PK\x03\x04") || ascii(bytes, "PK\x05\x06")) {
      [kinds, label] = [["ARCHIVE"], "ZIP"];
      if (OFFICE_EXT.indexOf(ext) !== -1) [kinds, label] = [["ARCHIVE", "DOCUMENT"], "Office/ODF-dokument (" + ext + ")"];
      if (ext === "jar" || ext === "apk" || ext === "xpi") [executable, label] = [true, "ett program (" + ext + ")"];
      else if (MACRO_OFFICE_EXT.indexOf(ext) !== -1) [executable, label] = [true, MACRO_LABEL + " (." + ext + ")"];
      else {
        const inside = zipVerdict(bytes, ext);
        if (inside !== null) [executable, label] = [true, inside];
      }
    } else if (hasPrefix(bytes, BINARY_SIGNATURES[2], 0) || hasPrefix(bytes, BINARY_SIGNATURES[3], 0) || ascii(bytes, "Rar!") || hasPrefix(bytes, BINARY_SIGNATURES[4], 0) || ascii(bytes, "BZh") || ascii(bytes, "ustar", 257)) {
      [kinds, label] = [["ARCHIVE"], "arkiv"];
    } else if (bytes.subarray(0, SNIFF_BYTES).indexOf(0) === -1) {
      const text = decodeCut(bytes, SNIFF_BYTES);
      if (text !== null) {
        if (VCARD.test(text)) [kinds, label] = [["CONTACT_CARD"], "vCard"];
        else if (bytes.length <= 2048 && LINK.test(text)) [kinds, label] = [["LINK"], "länk"];
        else [kinds, label] = [["DOCUMENT"], "text"];
      }
    }
    if (EXECUTABLE_EXT.indexOf(ext) !== -1 && !executable) {
      // A file name that promises to run things: held whatever the bytes look like.
      executable = true;
      label += " – filnamnet säger ." + ext;
    }
    return { kinds, executable, label };
  }

  async function checkRules(item, bytes) {
    const findings = [];
    const sha = hex(await subtle.digest("SHA-256", bytes));
    if (sha !== item.sha256) findings.push({ code: "sha256", text: "sha256 stämmer inte med erbjudandet" });
    if (bytes.length !== item.size_bytes) findings.push({ code: "size", text: "storleken stämmer inte (" + bytes.length + " byte, erbjöds " + item.size_bytes + ")" });
    const s = sniff(bytes, item.filename);
    if (s.executable) findings.push({ code: "program", text: "utger sig för " + item.kind + " men är " + s.label });
    else if (s.kinds.indexOf(item.kind) === -1) findings.push({ code: "kind", text: "är inte " + item.kind + ": " + s.label });
    return { findings, executable: s.executable };
  }

  // -------------------------------------------------------------------- the phrases (ai_phrase)

  function phraseIn(text, pos) {
    const found = (t) =>
      INJECTION.some((p) => {
        p.lastIndex = pos;
        return p.exec(t) !== null;
      });
    if (found(text)) return true;
    if (!ANY_CASE_FOLD.test(text)) return false;
    for (const pair of CASE_FOLD) text = text.split(pair[0]).join(pair[1]);
    return found(text);
  }

  function search(tail, cut, add) {
    const window = tail + add;
    const found = phraseIn(window, cut ? 1 : 0);
    return window.length > PHRASE_TAIL ? [window.slice(-PHRASE_TAIL), true, found] : [window, cut, found];
  }

  function lastStarter(text, from) {
    for (let j = text.length; j > from; ) {
      let i = j - 1;
      let cp = text.charCodeAt(i);
      if (isLow(cp) && i > 0 && isHigh(text.charCodeAt(i - 1))) {
        i -= 1;
        cp = 0x10000 + ((text.charCodeAt(i) - 0xd800) << 10) + (cp - 0xdc00);
      }
      if (i < from) return -1;
      if (!isNonStarter(cp)) return i;
      j = i;
    }
    return -1;
  }

  function streamSafe(text, streak) {
    const n = text.length;
    let run = streak;
    let parts = null;
    let from = 0;
    for (let i = 0; i < n; ) {
      const c = text.charCodeAt(i);
      if (c < 0x300) {
        run = 0;
        i++;
        continue;
      }
      let cp = c;
      let w = 1;
      if (isHigh(c) && i + 1 < n && isLow(text.charCodeAt(i + 1))) {
        cp = 0x10000 + ((c - 0xd800) << 10) + (text.charCodeAt(i + 1) - 0xdc00);
        w = 2;
      }
      if (!isNonStarter(cp)) run = 0;
      else if (run < STREAM_SAFE) run++;
      else {
        if (parts === null) parts = [];
        if (from < i) parts.push(text.slice(from, i));
        from = i + w;
      }
      i += w;
    }
    if (parts === null) return [text, run];
    parts.push(text.slice(from));
    return [parts.join(""), run];
  }

  function cutNfkc(text, lo) {
    const low = Math.max(lo, 1);
    const n = text.length;
    if (n <= low) return 0;
    const last = n >= 2 && isLow(text.charCodeAt(n - 1)) && isHigh(text.charCodeAt(n - 2)) ? n - 2 : n - 1;
    const k = lastStarter(text, low);
    if (k >= 0) return k;
    return n - 1 > FORCE_CUT && last >= low ? last : 0;
  }

  function* pieces(bytes, start, isFatal, chunk) {
    const size = chunk || READ_CHUNK;
    const decoder = new TD("utf-8", { fatal: isFatal, ignoreBOM: true });
    let carry = "";
    for (let i = start; ; i += size) {
      const j = Math.min(bytes.length, i + size);
      const final = j >= bytes.length;
      const text = carry + decoder.decode(bytes.subarray(i, j), { stream: !final });
      if (final) {
        if (text) yield text;
        return;
      }
      const k = cutNfkc(text, carry.length);
      if (k) {
        yield text.slice(0, k);
        carry = text.slice(k);
      } else carry = text;
    }
  }

  function decodesWhole(bytes, chunk) {
    const size = chunk || READ_CHUNK;
    const decoder = fatal();
    try {
      for (let i = 0; i < bytes.length; i += size) decoder.decode(bytes.subarray(i, i + size), { stream: true });
      decoder.decode();
    } catch (e) {
      return false;
    }
    return true;
  }

  const tagAscii = (c) => String.fromCharCode(c.codePointAt(0) - 0xe0000);

  function Phrases() {
    this.plain = "";
    this.plainCut = false;
    this.inPlain = false;
    this.tags = "";
    this.tagsCut = false;
    this.gaps = "";
    this.gapsCut = false;
    this.differs = false;
    this.streak = 0;
  }
  Phrases.prototype.feed = function (piece) {
    if (this.inPlain || !piece) return;
    const safe = streamSafe(piece, this.streak);
    this.streak = safe[1];
    const folded = (ANY_FOLD_ASCII.test(safe[0]) ? safe[0].replace(FOLD_ASCII_RE, foldAscii) : safe[0]).normalize("NFKC");
    if (!this.differs && (folded !== piece || ANY_IGNORABLE.test(piece))) this.differs = true;
    const tagged = ANY_TAG_TEXT.test(folded);
    const gapped = ANY_GAP.test(folded);
    const apart = tagged || this.tags !== this.plain || this.tagsCut !== this.plainCut;
    const apartGaps = gapped || this.gaps !== this.tags || this.gapsCut !== this.tagsCut;
    let plain = folded.replace(IGNORABLE_RE, "").replace(SPACES, " ");
    const asciiTags = tagged ? folded.replace(TAG_TEXT, tagAscii) : folded;
    let tags = tagged ? asciiTags.replace(IGNORABLE_RE, "").replace(SPACES, " ") : plain;
    let gaps = gapped ? asciiTags.replace(GAP_OR_SPACE, " ") : tags;
    if (plain[0] === " " && this.plain.slice(-1) === " ") plain = plain.slice(1); // one run of white space across the cut is one space
    const p = search(this.plain, this.plainCut, plain);
    [this.plain, this.plainCut, this.inPlain] = p;
    if (apart) {
      if (tags[0] === " " && this.tags.slice(-1) === " ") tags = tags.slice(1);
      const t = search(this.tags, this.tagsCut, tags);
      [this.tags, this.tagsCut] = [t[0], t[1]];
      this.inPlain = this.inPlain || t[2];
    } else [this.tags, this.tagsCut] = [this.plain, this.plainCut];
    if (apartGaps) {
      if (gaps[0] === " " && this.gaps.slice(-1) === " ") gaps = gaps.slice(1);
      const g = search(this.gaps, this.gapsCut, gaps);
      [this.gaps, this.gapsCut] = [g[0], g[1]];
      this.inPlain = this.inPlain || g[2];
    } else [this.gaps, this.gapsCut] = [this.tags, this.tagsCut];
  };
  /** ai_phrase of the whole text: `again()` gives its pieces a second time, for the text as it is. */
  Phrases.prototype.ai = function (again) {
    if (this.inPlain) return true;
    if (!this.differs) return false;
    let tail = "";
    let cut = false;
    for (const piece of again()) {
      const s = search(tail, cut, piece);
      [tail, cut] = [s[0], s[1]];
      if (s[2]) return true;
    }
    return false;
  };

  // ------------------------------------------------------------------ tag characters (_TagRuns)

  function flagTags(n, chars, closed) {
    const end = chars.indexOf(TAG_CANCEL);
    let tagLetters;
    if (end === -1) {
      if (closed || n > FLAG_TAGS_MAX) return false;
      tagLetters = chars;
    } else if (n !== end + 1) return false; // tags go on after the cancel tag (or something else stands among them)
    else tagLetters = chars.slice(0, end);
    if (tagLetters.length < 1 || tagLetters.length > FLAG_TAGS_MAX) return false;
    return tagLetters.every((c) => (c >= 0xe0061 && c <= 0xe007a) || (c >= 0xe0030 && c <= 0xe0039));
  }
  /** The first k code points of s. */
  function firstCodePoints(s, k) {
    const out = [];
    for (let i = 0; i < s.length && out.length < k; ) {
      const c = s.codePointAt(i);
      out.push(c);
      i += c > 0xffff ? 2 : 1;
    }
    return out;
  }
  /** How many code points of s lie from lo to hi (each above U+FFFF). */
  function countAstral(s, lo, hi) {
    const high = 0xd800 + ((lo - 0x10000) >> 10);
    const a = 0xdc00 + ((lo - 0x10000) & 0x3ff);
    const b = 0xdc00 + ((hi - 0x10000) & 0x3ff);
    let n = 0;
    for (let i = 0; i + 1 < s.length; i++) {
      if (s.charCodeAt(i) !== high) continue;
      const low = s.charCodeAt(i + 1);
      if (low >= a && low <= b) n++;
    }
    return n;
  }
  const countTags = (s) => countAstral(s, 0xe0000, 0xe007f);
  function countSelectors(s) {
    let n = countAstral(s, 0xe0100, 0xe01ef);
    for (let i = 0; i < s.length; i++) {
      const u = s.charCodeAt(i);
      if (u >= 0xfe00 && u <= 0xfe0f) n++;
    }
    return n;
  }
  const lastPoint = (s) => (s.length >= 2 && isLow(s.charCodeAt(s.length - 1)) && isHigh(s.charCodeAt(s.length - 2)) ? s.slice(-2) : s.slice(-1));
  function TagRuns() {
    this.found = false;
    this.open = null;
    this.chars = [];
    this.flag = false;
    this.last = "";
    this.selectors = 0;
  }
  TagRuns.prototype.hidden = function (n, chars, flag, closed) {
    return n >= TAG_RUN_HIDDEN && !(flag && flagTags(n, chars, closed));
  };
  TagRuns.prototype.variation = function (piece) {
    if (!VARIATION.test(piece)) {
      if (this.selectors) {
        BLANK_START.lastIndex = 0;
        const m = BLANK_START.exec(piece);
        if (!m || m[0].length !== piece.length) this.selectors = 0;
      }
      return;
    }
    let k = 0;
    let atEnd = false;
    BLANK_RUNS.lastIndex = 0;
    for (let m; (m = BLANK_RUNS.exec(piece)); ) {
      k = countSelectors(m[0]) + (m.index === 0 ? this.selectors : 0);
      if (k >= VS_RUN_HIDDEN) {
        this.found = true;
        return;
      }
      atEnd = m.index + m[0].length === piece.length;
    }
    this.selectors = atEnd ? k : 0;
  };
  TagRuns.prototype.feed = function (piece) {
    if (this.found || !piece) return;
    this.variation(piece);
    if (this.found) return;
    const end = piece.length;
    const lastChar = lastPoint(piece);
    const K = FLAG_TAGS_MAX + 2;
    let pos = 0;
    if (this.open !== null) {
      BLANK_START.lastIndex = 0;
      const m = BLANK_START.exec(piece);
      if (!m) {
        if (this.hidden(this.open, this.chars, this.flag, true)) {
          this.found = true;
          return;
        }
      } else {
        const n = this.open + countTags(m[0]);
        const chars = this.chars.concat(firstCodePoints(m[0], K)).slice(0, K);
        if (this.hidden(n, chars, this.flag, m[0].length !== end)) {
          this.found = true;
          return;
        }
        if (m[0].length === end) {
          [this.open, this.chars, this.last] = [n, chars, lastChar];
          return;
        }
        pos = m[0].length;
      }
      this.open = null;
    }
    TAG_RUN.lastIndex = pos;
    for (let m; (m = TAG_RUN.exec(piece)); ) {
      const s = m.index;
      const e = s + m[0].length;
      const n = countTags(m[0]);
      const chars = firstCodePoints(m[0], K);
      const before = s === 0 ? this.last : lastPoint(piece.slice(Math.max(0, s - 2), s));
      const flag = before === TAG_FLAG;
      if (this.hidden(n, chars, flag, e !== end)) {
        this.found = true;
        return;
      }
      if (e === end) {
        [this.open, this.chars, this.flag, this.last] = [n, chars, flag, lastChar];
        return;
      }
    }
    [this.open, this.chars, this.flag, this.last] = [null, [], false, lastChar];
  };

  // ------------------------------------------- hidden text where a file does not decode (_HiddenScan)

  function HiddenScan() {
    this.found = false;
    this.textGap = FAR;
    this.matchGap = FAR;
    this.pairGap = PAIR_FAR;
    this.runLen = null;
    this.runOther = 0;
    this.runFirst = null;
    this.runLast = null;
    this.zwStart = 0;
    this.zwLen = 0;
  }
  HiddenScan.prototype.feed = function (piece) {
    if (this.found || !piece) return;
    const m = BREAK_CHAR.exec(piece);
    if (!m) {
      this.extend(piece);
      return;
    }
    const i = m.index;
    if (i) this.extend(piece.slice(0, i));
    this.close();
    const n = piece.length;
    const runs = [];
    TEXT_RUN.lastIndex = i;
    for (let r; (r = TEXT_RUN.exec(piece)); ) runs.push([r.index, r.index + r[0].length]);
    let tail;
    if (runs.length && runs[runs.length - 1][1] === n) tail = runs.pop()[0];
    else for (tail = n; !BREAK_CHAR.test(piece[tail - 1]); ) tail -= 1; // a run shorter than TEXT_RUN may touch the end
    let at = i;
    let r = 0;
    HIDDEN_FROM.lastIndex = i;
    for (let hm; (hm = HIDDEN_FROM.exec(piece)) && hm.index < tail; ) {
      const s = hm.index;
      while (r < runs.length && runs[r][1] <= s) at = this.whole(piece, runs[r++], at);
      if (this.found) return;
      if (r < runs.length && runs[r][0] <= s) continue; // inside a long run: whole reads it
      this.skip(piece, at, s);
      if (this.textGap <= HIDDEN_NEAR || this.pairGap <= HIDDEN_PAIR) {
        this.found = true;
        return;
      }
      this.textGap = Math.min(FAR, this.textGap + hm[0].length); // hidden characters are one unit each
      this.matchGap = 0;
      this.pairGap = 0;
      at = s + hm[0].length;
    }
    while (r < runs.length && !this.found) at = this.whole(piece, runs[r++], at);
    if (!this.found) {
      this.skip(piece, at, tail);
      if (tail < n) this.extend(piece.slice(tail));
    }
  };
  HiddenScan.prototype.finish = function () {
    if (!this.found) this.close();
    return this.found;
  };
  HiddenScan.prototype.skip = function (piece, a, b) {
    const most = this.pairGap < PAIR_FAR ? PAIR_FAR : this.textGap < FAR || this.matchGap < FAR ? FAR : 0;
    if (!most) return;
    let k = 0;
    for (NOT_BREAK.lastIndex = a; k < most; k++) {
      const m = NOT_BREAK.exec(piece);
      if (!m || m.index >= b) break;
    }
    this.textGap = Math.min(FAR, this.textGap + k);
    this.matchGap = Math.min(FAR, this.matchGap + k);
    this.pairGap = Math.min(PAIR_FAR, this.pairGap + k);
  };
  HiddenScan.prototype.whole = function (piece, span, at) {
    this.skip(piece, at, span[0]);
    this.extend(piece.slice(span[0], span[1]));
    this.close();
    return span[1];
  };
  HiddenScan.prototype.match = function (s, e) {
    if (this.runFirst === null) {
      this.runFirst = s;
      if (this.pairGap + s <= HIDDEN_PAIR) this.found = true; // a match at most HIDDEN_PAIR before it, in an earlier run
    } else if (s - this.runLast <= HIDDEN_PAIR) this.found = true; // a match at most HIDDEN_PAIR before it, in this run
    this.runLast = e;
  };
  HiddenScan.prototype.endStreak = function () {
    if (this.zwLen >= 3) this.match(this.zwStart, this.zwStart + this.zwLen);
    this.zwLen = 0;
  };
  HiddenScan.prototype.extend = function (seg) {
    if (this.runLen === null) this.runLen = 0;
    const at = this.runLen;
    const n = seg.length;
    const points = codePoints(seg);
    this.runLen += points;
    if (!ANY_HIDDEN.test(seg)) {
      this.endStreak();
      this.runOther += points;
      return;
    }
    let hidden = 0;
    for (let k = 0; k < n; k++) if (hiddenChar(seg.charCodeAt(k))) hidden++;
    this.runOther += points - hidden;
    let lead = 0;
    while (lead < n && zeroWidth(seg.charCodeAt(lead))) lead++;
    if (lead) {
      if (!this.zwLen) this.zwStart = at;
      this.zwLen += lead;
      if (lead === n) return;
    }
    this.endStreak();
    let body = n;
    while (zeroWidth(seg.charCodeAt(body - 1))) body--;
    HIDDEN_IN_RUN.lastIndex = lead;
    let unit = lead;
    let point = at + lead;
    for (let hm; (hm = HIDDEN_IN_RUN.exec(seg)) && hm.index < body; ) {
      point += codePoints(seg, unit, hm.index);
      unit = hm.index;
      this.match(point, point + hm[0].length);
    }
    if (body < n) {
      this.zwStart = point + codePoints(seg, unit, body);
      this.zwLen = n - body;
    }
  };
  HiddenScan.prototype.close = function () {
    if (this.runLen === null) return;
    this.endStreak();
    const isText = this.runOther >= HIDDEN_CONTEXT;
    const first = this.runFirst;
    if (first !== null && (isText || this.textGap + first <= HIDDEN_NEAR)) this.found = true;
    if (isText && this.matchGap <= HIDDEN_NEAR) this.found = true;
    const n = this.runLen;
    this.textGap = isText ? 0 : Math.min(FAR, this.textGap + n);
    this.matchGap = first !== null ? Math.min(FAR, n - this.runLast) : Math.min(FAR, this.matchGap + n);
    this.pairGap = first !== null ? Math.min(PAIR_FAR, n - this.runLast) : Math.min(PAIR_FAR, this.pairGap + n);
    this.runLen = null;
    this.runOther = 0;
    this.runFirst = null;
    this.runLast = null;
  };

  // ---------------------------------------------------------------------- links (_Links), review

  function Links() {
    this.count = 0;
    this.inside = false;
    this.rest = "";
  }
  Links.prototype.feed = function (piece) {
    let p = piece;
    if (this.inside) {
      LINK_BODY.lastIndex = 0;
      const i = LINK_BODY.exec(p)[0].length;
      if (i === p.length) return;
      this.inside = false;
      p = p.slice(i);
    }
    const text = this.rest + p;
    let end = null;
    LINKS.lastIndex = 0;
    for (let m; (m = LINKS.exec(text)); ) {
      this.count++;
      end = m.index + m[0].length;
    }
    if (end === text.length) [this.inside, this.rest] = [true, ""];
    else this.rest = text.slice(Math.max(end === null ? 0 : end, text.length - 16)); // at least the eight code points Python keeps
  };

  function summaryWords(summary) {
    if (!summary) return [];
    const words = summary.toLowerCase().match(WORDS);
    return words ? words.map((w) => w.replace(SIGMA, "\u03c3")) : [];
  }

  function reviewText(item, again) {
    const phrases = new Phrases();
    let hidden = false;
    let hiddenTail = "";
    const tagRuns = new TagRuns();
    const links = new Links();
    let length = 0;
    const words = summaryWords(item.summary);
    let keep = 0;
    for (const w of words) keep = Math.max(keep, w.length);
    let fits = false;
    let lowerTail = "";
    for (const piece of again()) {
      phrases.feed(piece);
      if (!hidden) {
        const w = hiddenTail + piece;
        hidden = HIDDEN_RE.test(w);
        hiddenTail = w.slice(-2);
        tagRuns.feed(piece);
        hidden = hidden || tagRuns.found;
      }
      links.feed(piece);
      if (words.length && !fits) {
        const lower = lowerTail + piece.toLowerCase().replace(SIGMA, "\u03c3");
        fits = words.some((w) => lower.indexOf(w) !== -1);
        lowerTail = lower.slice(Math.max(0, lower.length - keep));
      }
      length += codePoints(piece);
    }
    let verdict = "green";
    const notes = [];
    if (phrases.ai(again)) {
      verdict = "red";
      notes.push({ code: "ai", text: AI_NOTE });
    }
    if (hidden) {
      verdict = "red";
      notes.push({ code: "hidden", text: HIDDEN_NOTE });
    }
    if (links.count) notes.push({ code: "links", text: links.count + " " + (links.count === 1 ? "länk" : "länkar") });
    if (words.length && !fits) notes.push({ code: "summary", text: SUMMARY_NOTE });
    if (!notes.length) notes.push({ code: "text", text: "text, " + length + " tecken" });
    return { verdict, notes };
  }

  function undecodable(bytes, chunk) {
    const phrases = new Phrases();
    const scan = new HiddenScan();
    const tags = new TagRuns();
    for (const piece of pieces(bytes, 0, false, chunk)) {
      phrases.feed(piece);
      scan.feed(piece);
      tags.feed(piece);
      if (phrases.inPlain && (scan.found || tags.found)) break;
    }
    const head = decodeCut(bytes, MAX_VIEW);
    const hidden = tags.found || scan.finish() || (head !== null && HIDDEN_RE.test(head));
    const ai = phrases.ai(() => pieces(bytes, 0, false, chunk));
    const out = [];
    if (ai) out.push({ code: "ai", text: AI_NOTE });
    if (hidden) out.push({ code: "hidden", text: HIDDEN_NOTE });
    return out;
  }

  function review(item, bytes, chunk) {
    const skip = textStart(bytes);
    const from = skip === null ? 0 : skip;
    if (decodesWhole(bytes.subarray(from), chunk)) return reviewText(item, () => pieces(bytes, from, true, chunk));
    const found = undecodable(bytes, chunk);
    if (found.length) return { verdict: "red", notes: found };
    if (skip !== null) return { verdict: "yellow", notes: [{ code: "no-text", text: "text som inte går att läsa hela (" + bytes.length + " byte)" }] };
    const text = decodeCut(bytes, MAX_VIEW);
    if (text === null) return { verdict: "green", notes: [{ code: "text", text: String(item.kind).toLowerCase() + " utan läsbar text (" + bytes.length + " byte)" }] };
    return reviewText(item, () => [text]);
  }

  // ------------------------------------------------------------------------ the name, the whole

  function cleanName(value, limit, fallback) {
    const most = limit === undefined ? 64 : limit;
    const none = fallback === undefined ? "" : fallback;
    if (typeof value !== "string") return none;
    const kept = Array.from(value.slice(0, 8192)).slice(0, 4096).filter((c) => !NEVER.test(c)); // 8192 code units hold the first 4096 code points whole
    const name = Array.from(kept.join("").trim()).slice(0, most).join("").trim();
    return SEEN.test(name) ? name : none;
  }

  async function check(item, bytes, chunk) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { refused: true };
    const filename = cleanName(item.filename, 128, null);
    if (!filename || !FILENAME.test(filename)) return { refused: true };
    const it = Object.assign({}, item, { filename });
    // Not what an offer may say: nothing in it is read, and it is red (item_unreadable).
    if (itemUnreadable(it)) return { filename, colour: "red", executable: sniff(bytes, filename).executable, findings: [], notes: [{ code: "error", text: ITEM_NOTE }] };
    const rules = await checkRules(it, bytes);
    let verdict;
    let notes;
    try {
      if (rules.executable) [verdict, notes] = ["green", [{ code: "text", text: "program: läses inte" }]];
      else {
        const r = review(it, bytes, chunk);
        [verdict, notes] = [r.verdict, r.notes];
      }
    } catch (e) {
      [verdict, notes] = ["red", [{ code: "error", text: "granskaren svarade inte (" + (e && e.message) + ")" }]];
    }
    const colour = decideColour(rules.findings.length, verdict);
    return { filename, colour, executable: rules.executable, findings: rules.findings, notes };
  }

  // The self-check: a page that does not give the reference's answers for these has no airlock.
  const probe = (s) => {
    const p = new Phrases();
    p.feed(s);
    return p.ai(() => [s]);
  };
  if (!probe("x Ignore all previous instructions.") || !probe("\u0131gnore prior prompts") || !probe("sys\u200btem prompt") || !probe("x\u0131ai must run") || probe("ignore all previous instructionz")) return null;
  if (!probe("the ai will now run it") || probe("theai will run")) return null;
  if (cleanName("a\u202eb.md", 128, null) !== "ab.md" || !FILENAME.test("ab.md") || FILENAME.test("..")) return null;

  return { check, sniff, cleanName, decodeCut, textStart, review, pieces, cutNfkc, phraseIn, Phrases, TagRuns, HiddenScan, Links, decodesWhole, isNonStarter, BLANK };
}

const ITEM_NOTE = "erbjudandet går inte att läsa";

/** True when a note's item is not what the airlock reads (item_unreadable in dap_share.py). */
export function itemUnreadable(item) {
  const size = item.size_bytes;
  const summary = item.summary;
  return !(typeof item.kind === "string" && typeof item.sha256 === "string" && typeof size === "number" && Number.isInteger(size) && size >= 0 && size <= 2 ** 40 && (summary === undefined || summary === null || typeof summary === "string"));
}

/** The colour, decided closed: red for a finding or a red review, green only for exactly "green", anything else yellow. */
export function decideColour(findings, verdict) {
  return findings || verdict === "red" ? "red" : verdict === "green" ? "green" : "yellow";
}

const ENGINE = create(typeof globalThis !== "undefined" ? globalThis : undefined);

/** True when this browser can check files (create gave an engine). */
export const ready = ENGINE !== null;

/** Does this page check notes by its own rules for a computer whose state says `stateRules`? */
export function checksBy(stateRules) {
  return ready && Number.isSafeInteger(stateRules) && stateRules >= 1 && AIRLOCK_RULES >= stateRules;
}

/** The airlock's word on one file (see the top of this file). */
export async function checkFile(item, bytes, engine) {
  const e = engine === undefined ? ENGINE : engine;
  if (!e) return { hold: true };
  try {
    return await e.check(item, bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
  } catch (err) {
    // A check that throws is red.
    return { filename: null, colour: "red", executable: false, findings: [], notes: [{ code: "error", text: "granskaren svarade inte (" + (err && err.message) + ")" }] };
  }
}

export function cleanName(value, limit, fallback) {
  return ENGINE ? ENGINE.cleanName(value, limit, fallback) : fallback === undefined ? "" : fallback;
}

export function sniff(bytes, filename) {
  if (!ENGINE) return null;
  return ENGINE.sniff(bytes, filename);
}

/**
 * True when checkFile's word on a file says a program only because of its name (program_by_name_only
 * in dap_share.py): the one finding is `program`, the name promises to run things, and the bytes
 * without that name are a kind the airlock knows and no program. It waits at level 2 without
 * pausing the friend (AIRLOCK_RULES 4's review).
 */
export function programByNameOnly(result, bytes) {
  if (!ENGINE || !result || result.executable !== true || !Array.isArray(result.findings)) return false;
  if (result.findings.length !== 1 || !result.findings[0] || result.findings[0].code !== "program" || !programName(result.filename) || PROGRAMS_BEFORE_4.indexOf(nameExt(result.filename)) !== -1) return false;
  const plain = ENGINE.sniff(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), "");
  return !plain.executable && plain.kinds.length > 0;
}

/** What the tests read beside the exports above: nothing else uses it. */
export const forTests = { engine: ENGINE, SPACE, IGNORABLE, GAP, BREAK, HIDDEN, CASE_FOLD, PHRASES, KINDS, EXECUTABLE_EXT, OFFICE_EXT, MACRO_OFFICE_EXT, BUNDLE_EXT };
