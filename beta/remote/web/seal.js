/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * Sealing for the cloud in a browser (docs/CLOUD.md Part I, §2 to §4): the four sealed things, the
 * card and the vault key, as clients/python/dap_seal.py (the reference) and src/share/seal.js have
 * them. The document is the specification and this file must match it; all three places read the
 * same test vectors (test/vectors/cloud-seal.json). The page's device (device-core.js, docs/CLOUD.md
 * §10) uses it; scripts/build-remote.py puts it in the folder published as /remote/ (step 3a-5).
 *
 * The surface. Functions have the reference's names in camelCase; what holds data keeps the names
 * the document writes (size_bytes, blob_bytes, issued_at, replaced_at). Bytes are Uint8Array; a key
 * is 32 bytes (where a key is compared with what a statement says, 64 lowercase hex is taken too);
 * a hash and a blob id are 64 lowercase hex; a clock is whole milliseconds since 1970, or the 24
 * characters. Where the reference gives a tuple this gives an array, where it gives a dict an object.
 *
 *   kdf(secret, salt, info)                          HKDF-SHA-256, 32 bytes out (§2)
 *   sealedLength(m)                                  how long a content of m bytes is when sealed
 *   contentLength(sealedLen)                         m, or Refused for a length no content gives
 *   checkLengths(n, sealedLen)                       m, when n <= m <= n + n/8 (rounded down) + 65536
 *   new StreamSealer(fileKey, salt, padding)         .update(bytes) and .finish() give the sealed
 *                                                    bytes; then .key .salt .size_bytes .sha256
 *                                                    .blob .blob_bytes .content_bytes
 *   await sealStream(source, sink, fileKey, salt, padding)      the same in one call
 *   new StreamUnsealer(key, sizeBytes, sha256, blobBytes, blob, sink)     .update(bytes), .finish()
 *   await unsealStream(source, key, sizeBytes, sha256, blobBytes, blob, sink)
 *                                                    the file, only when all of it held
 *   context(word, from, to)                          one of the four contexts of §3.2
 *   boxSeal(pk, context, plaintext, ePriv)           a box to an X25519 public key
 *   boxOpen(privateKeys, context, box, maxLen)       the plaintext; maxLen is the most the kind
 *                                                    that is expected may be (1 MiB when not given)
 *   vaultId(vk), sealingKeypair(vk)                  8 bytes; [private, public]
 *   vaultSeal(vk, what, plaintext, salt)             a vault-sealed document
 *   vaultOpen(vk, what, sealed)                      the plaintext
 *   await sealVaultDocument(vk, what, signer, serial, issuedAt, content, salt)
 *   await openVaultDocument(vk, what, sealed, allowedSigners, highestSerial, highestBytes)
 *                                                    signed inside its seal (§3.3); highestSerial is
 *                                                    the highest taken for this what under this vault key
 *   await signStatement(seed, label, body)           signer || sig || body
 *   await verifyStatement(signed, label, maxLen, signers)     [signer, body read strictly]; with
 *                                                    signers, the keys that may sign, a signer that
 *                                                    is none of them is refused before the body is read
 *   await ed25519VerifyStrict(publicKey, message, signature)    the one rule of §3.4
 *   readBody(bodyBytes), writeBody(value)            the strict reader of §3.4, and what a maker writes
 *   parseTime(text), formatTime(ms)                  exactly YYYY-MM-DDTHH:MM:SS.mmmZ
 *   isDapId(text), isHex32(text)
 *   nextSerial(last, now)
 *   await makeCard(seed, boxKey, sealingKey, serial, issuedAt, devices, deputy, successor)
 *   await acceptCard(signed, knownKey, now, highestSerial, highestBytes)       the card's body
 *   await makeVaultKeyStatement(seed, owner, to, issuedAt, keys, more)    more: { heads, serial } or null
 *   await takeVaultKey(box, boxPrivate, myKey, owner, card, allowed)           the keys, newest first, and the body
 *   recoveryKeypair(r), recoveryId(r)                what a recovery code's secret gives (§4.4):
 *                                                    [private, public] X25519; the rid, 32 hex
 *   recoveryCode(r, owner), readRecoveryCode(text)   the 40 characters; [r, owner]
 *   await makeRecovery(seed, boxSeed, r, issuedAt, ePriv)      the backup: { rid, box, statement }
 *   await openRecovery(r, owner, box)                { seed, box_seed, public_key, box_key, issued_at, body }
 *   await makeSuccession(seed, successor, cardSerial, issuedAt)    the succession statement (§11.8)
 *   await takeSuccession(signed, ownerKey)           its body, when the owner key signed it
 *   successionHolds(succession, card, now, askedAt, wait, asked)   true, or Refused: whether a
 *                                                    succession holds against the newest card held
 *
 * With keys the browser keeps (docs/CLOUD.md §10.4, §11.11): a page keeps the vault key as an HKDF
 * CryptoKey, its box key as an X25519 CryptoKey and its own key as an Ed25519 CryptoKey, all made
 * with extractable false, so that no script can read them out of the browser's storage. These take
 * such a key wherever they take a key's bytes, and give the same as with the bytes:
 *
 *   await kdfWith(secret, salt, info)                secret: bytes, or an HKDF CryptoKey
 *   await vaultIdWith(vk), await sealingKeypairWith(vk)        vk: bytes, or an HKDF CryptoKey
 *   await vaultSealWith(vk, what, plaintext, salt), await vaultOpenWith(vk, what, sealed)
 *   await boxOpenWith(privateKeys, context, box, maxLen)       each key: bytes, or
 *                                                    { privateKey: an X25519 CryptoKey, public_key }
 *   sealVaultDocument and openVaultDocument take an HKDF CryptoKey as vk; takeVaultKey takes a
 *   box key as boxOpenWith does; a signer may be { privateKey: an Ed25519 CryptoKey, public_key }.
 *
 * Whatever is refused throws Refused (a promise is rejected with it). Its message is one word from
 * WORDS, for tests; nothing here says more than that to anybody, and whoever left the thing is
 * told nothing at all.
 *
 * What waits for a promise, and why: SHA-512 is not in the bundle's exports, so the signature rule
 * asks the browser for it (crypto.subtle.digest), and everything that checks or makes a statement
 * waits for that. A file is sealed and unsealed a piece at a time (sealStream, unsealStream): a
 * file from a file input is read in slices, and with a sink nothing holds a file twice.
 *
 * A source is bytes, a Blob, or anything that gives bytes when it is gone through, at once or
 * waited for. A sink is a function, or anything with write(bytes), and it may answer later: what
 * a write gives back, when it is a promise, is waited for before the next write. sealStream and
 * unsealStream wait for every write; a StreamUnsealer fed by hand gives a promise from update and,
 * while a write is unanswered, from finish (see there). A write that throws, or answers that it
 * could not write, ends an unsealer: every call after it is refused with the word argument.
 *
 * `seed` is 32 bytes, or an identity as noise.js makes them: { seed } in hex, or { public_key,
 * sign(message) } around a key the browser keeps and the page cannot read out.
 *
 * An object that readBody gives has no prototype: a member is there only when the body wrote it
 * ("constructor", "__proto__" and "toString" are names like any other).
 *
 * A list of keys is an array. A maker writes the members of what it is given in the order given;
 * a plain JavaScript object keeps that order only for names that are not whole numbers ("7",
 * "10"), which it puts first, so a maker for whom that matters is given a Map.
 *
 * What a page can and cannot promise: random is crypto.getRandomValues; tags are compared by the
 * bundle's cipher; X25519 is the bundle's ladder, which does the same steps for every key, but
 * JavaScript's arithmetic on large numbers gives no promise about time, and nothing here can wipe
 * a key from memory.
 *
 * The primitives come from ../vendor/noble.js as it is bundled, and from WebCrypto; nothing else.
 */
import { x25519 as curve25519, ed25519, chacha20poly1305, sha256, hmac } from "../vendor/noble.js";

/* --------------------------------- names -------------------------------- */

export const STREAM_LABEL = "dap-share/v1/stream";
export const BOX_LABEL = "dap-share/v1/box";
export const VAULT_LABEL = "dap-share/v1/vault";
export const SEALING_KEY_LABEL = "dap-share/v1/sealing-key";
export const VAULT_ID_LABEL = "dap-share/v1/vault-id";
export const RECOVERY_KEY_LABEL = "dap-share/v1/recovery-key"; // from step 3 (§4.4)
export const RECOVERY_ID_LABEL = "dap-share/v1/recovery-id"; // from step 3 (§4.4)
export const STATEMENT_PREFIX = "dap-share/v1/";

export const PIECE = 65536; // the content is cut into pieces of this many bytes
export const CHUNK = PIECE + 16; // a full piece and its tag
export const MAX_CHUNKS = 2 ** 32;
export const MAX_WHOLE = 2 ** 53 - 1; // the largest whole number anything here writes or reads
export const BOX_MAX = 2 ** 20; // plaintext of a box
export const STATEMENT_MAX = 2 ** 20; // no statement is longer, signer and signature included
export const VAULT_MAX = STATEMENT_MAX; // plaintext of a vault-sealed document: it is always a statement
export const CARD_MAX = 4096;
export const VAULT_KEY_MAX = 16384; // a vault-key statement, signer and signature included
export const RECOVERY_MAX = 1024; // a recovery statement, signer and signature included (§4.4); its box is 64 bytes more
export const RECOVERY_SECRET = 16; // the bytes of a recovery code's secret R (§4.4)
export const RECOVERY_PREFIX = "DAPREC1-"; // what a recovery code's QR code says before the code (§4.4)
export const SUCCESSION_MAX = 1024; // a succession statement, signer and signature included (§11.8)
export const SUCCESSOR_WAIT = 30 * 24 * 3600 * 1000; // how long the newest card must have run out before a succession holds (§11.8, §11.9)
export const SUCCESSOR_ASKED = 24 * 3600 * 1000; // how recent the knock that found no newer card must be (§11.8, §11.9)
export const DEPTH_MAX = 32; // how deep lists and objects lie inside one another in a body; the body's own object is 1

// The labels of §3.4. A statement with any other is not signed, for this reader.
export const LABELS = Object.freeze(["card", "succession", "end", "grant", "delivery", "vault", "vault-key", "decision", "request", "recovery"]);
// The words of §3.2: what a box holds. The word is the label of the statement inside.
export const CONTEXT_WORDS = Object.freeze(["grant", "delivery", "request", "vault-key", "recovery"]);

export const READER_DEVICES = 8; // what a reader takes of a card
export const READER_DAYS = 366;
export const SIGNER_DEVICES = 3; // what an owner's agent signs
export const SIGNER_DAYS = 90;
export const SIGNER_KEYS = 32; // vault keys in one vault-key statement; a reader's ceiling is VAULT_KEY_MAX
export const AHEAD_MS = 48 * 3600 * 1000; // how far ahead of the reader's clock a card may be dated
export const DAY_MS = 24 * 3600 * 1000;

// Every word a Refused may carry. A test tells by it that a thing was refused for its own reason.
export const WORDS = Object.freeze({
  argument: "what the caller gave is not what the function takes",
  length: "a length is wrong: one no content gives, n and m that do not fit, too short, too long, fewer or more bytes than was said",
  magic: "the first 8 bytes",
  key: "no key here has that key id, or the vault id is another key's",
  zero: "X25519 gave 32 zero bytes",
  open: "the cipher's tag: a chunk, a box or a document does not open",
  padding: "a byte after the file is not zero",
  hash: "the SHA-256 of the file is another",
  blob: "the SHA-256 of the sealed bytes is not the blob id",
  context: "not one of the five contexts",
  what: "not a word a vault document can be called",
  label: "a label this reader does not know",
  signature: "the one rule of §3.4 for a signature",
  body: "the strict reading of §3.4",
  shape: "a member is missing or not of its kind; a v this reader does not know",
  signer: "the signer may not say this: it is not a key that may sign this kind for this owner",
  names: "it names another owner, device, identity or document",
  time: "not a time, or a time the rule does not allow",
  serial: "lower than the highest taken, or the same with other bytes",
  sealing: "the sealing key of the first vault key is not the card's",
  early: "a succession whose card has not run out SUCCESSOR_WAIT ago",
  asked: "a succession with no knock for a newer card within SUCCESSOR_ASKED",
});

/** A sealed thing, a statement or an argument that is not taken. The message is one of WORDS. */
export class Refused extends Error {
  constructor(word) {
    super(word);
    this.name = "Refused";
  }
}

function refuse(word) {
  throw new Refused(word);
}

/* --------------------------------- bytes -------------------------------- */

const enc = new TextEncoder();
// Strict: a wrong byte, and half a surrogate pair written out, is an error. A byte order mark is
// kept as the character it is, and refused by whoever reads the body.
const strictUtf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

const isBytes = (value) => value instanceof Uint8Array;

function bytes(value, size) {
  if (!isBytes(value) || (size !== undefined && value.length !== size)) refuse("argument");
  return value;
}

function join(parts) {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
const concat = (...parts) => join(parts);

function same(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// All of it is looked at, whatever it holds: this is asked of a shared secret.
function isZero(b) {
  let any = 0;
  for (let i = 0; i < b.length; i++) any |= b[i];
  return any === 0;
}

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
function toHex(b) {
  let s = "";
  for (let i = 0; i < b.length; i++) s += HEX[b[i]];
  return s;
}
// Only for what isHex32 has taken.
function fromHex(s) {
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
  return out;
}

function ascii(text) {
  if (typeof text !== "string" || /[^\x00-\x7f]/.test(text)) refuse("argument");
  return enc.encode(text);
}

const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const given = (value) => value !== null && value !== undefined;

/** A whole number as §2 has them (true and false are not numbers here). */
const whole = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/** An object as a body has them, or as a caller writes one: not an array, not bytes, not null. */
function isRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === null || proto === Object.prototype;
}
const has = (object, name) => Object.prototype.hasOwnProperty.call(object, name);

const HEX32 = /^[0-9a-f]{64}$/;
const DAP_ID = /^dap:crypto:[0-9a-f]{16}$/;
const WHAT = /^[a-z]+(?:-[a-z]+)*$/;

/** 64 lowercase hex digits: how a key, a hash, a blob id is written. */
export const isHex32 = (text) => typeof text === "string" && HEX32.test(text);
export const isDapId = (text) => typeof text === "string" && DAP_ID.test(text);

/** A key as the caller holds it (32 bytes, or its hex) written as a statement writes it. */
function keyHex(key) {
  if (isBytes(key) && key.length === 32) return toHex(key);
  if (isHex32(key)) return key;
  return refuse("argument");
}

function keysHex(keys) {
  if (!Array.isArray(keys)) refuse("argument");
  return keys.map(keyHex);
}

/** `dap:crypto:` and the first 16 hex digits of the SHA-256 of the key's 32 bytes (SPEC §6.1). */
const fingerprint = (publicKeyHex) => "dap:crypto:" + toHex(sha256(fromHex(publicKeyHex))).slice(0, 16);

/* ---------------------------------- kdf --------------------------------- */

const ONE = Uint8Array.of(1);
const ZERO32 = new Uint8Array(32);
const NONCE0 = new Uint8Array(12);

/**
 * HKDF-SHA-256 (RFC 5869) with an output of 32 bytes. Not the hkdf of noise.js: that one is the
 * Noise framework's and has no info.
 */
export function kdf(secret, salt, info) {
  if (typeof info === "string") info = ascii(info);
  bytes(secret);
  bytes(salt);
  bytes(info);
  const prk = hmac(sha256, salt, secret);
  return hmac(sha256, prk, concat(info, ONE));
}

const isCryptoKey = (value) => typeof CryptoKey !== "undefined" && value instanceof CryptoKey;
const usableFor = (key, name, use) => isCryptoKey(key) && key.algorithm && key.algorithm.name === name && Array.isArray(key.usages) && key.usages.indexOf(use) !== -1;

/**
 * kdf with a secret that may be a CryptoKey the browser keeps (an HKDF key whose usages hold
 * deriveBits): WebCrypto's HKDF-SHA-256 with an output of 32 bytes is RFC 5869's, so it gives what
 * kdf gives for the same bytes. With bytes it is kdf.
 */
export async function kdfWith(secret, salt, info) {
  if (!isCryptoKey(secret)) return kdf(secret, salt, info);
  if (typeof info === "string") info = ascii(info);
  bytes(salt);
  bytes(info);
  if (!usableFor(secret, "HKDF", "deriveBits")) refuse("argument");
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, secret, 256));
}

/**
 * 12 bytes: four zero bytes, then the counter as 64 bits, little-endian. A stream is at most 2^32
 * chunks, so a counter here is below 2^32 and its upper four bytes are zero.
 */
function nonce(counter) {
  const b = new Uint8Array(12);
  new DataView(b.buffer).setUint32(4, counter, true);
  return b;
}

const encipher = (key, n, ad, plaintext) => chacha20poly1305(key, n, ad).encrypt(plaintext);
// Whoever calls has seen that there are 16 bytes or more: whatever goes wrong here is the tag.
function decipher(key, n, ad, ciphertext) {
  try {
    return chacha20poly1305(key, n, ad).decrypt(ciphertext);
  } catch (e) {
    return refuse("open");
  }
}

/* -------------------------------- X25519 -------------------------------- */

/**
 * X25519 (RFC 7748). The bundle raises an error where the answer is 32 zero bytes; here those
 * bytes are the answer, as in the other two places, and whoever asked refuses them.
 */
export function x25519(privateKey, publicKey) {
  bytes(privateKey, 32);
  bytes(publicKey, 32);
  try {
    return curve25519.getSharedSecret(privateKey, publicKey);
  } catch (e) {
    return new Uint8Array(32);
  }
}

export const x25519Public = (privateKey) => curve25519.getPublicKey(bytes(privateKey, 32));

// A key that gives 32 zero bytes gives them with every private key: the points that do are the few
// of small order, and a private key is always a multiple of 8 that neither large order divides. So
// "with a private key of the reader's own" (§4.1) is asked of this one, which is nobody's.
const PROBE = sha256(enc.encode("dap-share/v1/probe"));
const usable = (publicKey) => !isZero(x25519(PROBE, publicKey));

/* -------------------------------- Ed25519 ------------------------------- */
// The bundle's own verify is not the rule of §3.4: it multiplies the equation by 8, and it takes a
// signer of small order, the identity point among them, for which anybody can sign. Every check of
// the rule is written out here, on the bundle's points; only the arithmetic is the bundle's.

const Point = ed25519.Point;
const P = 2n ** 255n - 19n;
const L = 2n ** 252n + 27742317777372353535851937790883648493n;
const LOW255 = 2n ** 255n - 1n;

// The eight points that 8 takes to the identity, as they are canonically written.
const SMALL_ORDER = new Set([
  "0100000000000000000000000000000000000000000000000000000000000000",
  "ecffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f",
  "0000000000000000000000000000000000000000000000000000000000000000",
  "0000000000000000000000000000000000000000000000000000000000000080",
  "c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a",
  "c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac03fa",
  "26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05",
  "26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc85",
]);

function littleEndian(b) {
  let s = "";
  for (let i = b.length - 1; i >= 0; i--) s += HEX[b[i]];
  return BigInt("0x" + s);
}

/**
 * The point these 32 bytes are the one right way of writing, or null: y below 2^255 - 19, a point
 * of the curve, and x = 0 not written with the sign bit. The last is seen by writing the point
 * again: what does not come back as the bytes it came as was not canonically written.
 */
function canonicalPoint(encoded) {
  if ((littleEndian(encoded) & LOW255) >= P) return null;
  let point;
  try {
    point = Point.fromBytes(encoded, false);
  } catch (e) {
    return null;
  }
  return same(point.toBytes(), encoded) ? point : null;
}

/** The point of a key that may sign: canonical, and not of small order. Or null. */
function signerPoint(publicKey) {
  if (!isBytes(publicKey) || publicKey.length !== 32) return null;
  const point = canonicalPoint(publicKey);
  if (point === null || SMALL_ORDER.has(toHex(publicKey)) || point.multiplyUnsafe(8n).is0()) return null;
  return point;
}

/**
 * True only when every part of the rule of §3.4 holds. k is taken modulo the group order, as every
 * library takes it; for a signer that is not in the prime-order group that is not the same as not
 * reducing it, and the test vectors hold one signature for each side. Nothing here is secret, so
 * the arithmetic need not take the same time for every input.
 */
export async function ed25519VerifyStrict(publicKey, message, signature) {
  if (!isBytes(publicKey) || !isBytes(message) || !isBytes(signature) || signature.length !== 64) return false;
  const A = signerPoint(publicKey);
  if (A === null) return false;
  const r = signature.subarray(0, 32);
  const R = canonicalPoint(r);
  if (R === null) return false;
  const S = littleEndian(signature.subarray(32));
  if (S >= L) return false;
  const k = littleEndian(new Uint8Array(await crypto.subtle.digest("SHA-512", concat(r, publicKey, message)))) % L;
  // As it stands, not multiplied by 8.
  return Point.BASE.multiplyUnsafe(S).equals(R.add(A.multiplyUnsafe(k)));
}

/* ----------------------- times, numbers, bodies ------------------------ */

const TIME = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})\.([0-9]{3})Z$/;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Days from 1970-01-01 to a day of the Gregorian calendar. */
function daysFromCivil(year, month, day) {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function civilFromDays(days) {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp + (mp < 10 ? 3 : -9);
  return [yoe + era * 400 + (month <= 2 ? 1 : 0), month, day];
}

/**
 * Whole milliseconds since 1970 for a time written exactly YYYY-MM-DDTHH:MM:SS.mmmZ, a real moment
 * of the years 0001 to 9999. Any other spelling is refused, never read leniently.
 */
export function parseTime(text) {
  const found = typeof text === "string" && text.length === 24 ? TIME.exec(text) : null;
  if (found === null) refuse("time");
  const [year, month, day, hour, minute, second, ms] = found.slice(1).map(Number);
  if (year < 1 || month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) refuse("time");
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  if (day < 1 || day > MONTH_DAYS[month - 1] + (month === 2 && leap ? 1 : 0)) refuse("time");
  return (((daysFromCivil(year, month, day) * 24 + hour) * 60 + minute) * 60 + second) * 1000 + ms;
}

export const TIME_MIN = parseTime("0001-01-01T00:00:00.000Z");
export const TIME_MAX = parseTime("9999-12-31T23:59:59.999Z");

const digits = (n, width) => String(n).padStart(width, "0");

/** The one spelling of a time, from whole milliseconds since 1970. */
export function formatTime(ms) {
  if (typeof ms !== "number" || !Number.isInteger(ms) || ms < TIME_MIN || ms > TIME_MAX) refuse("time");
  const rest = ((ms % DAY_MS) + DAY_MS) % DAY_MS;
  const [year, month, day] = civilFromDays((ms - rest) / DAY_MS);
  const hour = Math.floor(rest / 3600000);
  const minute = Math.floor(rest / 60000) % 60;
  const second = Math.floor(rest / 1000) % 60;
  return digits(year, 4) + "-" + digits(month, 2) + "-" + digits(day, 2) + "T" + digits(hour, 2) + ":" + digits(minute, 2) + ":" + digits(second, 2) + "." + digits(rest % 1000, 3) + "Z";
}

/** A moment as a caller gives it: whole milliseconds since 1970, or the 24 characters. */
function clock(value) {
  if (typeof value === "string") return parseTime(value);
  if (typeof value !== "number" || !Number.isInteger(value) || value < TIME_MIN || value > TIME_MAX) refuse("argument");
  return value;
}

const PLAIN = /[^"\\\u0000-\u001f]*/y; // what may stand in a string as it is
const LARGEST = "9007199254740991";

/**
 * The body of a statement, read strictly (§3.4), as an object without a prototype. JSON.parse
 * takes a name given twice, half a surrogate pair and 7.0, and reads a number past 2^53 as another
 * number; this reader does not. No list or object lies more than DEPTH_MAX inside one another, the
 * body's own object counted as the first: a body that goes deeper is refused at the byte where the
 * next would open, so what is read can be written, compared and copied by the standard tools
 * afterwards. It does not call itself.
 */
export function readBody(body) {
  bytes(body);
  const no = () => refuse("body");
  if (body.length >= 3 && body[0] === 0xef && body[1] === 0xbb && body[2] === 0xbf) no();
  let s;
  try {
    s = strictUtf8.decode(body);
  } catch (e) {
    no();
  }
  const size = s.length;
  let i = 0;

  const skip = () => {
    while (i < size) {
      const c = s.charCodeAt(i);
      if (c !== 0x20 && c !== 0x09 && c !== 0x0a && c !== 0x0d) break;
      i++;
    }
  };
  // Four hex digits at i.
  const hex4 = () => {
    if (i + 4 > size) no();
    let u = 0;
    for (let j = 0; j < 4; j++) {
      const c = s.charCodeAt(i + j);
      let d = -1;
      if (c >= 0x30 && c <= 0x39) d = c - 0x30;
      else if (c >= 0x61 && c <= 0x66) d = c - 0x57;
      else if (c >= 0x41 && c <= 0x46) d = c - 0x37;
      if (d < 0) no();
      u = u * 16 + d;
    }
    i += 4;
    return u;
  };
  // The string that opens at i. Half a surrogate pair is refused.
  const string = () => {
    if (i >= size || s.charCodeAt(i) !== 0x22) no();
    i++;
    let out = "";
    for (;;) {
      PLAIN.lastIndex = i;
      PLAIN.test(s); // always matches, if only nothing: lastIndex is where the plain run ends
      const end = PLAIN.lastIndex;
      out += s.slice(i, end);
      i = end;
      if (i >= size) no();
      if (s.charCodeAt(i) === 0x22) {
        i++;
        return out;
      }
      if (s.charCodeAt(i) !== 0x5c || i + 1 >= size) no(); // a control character as it is, or a backslash at the end
      const e = s[i + 1];
      i += 2;
      if (e === '"' || e === "\\" || e === "/") out += e;
      else if (e === "b") out += "\b";
      else if (e === "f") out += "\f";
      else if (e === "n") out += "\n";
      else if (e === "r") out += "\r";
      else if (e === "t") out += "\t";
      else if (e === "u") {
        const u = hex4();
        if (u >= 0xd800 && u <= 0xdbff) {
          if (s.charCodeAt(i) !== 0x5c || s.charCodeAt(i + 1) !== 0x75) no();
          i += 2;
          const low = hex4();
          if (low < 0xdc00 || low > 0xdfff) no();
          out += String.fromCharCode(u, low);
        } else if (u >= 0xdc00 && u <= 0xdfff) no();
        else out += String.fromCharCode(u);
      } else no();
    }
  };
  // A whole number as §2 writes them: digits only, no leading zero but for 0, at most 2^53 - 1. A
  // sign, a point or an exponent is no part of it, so what follows them is refused where the
  // number ends.
  const number = () => {
    const start = i;
    while (i < size) {
      const c = s.charCodeAt(i);
      if (c < 0x30 || c > 0x39) break;
      i++;
    }
    const written = s.slice(start, i);
    if (written.length > 16 || (written.length > 1 && written[0] === "0")) no();
    if (written.length === 16 && written > LARGEST) no();
    return Number(written);
  };

  const stack = []; // the arrays and objects that are open: { list } or { object, name: the name waited for }
  skip();
  for (;;) {
    // One value begins at i.
    let value;
    const c = i < size ? s.charCodeAt(i) : -1;
    if ((c === 0x7b || c === 0x5b) && stack.length >= DEPTH_MAX) no(); // one more would lie deeper than a body goes
    if (c === 0x7b) {
      i++;
      skip();
      if (i < size && s.charCodeAt(i) === 0x7d) {
        value = Object.create(null);
        i++;
      } else {
        const name = string();
        skip();
        if (i >= size || s.charCodeAt(i) !== 0x3a) no();
        i++;
        skip();
        stack.push({ list: null, object: Object.create(null), name });
        continue;
      }
    } else if (c === 0x5b) {
      i++;
      skip();
      if (i < size && s.charCodeAt(i) === 0x5d) {
        value = [];
        i++;
      } else {
        stack.push({ list: [], object: null, name: null });
        continue;
      }
    } else if (c === 0x22) value = string();
    else if (c >= 0x30 && c <= 0x39) value = number();
    else if (s.startsWith("true", i)) {
      value = true;
      i += 4;
    } else if (s.startsWith("false", i)) {
      value = false;
      i += 5;
    } else if (s.startsWith("null", i)) {
      value = null;
      i += 4;
    } else no();
    // A value is whole: it goes where it belongs, and what follows it is read.
    for (;;) {
      skip();
      if (stack.length === 0) {
        if (i !== size || value === null || typeof value !== "object" || Array.isArray(value)) no(); // something after the one value, or the one value is no object
        return value;
      }
      const top = stack[stack.length - 1];
      const next = i < size ? s.charCodeAt(i) : -1;
      if (top.list !== null) {
        top.list.push(value);
        if (next === 0x2c) {
          i++;
          skip();
          break;
        }
        if (next !== 0x5d) no();
        value = top.list;
      } else {
        top.object[top.name] = value;
        if (next === 0x2c) {
          i++;
          skip();
          const name = string();
          if (name in top.object) no(); // the same name twice in one object
          skip();
          if (i >= size || s.charCodeAt(i) !== 0x3a) no();
          i++;
          skip();
          top.name = name;
          break;
        }
        if (next !== 0x7d) no();
        value = top.object;
      }
      stack.pop();
      i++;
    }
  }
}

/**
 * What a maker here writes for a body: JSON with nothing between its parts, members in the order
 * given, text as it is in UTF-8 (only the quote, the backslash and what is below a space are
 * escaped). It is read back strictly before it is given out, so nothing is written that a reader
 * would refuse: not half a surrogate pair, not a value nested deeper than a body goes. Nobody has
 * to write a body this way: it is signed as the bytes it is.
 *
 * An object is a plain object or a Map. A plain object in JavaScript keeps its members in the
 * order they were given, but for names that are whole numbers ("7", "10"), which it puts first; a
 * maker for whom that matters gives a Map, whose names must be text.
 */
export function writeBody(value) {
  const no = () => refuse("body");
  const out = [];
  const open = new Set(); // what is being written: a thing that holds itself is not a body
  const stack = [];
  let item = value;
  for (;;) {
    // One value is written.
    if (item === null) out.push("null");
    else if (item === true) out.push("true");
    else if (item === false) out.push("false");
    else if (typeof item === "string") out.push(JSON.stringify(item));
    else if (typeof item === "number") out.push(whole(item) ? String(item) : no());
    else if (Array.isArray(item) || isRecord(item) || item instanceof Map) {
      if (open.has(item)) no();
      const map = item instanceof Map;
      const names = Array.isArray(item) ? null : map ? Array.from(item.keys()) : Object.keys(item);
      if (names !== null && names.some((name) => typeof name !== "string")) no();
      const values = names === null ? item : names.map((name) => (map ? item.get(name) : item[name]));
      if (values.length === 0) out.push(names === null ? "[]" : "{}");
      else {
        open.add(item);
        stack.push({ holds: item, names, values, at: 0 });
        out.push(names === null ? "[" : "{" + JSON.stringify(names[0]) + ":");
        item = values[0];
        continue;
      }
    } else no();
    // A value is whole: what follows it is written.
    for (;;) {
      if (stack.length === 0) {
        const data = enc.encode(out.join(""));
        readBody(data);
        return data;
      }
      const top = stack[stack.length - 1];
      top.at++;
      if (top.at < top.values.length) {
        out.push(top.names === null ? "," : "," + JSON.stringify(top.names[top.at]) + ":");
        item = top.values[top.at];
        break;
      }
      out.push(top.names === null ? "]" : "}");
      open.delete(top.holds);
      stack.pop();
    }
  }
}

/* --------------------------- sealed stream (§3.1) ------------------------ */

const STREAM_MAGIC = enc.encode("DAPSEAL1");
const STREAM_MORE = concat(STREAM_MAGIC, Uint8Array.of(0)); // what a chunk is bound to: not the last
const STREAM_LAST = concat(STREAM_MAGIC, Uint8Array.of(1)); // the last

/** How long a content of m bytes is when sealed: 40 + m + 16 for every chunk. */
export function sealedLength(m) {
  if (!whole(m)) refuse("argument");
  const chunks = Math.max(1, Math.ceil(m / PIECE));
  if (chunks > MAX_CHUNKS) refuse("length");
  return 40 + m + 16 * chunks;
}

/**
 * The length of the content of a sealed stream this long, or Refused for a length no content
 * gives. Asked before anything is opened.
 */
export function contentLength(sealedLen) {
  if (!whole(sealedLen)) refuse("argument");
  const body = sealedLen - 40;
  if (body < 16) refuse("length");
  const rest = body % CHUNK;
  if (body !== 16 && !(rest === 0 || rest >= 17)) refuse("length");
  const chunks = (body - rest) / CHUNK + (rest === 0 ? 0 : 1);
  if (chunks > MAX_CHUNKS) refuse("length");
  return body - 16 * chunks;
}

/**
 * What whoever unseals checks before a byte is fetched: the sealed length is one a content gives,
 * and a file of n bytes fits it, n <= m <= n + n/8 (rounded down) + 65536. Gives m.
 */
export function checkLengths(n, sealedLen) {
  if (!whole(n)) refuse("argument");
  const m = contentLength(sealedLen);
  if (!(n <= m && m <= n + Math.floor(n / 8) + PIECE)) refuse("length");
  return m;
}

/**
 * One sealing of one file, in one pass: its length, its SHA-256 and the sealed bytes come from the
 * same bytes. `update` and `finish` give the sealed bytes as they are ready; a piece goes out only
 * when more content has come after it, so the last one is known to be the last.
 *
 * `fileKey` and `salt` are made here unless given: given for the test vectors, and to take up a
 * sealing that was cut, with the same bytes. `padding` is how many zero bytes go after the file:
 * a number, or a function that gets the file's length and gives the number.
 *
 * Whoever hands in a file a piece at a time gets a piece's worth back each time: nothing here
 * holds more than one piece.
 */
export class StreamSealer {
  #k;
  #padding;
  #held = new Uint8Array(PIECE); // content that has come and not gone out: at most one piece
  #fill = 0;
  #out;
  #count = 0;
  #file = sha256.create();
  #sealed = sha256.create();
  #done = false;

  constructor(fileKey = null, salt = null, padding = 0) {
    this.key = given(fileKey) ? bytes(fileKey, 32).slice() : random(32);
    this.salt = given(salt) ? bytes(salt, 32).slice() : random(32);
    if (!(whole(padding) || typeof padding === "function")) refuse("argument");
    this.#padding = padding;
    this.#k = kdf(this.key, this.salt, STREAM_LABEL);
    this.#out = [concat(STREAM_MAGIC, this.salt)];
    this.size_bytes = 0; // the file
    this.content_bytes = 0; // the file and its padding
    this.blob_bytes = 0; // the sealed stream
    this.sha256 = null; // of the file, hex; from finish()
    this.blob = null; // the blob id: SHA-256 of the sealed bytes, hex; from finish()
  }

  #chunk(piece, last) {
    if (this.#count >= MAX_CHUNKS) refuse("length");
    this.#out.push(encipher(this.#k, nonce(this.#count), last ? STREAM_LAST : STREAM_MORE, piece));
    this.#count++;
  }

  #content(data) {
    this.content_bytes += data.length;
    let pos = 0;
    while (this.#fill + data.length - pos > PIECE) {
      if (this.#fill === 0) {
        this.#chunk(data.subarray(pos, pos + PIECE), false);
        pos += PIECE;
      } else {
        const take = PIECE - this.#fill;
        this.#held.set(data.subarray(pos, pos + take), this.#fill);
        pos += take;
        this.#chunk(this.#held, false);
        this.#fill = 0;
      }
    }
    this.#held.set(data.subarray(pos), this.#fill);
    this.#fill += data.length - pos;
  }

  #take() {
    const out = join(this.#out);
    this.#out = [];
    this.#sealed.update(out);
    this.blob_bytes += out.length;
    return out;
  }

  update(data) {
    if (this.#done) refuse("argument");
    bytes(data);
    this.#file.update(data);
    this.size_bytes += data.length;
    this.#content(data);
    return this.#take();
  }

  finish() {
    if (this.#done) refuse("argument");
    let padding = typeof this.#padding === "function" ? this.#padding(this.size_bytes) : this.#padding;
    if (!whole(padding) || padding > Math.floor(this.size_bytes / 8) + PIECE) refuse("argument");
    const zeros = new Uint8Array(Math.min(padding, PIECE));
    while (padding > 0) {
      const step = Math.min(padding, PIECE);
      this.#content(zeros.subarray(0, step));
      padding -= step;
    }
    this.#chunk(this.#held.subarray(0, this.#fill), true);
    this.#fill = 0;
    this.#done = true;
    const out = this.#take();
    this.sha256 = toHex(this.#file.digest());
    this.blob = toHex(this.#sealed.digest());
    return out;
  }
}

const isBlob = (value) => typeof Blob !== "undefined" && value instanceof Blob;

/**
 * A source a piece at a time: bytes; a Blob (a file from a file input), read in slices; or
 * anything that gives bytes when it is gone through, at once or waited for.
 */
async function* pieces(source, size) {
  if (isBytes(source)) {
    for (let pos = 0; pos < source.length; pos += size) yield source.subarray(pos, pos + size);
  } else if (isBlob(source)) {
    for (let pos = 0; pos < source.size; pos += size) yield new Uint8Array(await source.slice(pos, pos + size).arrayBuffer());
  } else if (source !== null && typeof source === "object" && (typeof source[Symbol.asyncIterator] === "function" || typeof source[Symbol.iterator] === "function")) {
    for await (const part of source) {
      bytes(part);
      for (let pos = 0; pos < part.length; pos += size) yield part.subarray(pos, pos + size);
    }
  } else refuse("argument");
}

/** Where bytes are put: a function, or anything with write(bytes). What it gives back is waited for. */
function writer(sink) {
  if (!given(sink)) return null;
  if (typeof sink === "function") return sink;
  if (typeof sink === "object" && typeof sink.write === "function") return (data) => sink.write(data);
  return refuse("argument");
}

/**
 * Seals `source` (bytes, a Blob, or pieces of bytes that come one by one) in one pass. The sealed
 * bytes go to `sink` (a function, or anything with write) a piece at a time, each waited for; or
 * come back as "sealed" when there is no sink, which is for what is small. Gives what a manifest,
 * a grant or a note says of the file: key, salt, size_bytes, sha256, blob, blob_bytes.
 */
export async function sealStream(source, sink = null, fileKey = null, salt = null, padding = 0) {
  const sealer = new StreamSealer(fileKey, salt, padding);
  const put = writer(sink);
  const kept = [];
  const give = async (out) => {
    if (put === null) kept.push(out);
    else if (out.length > 0) await put(out);
  };
  for await (const piece of pieces(source, PIECE)) await give(sealer.update(piece));
  await give(sealer.finish());
  return {
    key: sealer.key,
    salt: sealer.salt,
    size_bytes: sealer.size_bytes,
    sha256: sealer.sha256,
    blob: sealer.blob,
    blob_bytes: sealer.blob_bytes,
    sealed: put === null ? join(kept) : null,
  };
}

/**
 * Opens one sealed stream as its bytes come. What it is told beforehand comes from a place whose
 * maker the caller has checked (a grant, a note, the manifest): the file key, the file's length
 * and SHA-256, the sealed length, and the blob id when the stream was fetched by it.
 *
 * The lengths are checked here, before a byte is opened. `finish` gives the file only when the
 * last chunk has opened, every byte after the file was zero and the SHA-256 is the file's. With a
 * `sink` (a function, or anything with write) the file's bytes are handed to it as chunks open:
 * that is a temporary place, and what lies there is nothing until `finish` has returned. When the
 * sink gives back a promise, `update` gives one for all that was handed over so far, and `finish`
 * gives one too while any write is still unanswered: it says yes only once the sink has answered
 * every write, and no when one could not be written, also to a caller who never waited for update
 * (a later answer is never left as a failure nobody handles). Without a sink
 * the opened pieces are kept here and joined in `finish`: that is for what is small, and nothing
 * is set aside for bytes that have not come. The blob id, when one is given, is compared in
 * `finish`, when the last byte has come (unsealStream compares it before anything is opened when
 * it has the sealed bytes in hand).
 *
 * Once it has refused, it refuses whatever comes after with the same word: an unsealer that has
 * said no never gives the file. Whatever else goes wrong in a call (a sink that cannot write) ends
 * it in the same way, with the word argument.
 */
export class StreamUnsealer {
  #key;
  #n;
  #total;
  #chunks;
  #lastSize;
  #sha256;
  #blob;
  #put;
  #writes = null; // the sink's writes, one after another, once one has answered later; it never fails itself
  #pending = 0; // writes the sink has been handed and has not answered
  #failure = null; // what the sink answered when it could not write
  #ending = false; // finish was asked for and waits for the sink
  #parts = []; // the opened pieces of the file, when there is no sink
  #k = null;
  #held = new Uint8Array(CHUNK); // sealed bytes that have come and are not yet a whole chunk
  #fill = 0;
  #got = 0; // sealed bytes that have come
  #count = 0; // chunks opened
  #pos = 0; // content bytes opened
  #file = sha256.create();
  #sealed = null; // the SHA-256 of the sealed bytes as they come, when there is a blob id to compare it with
  #done = false;
  #refused = null;

  constructor(key, sizeBytes, sha256Hex, blobBytes, blob = null, sink = null) {
    this.#key = bytes(key, 32).slice();
    if (!isHex32(sha256Hex) || !(!given(blob) || isHex32(blob))) refuse("argument");
    const m = checkLengths(sizeBytes, blobBytes);
    this.#n = sizeBytes;
    this.#total = blobBytes;
    this.#chunks = Math.max(1, Math.ceil(m / PIECE));
    this.#lastSize = blobBytes - 40 - CHUNK * (this.#chunks - 1);
    this.#sha256 = sha256Hex;
    this.#blob = given(blob) ? blob : null;
    if (this.#blob !== null) this.#sealed = sha256.create();
    this.#put = writer(sink);
  }

  #guarded(step) {
    if (this.#refused !== null) refuse(this.#refused);
    try {
      return step();
    } catch (e) {
      this.#refused = e instanceof Refused ? e.message : "argument";
      throw e;
    }
  }

  update(data) {
    return this.#guarded(() => this.#update(data));
  }

  #update(data) {
    if (this.#done || this.#ending) refuse("argument");
    bytes(data);
    this.#got += data.length;
    if (this.#got > this.#total) refuse("length");
    if (this.#sealed !== null) this.#sealed.update(data);
    let pos = 0;
    for (;;) {
      // What is waited for: the first 40 bytes, then one chunk after another.
      const last = this.#count === this.#chunks - 1;
      const need = this.#k === null ? 40 : this.#count < this.#chunks ? (last ? this.#lastSize : CHUNK) : 0;
      if (need === 0) break;
      let unit;
      if (this.#fill === 0 && data.length - pos >= need) {
        unit = data.subarray(pos, pos + need);
        pos += need;
      } else {
        const take = Math.min(need - this.#fill, data.length - pos);
        this.#held.set(data.subarray(pos, pos + take), this.#fill);
        this.#fill += take;
        pos += take;
        if (this.#fill < need) break;
        unit = this.#held.subarray(0, need);
        this.#fill = 0;
      }
      if (this.#k === null) {
        if (!same(unit.subarray(0, 8), STREAM_MAGIC)) refuse("magic");
        this.#k = kdf(this.#key, unit.subarray(8, 40), STREAM_LABEL);
      } else {
        const piece = decipher(this.#k, nonce(this.#count), last ? STREAM_LAST : STREAM_MORE, unit);
        this.#count++;
        this.#content(piece);
      }
    }
    if (this.#writes === null) return undefined;
    // A promise for all the sink has been handed so far: it fails with what the sink answered.
    // It is looked after here too, so that a caller who does not wait for it is not left with a
    // failure nobody handles; whoever waits for it is still told.
    const handed = this.#writes.then(() => {
      if (this.#failure !== null) throw this.#failure;
    });
    handed.catch(() => {});
    return handed;
  }

  // The first n bytes are the file; every byte after them is zero.
  #content(piece) {
    const room = Math.max(0, this.#n - this.#pos);
    this.#pos += piece.length;
    for (let i = room; i < piece.length; i++) if (piece[i] !== 0) refuse("padding");
    if (room === 0 || piece.length === 0) return;
    const head = piece.subarray(0, room);
    this.#file.update(head);
    if (this.#put === null) this.#parts.push(head);
    else if (this.#writes !== null) this.#later(this.#writes.then(() => (this.#failure === null ? this.#put(head) : undefined)));
    else {
      const said = this.#put(head);
      if (said !== null && (typeof said === "object" || typeof said === "function") && typeof said.then === "function") this.#later(Promise.resolve(said));
    }
  }

  // A write the sink answers later. The next is handed over only when it has answered, and none
  // after one that could not write; that one ends the unsealer, as a sink that throws does.
  #later(write) {
    this.#pending++;
    this.#writes = write.then(
      () => {
        this.#pending--;
      },
      (e) => {
        this.#pending--;
        if (this.#failure === null) this.#failure = e;
        if (this.#refused === null) this.#refused = e instanceof Refused ? e.message : "argument";
      },
    );
  }

  /**
   * The file (null with a sink), or Refused. Nothing of the stream counts before this. While the
   * sink has not answered every write it was handed, this gives a promise that waits for them all
   * and then answers: never yes before the sink has said it has the file, and no once it has said
   * it could not write, whether or not the caller waited for update.
   */
  finish() {
    return this.#guarded(() => {
      if (this.#done || this.#ending) refuse("argument");
      if (this.#got !== this.#total || this.#count !== this.#chunks) refuse("length");
      if (this.#sealed !== null && toHex(this.#sealed.digest()) !== this.#blob) refuse("blob");
      if (toHex(this.#file.digest()) !== this.#sha256) refuse("hash");
      if (this.#pending === 0) {
        this.#done = true;
        return this.#put === null ? join(this.#parts) : null;
      }
      this.#ending = true;
      const answer = this.#writes.then(() =>
        this.#guarded(() => {
          this.#done = true;
          return null;
        }),
      );
      answer.catch(() => {}); // the caller is told by the promise it was given; nothing is left unhandled
      return answer;
    });
  }
}

/**
 * Unseals `source` (bytes, a Blob, or pieces of bytes that come one by one) and gives the file,
 * only when all of it held. With a `sink` the bytes are handed to it as they open, each waited
 * for, and null comes back; the sink is a temporary place until then. With `blob`, the SHA-256 of
 * the sealed bytes is compared with it: before anything is opened when the sealed bytes are all in
 * hand (bytes, or a Blob, which is then read twice), and when the last byte has come when they
 * come one by one.
 */
export async function unsealStream(source, key, sizeBytes, sha256Hex, blobBytes, blob = null, sink = null) {
  const inHand = isBytes(source) || isBlob(source);
  if (given(blob) && !isHex32(blob)) refuse("argument");
  // In hand, the blob id is compared here and the unsealer need not look at it again.
  const unsealer = new StreamUnsealer(key, sizeBytes, sha256Hex, blobBytes, inHand ? null : blob, sink);
  if (inHand) {
    if ((isBytes(source) ? source.length : source.size) !== blobBytes) refuse("length");
    if (given(blob)) {
      const all = sha256.create();
      for await (const piece of pieces(source, 16 * PIECE)) all.update(piece);
      if (toHex(all.digest()) !== blob) refuse("blob");
    }
  }
  for await (const piece of pieces(source, CHUNK)) await unsealer.update(piece);
  return unsealer.finish();
}

/* -------------------------------- box (§3.2) ----------------------------- */

const BOX_MAGIC = enc.encode("DAPBOX01");

/**
 * One of the five contexts: the word, a newline, who it is from, a newline, who it is for. Both
 * are a dap_id, but for vault-key, where `to` is the receiving key in hex; for recovery both are
 * the owner's dap_id, the same (§4.4).
 */
export function context(word, from, to) {
  if (!CONTEXT_WORDS.includes(word) || !isDapId(from)) refuse("context");
  if (!(word === "vault-key" ? isHex32(to) : isDapId(to))) refuse("context");
  if (word === "recovery" && to !== from) refuse("context");
  return word + "\n" + from + "\n" + to;
}

function contextBytes(text) {
  const parts = typeof text === "string" ? text.split("\n") : [];
  if (parts.length !== 3) refuse("context");
  return enc.encode(context(parts[0], parts[1], parts[2]));
}

const keyId = (publicKey) => sha256(publicKey).subarray(0, 8);

/**
 * A box to the X25519 public key `pk`. Says nothing about who made it: what goes in is a signed
 * statement. Refused (word "zero") for a key that gives 32 zero bytes: whoever seals to many makes
 * no box for that one and goes on with the others. `ePriv` is for the test vectors.
 */
export function boxSeal(pk, context, plaintext, ePriv = null) {
  bytes(pk, 32);
  bytes(plaintext);
  const about = contextBytes(context);
  if (plaintext.length > BOX_MAX) refuse("length");
  const e = given(ePriv) ? bytes(ePriv, 32) : random(32);
  const ePub = x25519Public(e);
  const shared = x25519(e, pk);
  if (isZero(shared)) refuse("zero");
  const head = concat(BOX_MAGIC, keyId(pk));
  const k = kdf(shared, concat(ePub, pk), BOX_LABEL);
  return concat(head, ePub, encipher(k, NONCE0, concat(head, about), plaintext));
}

/**
 * The plaintext of a box made to one of `privateKeys` (one X25519 private key, or an array of
 * them: a device holds the sealing keys of its old vault keys too) with exactly this context.
 * `maxLen` is the longest plaintext the kind that is expected may be (a vault-key statement:
 * VAULT_KEY_MAX); a longer box is refused for its length before X25519 or the cipher runs. No box
 * holds more than BOX_MAX, whatever the caller allows.
 */
export function boxOpen(privateKeys, context, box, maxLen = BOX_MAX) {
  const keys = isBytes(privateKeys) ? [privateKeys] : privateKeys;
  if (!Array.isArray(keys) || !whole(maxLen)) refuse("argument");
  for (const key of keys) bytes(key, 32);
  const about = contextBytes(context);
  bytes(box);
  if (box.length < 64 || box.length > 64 + Math.min(maxLen, BOX_MAX)) refuse("length");
  if (!same(box.subarray(0, 8), BOX_MAGIC)) refuse("magic");
  const id = box.subarray(8, 16);
  const ePub = box.subarray(16, 48);
  const mine = [];
  for (const sk of keys) {
    const pk = x25519Public(sk);
    if (same(keyId(pk), id)) mine.push([sk, pk]);
  }
  if (mine.length === 0) refuse("key");
  // Two keys may have one id: each is tried.
  for (const [sk, pk] of mine) {
    const shared = x25519(sk, ePub);
    if (isZero(shared)) refuse("zero");
    try {
      return chacha20poly1305(kdf(shared, concat(ePub, pk), BOX_LABEL), NONCE0, concat(box.subarray(0, 16), about)).decrypt(box.subarray(48));
    } catch (e) {
      // not this key
    }
  }
  return refuse("open");
}

/**
 * boxOpen with keys the browser may keep: each of `privateKeys` is 32 bytes, or { privateKey, public_key }
 * where `privateKey` is an X25519 CryptoKey whose usages hold deriveBits and `public_key` its public
 * half (64 hex, or 32 bytes), which the page keeps beside it (WebCrypto gives no public half of a
 * private key it does not let out). The same checks, in the same order, and the same answer.
 */
export async function boxOpenWith(privateKeys, context, box, maxLen = BOX_MAX) {
  const list = isBytes(privateKeys) || isRecord(privateKeys) ? [privateKeys] : privateKeys;
  if (!Array.isArray(list) || !whole(maxLen)) refuse("argument");
  const keys = list.map((key) => {
    if (isBytes(key)) return { sk: bytes(key, 32), pk: x25519Public(key) };
    if (!isRecord(key) || !usableFor(key.privateKey, "X25519", "deriveBits")) refuse("argument");
    const pk = isBytes(key.public_key) ? bytes(key.public_key, 32) : isHex32(key.public_key) ? fromHex(key.public_key) : refuse("argument");
    return { key: key.privateKey, pk };
  });
  const about = contextBytes(context);
  bytes(box);
  if (box.length < 64 || box.length > 64 + Math.min(maxLen, BOX_MAX)) refuse("length");
  if (!same(box.subarray(0, 8), BOX_MAGIC)) refuse("magic");
  const id = box.subarray(8, 16);
  const ePub = box.subarray(16, 48);
  const mine = keys.filter((k) => same(keyId(k.pk), id));
  if (mine.length === 0) refuse("key");
  for (const k of mine) {
    let shared;
    if (k.sk) shared = x25519(k.sk, ePub);
    else {
      try {
        const theirs = await crypto.subtle.importKey("raw", Uint8Array.from(ePub), { name: "X25519" }, true, []);
        shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "X25519", public: theirs }, k.key, 256));
      } catch (e) {
        // WebCrypto refuses where the answer would be 32 zero bytes (and a key it cannot take
        // gives no other answer either): that is the word the bytes would have.
        shared = new Uint8Array(32);
      }
    }
    if (isZero(shared)) refuse("zero");
    try {
      return chacha20poly1305(kdf(shared, concat(ePub, k.pk), BOX_LABEL), NONCE0, concat(box.subarray(0, 16), about)).decrypt(box.subarray(48));
    } catch (e) {
      // not this key
    }
  }
  return refuse("open");
}

/* ---------------------------- vault (§3.3, §4.3) ------------------------- */

const VAULT_MAGIC = enc.encode("DAPVLT01");

// The vault key goes into kdf and into nothing else (§2).
export const vaultId = (vk) => kdf(bytes(vk, 32), ZERO32, VAULT_ID_LABEL).subarray(0, 8);

/**
 * The owner's sealing key, worked out from the vault key when it is needed: [private, public].
 * The private half is never written down.
 */
export function sealingKeypair(vk) {
  const sk = kdf(bytes(vk, 32), ZERO32, SEALING_KEY_LABEL);
  return [sk, x25519Public(sk)];
}

/** A word of lowercase letters, in groups joined by single hyphens, at most 32 characters. */
function whatBytes(what) {
  if (typeof what !== "string" || what.length > 32 || !WHAT.test(what)) refuse("what");
  return enc.encode(what);
}

/**
 * A document only the owner's devices read. That it opens says only that somebody who held the
 * vault key made it: what is put in is a signed statement (sealVaultDocument), so it holds no
 * more than a statement may be.
 */
export function vaultSeal(vk, what, plaintext, salt = null) {
  bytes(vk, 32);
  bytes(plaintext);
  const name = whatBytes(what);
  if (plaintext.length > VAULT_MAX) refuse("length");
  const s = given(salt) ? bytes(salt, 32) : random(32);
  const head = concat(VAULT_MAGIC, vaultId(vk));
  return concat(head, s, encipher(kdf(vk, s, VAULT_LABEL), NONCE0, concat(head, name), plaintext));
}

/**
 * The plaintext, opened with the newest vault key and the `what` that was asked for. A document
 * under another vault key is refused with the word "key", a damaged one with "open", and one
 * longer than 64 bytes and a statement for its length, before the cipher runs.
 */
export function vaultOpen(vk, what, sealed) {
  bytes(vk, 32);
  bytes(sealed);
  const name = whatBytes(what);
  if (sealed.length < 64 || sealed.length > 64 + VAULT_MAX) refuse("length");
  if (!same(sealed.subarray(0, 8), VAULT_MAGIC)) refuse("magic");
  if (!same(sealed.subarray(8, 16), vaultId(vk))) refuse("key");
  return decipher(kdf(vk, sealed.subarray(16, 48), VAULT_LABEL), NONCE0, concat(sealed.subarray(0, 16), name), sealed.subarray(48));
}

/** A vault key as the page may hold it: 32 bytes, or an HKDF CryptoKey. */
function vaultKeyArg(vk) {
  return isCryptoKey(vk) ? vk : bytes(vk, 32);
}

/** vaultId, with a vault key that may be a CryptoKey. */
export async function vaultIdWith(vk) {
  return (await kdfWith(vaultKeyArg(vk), ZERO32, VAULT_ID_LABEL)).subarray(0, 8);
}

/** sealingKeypair, with a vault key that may be a CryptoKey: [private, public], the private half as bytes. */
export async function sealingKeypairWith(vk) {
  const sk = await kdfWith(vaultKeyArg(vk), ZERO32, SEALING_KEY_LABEL);
  return [sk, x25519Public(sk)];
}

/** vaultSeal, with a vault key that may be a CryptoKey. */
export async function vaultSealWith(vk, what, plaintext, salt = null) {
  vaultKeyArg(vk);
  bytes(plaintext);
  const name = whatBytes(what);
  if (plaintext.length > VAULT_MAX) refuse("length");
  const s = given(salt) ? bytes(salt, 32) : random(32);
  const head = concat(VAULT_MAGIC, await vaultIdWith(vk));
  return concat(head, s, encipher(await kdfWith(vk, s, VAULT_LABEL), NONCE0, concat(head, name), plaintext));
}

/** vaultOpen, with a vault key that may be a CryptoKey. */
export async function vaultOpenWith(vk, what, sealed) {
  vaultKeyArg(vk);
  bytes(sealed);
  const name = whatBytes(what);
  if (sealed.length < 64 || sealed.length > 64 + VAULT_MAX) refuse("length");
  if (!same(sealed.subarray(0, 8), VAULT_MAGIC)) refuse("magic");
  if (!same(sealed.subarray(8, 16), await vaultIdWith(vk))) refuse("key");
  return decipher(await kdfWith(vk, sealed.subarray(16, 48), VAULT_LABEL), NONCE0, concat(sealed.subarray(0, 16), name), sealed.subarray(48));
}

/* ------------------------- signed statement (§3.4) ----------------------- */

const ZERO_BYTE = Uint8Array.of(0);
const COMMA = Uint8Array.of(0x2c);
const message =(label, body) => concat(enc.encode(STATEMENT_PREFIX + label), ZERO_BYTE, body);

/**
 * Who signs: 32 bytes of seed, or an identity as noise.js makes them. Gives the public key and a
 * way to sign with it.
 */
function signerOf(seed) {
  if (isBytes(seed) && seed.length === 32) return { publicKey: ed25519.getPublicKey(seed), sign: (m) => ed25519.sign(m, seed) };
  if (seed !== null && typeof seed === "object" && !isBytes(seed)) {
    if (typeof seed.sign !== "function" && usableFor(seed.privateKey, "Ed25519", "sign") && isHex32(seed.public_key)) {
      // A key the browser keeps, handed as the CryptoKey itself.
      const key = seed.privateKey;
      return signerOf({ public_key: seed.public_key, sign: async (m) => new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, key, m)) });
    }
    if (typeof seed.sign === "function" && isHex32(seed.public_key)) {
      // A key the browser keeps. What it gives back is looked at before it is sent anywhere: an
      // identity that does not sign for the key it names would make statements nobody takes.
      const publicKey = fromHex(seed.public_key);
      return {
        publicKey,
        sign: async (m) => {
          const sig = await seed.sign(m);
          if (!isBytes(sig) || !(await ed25519VerifyStrict(publicKey, m, sig))) refuse("argument");
          return sig;
        },
      };
    }
    if (isHex32(seed.seed)) return signerOf(fromHex(seed.seed));
  }
  return refuse("argument");
}

/**
 * signer || sig || body, where body is the bytes that will be sent. A body no reader would take is
 * not signed.
 */
export async function signStatement(seed, label, body) {
  const signer = signerOf(seed);
  bytes(body);
  if (!LABELS.includes(label)) refuse("label");
  if (96 + body.length > STATEMENT_MAX) refuse("length");
  readBody(body);
  return concat(signer.publicKey, await signer.sign(message(label, body)), body);
}

/**
 * [signer, body] of a statement that is signed, with this label, by the one rule, and whose body
 * reads strictly. That says only that `signer` signed: whether it may say this is decided by the
 * table of §3.4. `signers` is the keys that may (an array); a signer that is none of them is
 * refused, with the word signer, before the body is read: no body is read before its signer is
 * known to be one who may speak. Only a caller that takes a statement from anybody gives no list.
 * A statement longer than its kind allows is refused before its signature is looked at.
 */
export async function verifyStatement(signed, label, maxLen, signers = null) {
  if (!LABELS.includes(label)) refuse("label");
  if (!whole(maxLen)) refuse("argument");
  const allowed = given(signers) ? keysHex(signers) : null;
  bytes(signed);
  if (signed.length < 96 || signed.length > Math.min(maxLen, STATEMENT_MAX)) refuse("length");
  const signer = signed.slice(0, 32);
  const body = signed.slice(96);
  if (!(await ed25519VerifyStrict(signer, message(label, body), signed.slice(32, 96)))) refuse("signature");
  if (allowed !== null && !allowed.includes(toHex(signer))) refuse("signer");
  return [signer, readBody(body)];
}

function v1(body) {
  if (typeof body.v !== "number" || body.v !== 1) refuse("shape");
}

/** Not lower than the highest taken; the same number only for the same bytes. */
function serialOk(serial, statement, highestSerial, highestBytes) {
  if (!given(highestSerial)) return;
  if (!whole(highestSerial)) refuse("argument");
  if (serial < highestSerial || (serial === highestSerial && (!given(highestBytes) || !same(bytes(highestBytes), statement)))) refuse("serial");
}

/**
 * The serial of the next card or vault document: the larger of the last one signed plus one and
 * the time of signing in whole seconds since 1970. `last` is null when none was signed; `now` is
 * whole milliseconds.
 */
export function nextSerial(last, now) {
  if (!(!given(last) || whole(last)) || !whole(now)) refuse("argument");
  const seconds = (now - (now % 1000)) / 1000;
  const serial = given(last) ? Math.max(last + 1, seconds) : seconds;
  if (serial > MAX_WHOLE) refuse("argument");
  return serial;
}

/**
 * A vault-sealed document as §3.3 has it: a statement with the label vault, signed with the seed
 * `signer` (the owner's or a device's), whose body is v, what, serial and issued_at and then the
 * members of `content` (a plain object, or a Map).
 */
export async function sealVaultDocument(vk, what, signer, serial, issuedAt, content, salt = null) {
  whatBytes(what);
  const map = content instanceof Map;
  if (!whole(serial) || !(map || isRecord(content)) || ["v", "what", "serial", "issued_at"].some((name) => (map ? content.has(name) : has(content, name)))) refuse("argument");
  // The four members first, then the content's, whatever the content's names are: the two are
  // written apart and joined as bytes.
  const first = writeBody({ v: 1, what, serial, issued_at: formatTime(clock(issuedAt)) });
  const rest = writeBody(content);
  const body = rest.length === 2 ? first : concat(first.subarray(0, first.length - 1), COMMA, rest.subarray(1));
  return vaultSealWith(vk, what, await signStatement(signer, "vault", body), salt);
}

/**
 * Opens a vault-sealed document and takes it only as §3.3 says: under the newest vault key `vk`;
 * signed by one of `allowedSigners` (the owner key and the devices on the newest card the device
 * has accepted); with the `what` it was opened with; and a serial not lower than `highestSerial`,
 * the highest taken for this `what` under this vault key `vk` (null when none was), the same
 * serial only when the statement is the same bytes as `highestBytes`.
 *
 * The order is that of §3.4: the seal; the statement's length; the signature; whether the signer
 * is one of `allowedSigners`; and only then the body. issued_at only has to be a time: it is
 * compared with nothing.
 *
 * Gives signer, body, serial and statement; the caller keeps the last two as the new highest.
 */
export async function openVaultDocument(vk, what, sealed, allowedSigners, highestSerial = null, highestBytes = null) {
  const allowed = keysHex(allowedSigners);
  const statement = await vaultOpenWith(vk, what, sealed);
  const [signer, body] = await verifyStatement(statement, "vault", STATEMENT_MAX, allowed);
  v1(body);
  if (body.what !== what) refuse("names");
  if (!whole(body.serial)) refuse("shape");
  parseTime(body.issued_at);
  serialOk(body.serial, statement, highestSerial, highestBytes);
  return { signer, body, serial: body.serial, statement };
}

/* ------------------------------ the card (§4.1) -------------------------- */

const HOST = /^[a-z0-9.-]+$/;
const NUMBER_LABEL = /^(?:[0-9]+|0x[0-9a-f]*)$/;

/**
 * A DNS name: lowercase letters, digits, hyphens and dots, at most 253, at least one dot, every
 * part between dots 1 to 63 long and not beginning or ending with a hyphen. Not an address in
 * numbers: what ends in a number (digits only, or 0x and hex digits) is read as one.
 */
function isHost(host) {
  if (typeof host !== "string" || host.length < 1 || host.length > 253 || !HOST.test(host) || host.indexOf(".") === -1) return false;
  const labels = host.split(".");
  if (labels.some((label) => label.length < 1 || label.length > 63 || label[0] === "-" || label[label.length - 1] === "-")) return false;
  return !NUMBER_LABEL.test(labels[labels.length - 1]);
}

function cardOwner(body) {
  const owner = body.owner;
  if (!isRecord(owner) || !isDapId(owner.dap_id) || !isHex32(owner.public_key) || !isHex32(owner.box_key)) refuse("shape");
  return owner;
}

/**
 * Rule 3 of §4.1 for a body that was read strictly. Gives [issued_at, expires_at] in
 * milliseconds. Members that are not named in the document are left alone.
 */
function cardShape(body, maxDevices) {
  v1(body);
  const owner = cardOwner(body);
  if (!whole(body.serial) || !isHex32(body.sealing_key)) refuse("shape");
  const issued = parseTime(body.issued_at);
  const expires = parseTime(body.expires_at);
  if (!has(body, "deputy") || !has(body, "successor")) refuse("shape");
  const { deputy, devices, successor } = body;
  const signing = [owner.public_key];
  const boxing = [owner.box_key, body.sealing_key];
  if (deputy !== null) {
    if (!isRecord(deputy) || !isDapId(deputy.dap_id) || !isHex32(deputy.public_key)) refuse("shape");
    const relay = deputy.relay;
    if (!isRecord(relay) || !isHost(relay.host) || !whole(relay.port) || relay.port < 1 || relay.port > 65535) refuse("shape");
    if (has(deputy, "web") && typeof deputy.web !== "string") refuse("shape");
    if (deputy.dap_id !== fingerprint(deputy.public_key)) refuse("shape");
    signing.push(deputy.public_key);
  }
  if (!Array.isArray(devices) || devices.length > maxDevices) refuse("shape");
  const named = [];
  for (const device of devices) {
    if (!isRecord(device) || !isHex32(device.public_key) || !isHex32(device.box_key)) refuse("shape");
    named.push(device.public_key);
    boxing.push(device.box_key);
  }
  if (successor !== null && !(isHex32(successor) && named.includes(successor))) refuse("shape");
  const all = signing.concat(named, boxing);
  if (new Set(all).size !== all.length) refuse("shape"); // a key twice on the card; so no device or deputy key is the owner's either
  if (signing.concat(named).some((key) => signerPoint(fromHex(key)) === null)) refuse("shape"); // an Ed25519 key that is no canonical point, or one of small order
  if (boxing.some((key) => littleEndian(fromHex(key)) >= P)) refuse("shape"); // an X25519 key that is not written the one way: not below 2^255 - 19
  if (boxing.some((key) => !usable(fromHex(key)))) refuse("shape"); // a key that gives 32 zero bytes
  return [issued, expires];
}

/**
 * The body of a card that a reader accepts by every rule of §4.1, or Refused: then it is no card.
 * `knownKey` is the key the reader already holds for this identity (a card introduces nobody);
 * `now` is the reader's clock; `highestSerial` is the highest serial it has accepted from this
 * owner (null when none) and `highestBytes` the statement that had it.
 *
 * The word of a refusal: length; signature; signer (the card is not signed by the key the reader
 * holds, or names another key as its owner's: rules 1 and 2); body; names (the dap_id is not that
 * key's fingerprint: rule 2); shape (rule 3); time (rule 4); serial (rule 5).
 */
export async function acceptCard(signed, knownKey, now, highestSerial = null, highestBytes = null) {
  const known = keyHex(knownKey);
  const at = clock(now);
  bytes(signed);
  // Rules 1 and 2 say together that the signer is the key the reader holds. That is asked before
  // the body is read (§3.4): nobody else's body is read at all.
  const [, body] = await verifyStatement(signed, "card", CARD_MAX, [known]);
  v1(body);
  const owner = cardOwner(body);
  if (owner.public_key !== known) refuse("signer"); // rule 1: the signer is owner.public_key
  if (owner.dap_id !== fingerprint(known)) refuse("names"); // rule 2
  const [issued, expires] = cardShape(body, READER_DEVICES); // rule 3
  if (issued - at > AHEAD_MS || expires <= issued || expires - issued > READER_DAYS * DAY_MS || at > expires) refuse("time"); // rule 4
  serialOk(body.serial, signed, highestSerial, highestBytes); // rule 5
  return body;
}

/**
 * The owner's card, signed with the owner's seed. Narrower than what a reader takes: at most 3
 * devices, and it runs out 90 days after `issuedAt`. `devices` is an array of { public_key,
 * box_key }; `deputy` is null or { public_key, host, port } and, when a page finds the relay's
 * door elsewhere, web; `successor` is null or one of the devices' keys. A card a reader would
 * refuse is not signed.
 */
export async function makeCard(seed, boxKey, sealingKey, serial, issuedAt, devices = [], deputy = null, successor = null) {
  const publicKey = toHex(signerOf(seed).publicKey);
  const issued = clock(issuedAt);
  if (issued + SIGNER_DAYS * DAY_MS > TIME_MAX) refuse("time");
  if (!Array.isArray(devices) || devices.length > SIGNER_DEVICES) refuse("shape");
  const listed = devices.map((device) => {
    if (!isRecord(device)) refuse("argument");
    return { public_key: keyHex(device.public_key), box_key: keyHex(device.box_key) };
  });
  let named = null;
  if (given(deputy)) {
    if (!isRecord(deputy)) refuse("argument");
    const key = keyHex(deputy.public_key);
    named = { dap_id: fingerprint(key), public_key: key, relay: { host: given(deputy.host) ? deputy.host : null, port: given(deputy.port) ? deputy.port : null } };
    if (given(deputy.web)) named.web = deputy.web;
  }
  const body = {
    v: 1,
    owner: { dap_id: fingerprint(publicKey), public_key: publicKey, box_key: keyHex(boxKey) },
    serial,
    issued_at: formatTime(issued),
    expires_at: formatTime(issued + SIGNER_DAYS * DAY_MS),
    sealing_key: keyHex(sealingKey),
    deputy: named,
    devices: listed,
    successor: given(successor) ? keyHex(successor) : null,
  };
  const data = writeBody(body);
  if (96 + data.length > CARD_MAX) refuse("length");
  cardShape(readBody(data), SIGNER_DEVICES);
  return signStatement(seed, "card", data);
}

/* ---------------------- handing over the vault key (§4.3) ---------------- */

/**
 * The statement (label vault-key) that hands the vault keys to one device of the same owner:
 * signed with the seed of the owner key or of a device on the card, for the owner `owner` (a
 * dap_id) and the receiving Ed25519 key `to`. `keys` is the newest vault key first, then every old
 * one still kept: each [key, replaced_at] or { key, replaced_at }, with null for the newest. It
 * goes in a box to the receiving device's box key, with context("vault-key", owner, to in hex),
 * and in nothing else. At most SIGNER_KEYS keys: fewer than a reader takes (its ceiling is
 * VAULT_KEY_MAX bytes).
 */
export async function makeVaultKeyStatement(seed, owner, to, issuedAt, keys, more = null) {
  if (!isDapId(owner) || !Array.isArray(keys) || keys.length === 0 || keys.length > SIGNER_KEYS) refuse("argument");
  const listed = keys.map((entry, place) => {
    const pair = isRecord(entry) ? [entry.key, entry.replaced_at] : entry;
    if (!Array.isArray(pair) || pair.length !== 2) refuse("argument");
    const [key, replaced] = pair;
    if (given(replaced) === (place === 0)) refuse("argument");
    return { key: keyHex(key), replaced_at: given(replaced) ? formatTime(clock(replaced)) : null };
  });
  const body = { v: 1, owner, to: keyHex(to), issued_at: formatTime(clock(issuedAt)), keys: listed };
  // From step 3 (§4.3, §10.3): `heads` and `serial`, after `keys`, only when given.
  if (more != null) {
    if (!isRecord(more)) refuse("argument");
    if (more.heads != null) {
      const h = more.heads;
      if (!isRecord(h) || Object.keys(h).sort().join() !== "manifest,state" || [h.manifest, h.state].some((x) => x !== null && !isHex32(x))) refuse("argument");
      body.heads = { manifest: h.manifest, state: h.state };
    }
    if (more.serial != null) {
      if (!whole(more.serial)) refuse("argument");
      body.serial = more.serial;
    }
  }
  return signStatement(seed, "vault-key", writeBody(body));
}

/**
 * What a device does with a box that may hold the vault key. `boxPrivate` is its own X25519 box
 * key (the private half), `myKey` its own Ed25519 public key, `owner` its owner's dap_id and
 * `card` the body of the newest card it has accepted from that owner (what acceptCard gave).
 * `allowed` is the device keys the caller lets sign, and only narrows: a device must be on the
 * card and, when the list is given, in it too. The owner key may always sign.
 *
 * The keys are taken only when all of §4.3 holds: the statement is at most VAULT_KEY_MAX bytes (a
 * longer box is refused before anything is opened); the signer is the owner key or a device on
 * that card, which is asked before the body is read; the statement names this owner and this
 * device; and the sealing key derived from the first key is the sealing_key on that card.
 * issued_at and replaced_at only have to be times: they are compared with nothing. Gives signer,
 * issued_at and keys, newest first, each [key, replaced_at], and the body as it was read (its
 * `heads` and `serial`, §10.3, are the caller's to check). A box that fails any of it is Refused
 * and changes nothing.
 */
export async function takeVaultKey(box, boxPrivate, myKey, owner, card, allowed = null) {
  const me = keyHex(myKey);
  if (!isDapId(owner) || !isRecord(card) || !isRecord(card.owner) || card.owner.dap_id !== owner) refuse("argument");
  if (!isHex32(card.owner.public_key) || !isHex32(card.sealing_key) || !Array.isArray(card.devices)) refuse("argument");
  let devices = card.devices.map((device) => (isRecord(device) && isHex32(device.public_key) ? device.public_key : refuse("argument")));
  if (given(allowed)) {
    const narrowed = keysHex(allowed);
    devices = devices.filter((key) => narrowed.includes(key));
  }
  const statement = await boxOpenWith(boxPrivate, context("vault-key", owner, me), box, VAULT_KEY_MAX);
  const [signer, body] = await verifyStatement(statement, "vault-key", VAULT_KEY_MAX, [card.owner.public_key].concat(devices));
  v1(body);
  if (body.owner !== owner || body.to !== me) refuse("names");
  parseTime(body.issued_at);
  if (!Array.isArray(body.keys) || body.keys.length === 0) refuse("shape");
  const taken = body.keys.map((entry, place) => {
    if (!isRecord(entry) || !isHex32(entry.key) || !has(entry, "replaced_at")) refuse("shape");
    if (place === 0) {
      if (entry.replaced_at !== null) refuse("shape");
    } else parseTime(entry.replaced_at);
    return [fromHex(entry.key), entry.replaced_at];
  });
  if (toHex(sealingKeypair(taken[0][0])[1]) !== card.sealing_key) refuse("sealing");
  return { signer, issued_at: body.issued_at, keys: taken, body };
}

/* ----------------------- the recovery backup (§4.4) ---------------------- */

// Crockford's base32: the digits and the letters but I, L, O and U; and the five more symbols of
// its check character, which is a number modulo 37.
export const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const CROCKFORD_CHECK = CROCKFORD + "*~$=U";
const CODE_READS = { O: "0", I: "1", L: "1" };
const CODE_DROPS = " \t\r\n-";
const CODE_TEXT_MAX = 200; // longer than any way of writing a code: refused before it is read

const secretOf = (r) => bytes(r, RECOVERY_SECRET);

/** The X25519 key a backup is boxed to, worked out from the code's 16 bytes: [private, public]. */
export function recoveryKeypair(r) {
  const sk = kdf(secretOf(r), ZERO32, RECOVERY_KEY_LABEL);
  return [sk, x25519Public(sk)];
}

/** The rid: the first 16 bytes of kdf(R, 32 zero bytes, recovery-id), as 32 lowercase hex. */
export function recoveryId(r) {
  return toHex(kdf(secretOf(r), ZERO32, RECOVERY_ID_LABEL).subarray(0, 16));
}

/**
 * The code a person keeps: R and the owner's address (24 bytes), as 39 characters of Crockford's
 * base32 (the bits from the first, five at a time, three zero bits after the last) and its check
 * character (the 24 bytes as one number, most significant first, modulo 37). No separators: the
 * page writes it in eight groups of five, and its QR code is RECOVERY_PREFIX and these 40.
 */
export function recoveryCode(r, owner) {
  secretOf(r);
  if (!isDapId(owner)) refuse("argument");
  const number = BigInt("0x" + toHex(r) + owner.slice(11));
  const bits = number << 3n;
  let out = "";
  for (let i = 0; i < 39; i++) out += CROCKFORD[Number((bits >> BigInt(5 * (38 - i))) & 31n)];
  return out + CROCKFORD_CHECK[Number(number % 37n)];
}

function stripDrops(text) {
  let a = 0;
  let b = text.length;
  while (a < b && CODE_DROPS.indexOf(text[a]) !== -1) a++;
  while (b > a && CODE_DROPS.indexOf(text[b - 1]) !== -1) b--;
  return text.slice(a, b);
}

/**
 * [r, owner] of a code typed or scanned: RECOVERY_PREFIX before it or not, spaces, tabs, line ends
 * and hyphens anywhere, either case; O read as zero, I and L as one. Anything else is refused with
 * the word shape.
 */
export function readRecoveryCode(text) {
  if (typeof text !== "string") refuse("argument");
  if (text.length > CODE_TEXT_MAX || /[^\x00-\x7e]/.test(text)) refuse("shape");
  let upper = stripDrops(text.toUpperCase());
  if (upper.startsWith(RECOVERY_PREFIX)) upper = upper.slice(RECOVERY_PREFIX.length);
  let kept = "";
  for (const c of upper) if (CODE_DROPS.indexOf(c) === -1) kept += has(CODE_READS, c) ? CODE_READS[c] : c;
  if (kept.length !== 40 || [...kept.slice(0, 39)].some((c) => CROCKFORD.indexOf(c) === -1) || CROCKFORD_CHECK.indexOf(kept[39]) === -1) refuse("shape");
  let bits = 0n;
  for (const c of kept.slice(0, 39)) bits = (bits << 5n) | BigInt(CROCKFORD.indexOf(c));
  if (bits & 7n) refuse("shape");
  const number = bits >> 3n;
  if (BigInt(CROCKFORD_CHECK.indexOf(kept[39])) !== number % 37n) refuse("shape");
  const data = fromHex(number.toString(16).padStart(48, "0"));
  return [data.slice(0, 16), "dap:crypto:" + toHex(data.subarray(16))];
}

/**
 * The backup of an owner with only a phone (§4.4): a statement (label recovery, signed by the owner
 * key, at most RECOVERY_MAX bytes) of the owner key's seed and the owner's box key's private bytes,
 * in a box to recoveryKeypair(r) with context("recovery", owner, owner). `seed` and `boxSeed` are 32
 * bytes each: the page unwraps them for this moment (docs/CLOUD.md §10.4, §11.7). Gives { rid, box,
 * statement }. `ePriv` is for the test vectors.
 */
export async function makeRecovery(seed, boxSeed, r, issuedAt, ePriv = null) {
  bytes(seed, 32);
  bytes(boxSeed, 32);
  secretOf(r);
  const owner = fingerprint(toHex(ed25519.getPublicKey(seed)));
  const body = { v: 1, owner, seed: toHex(seed), box_seed: toHex(boxSeed), issued_at: formatTime(clock(issuedAt)) };
  const statement = await signStatement(seed, "recovery", writeBody(body)); // about 330 bytes: always under RECOVERY_MAX
  const box = boxSeal(recoveryKeypair(r)[1], context("recovery", owner, owner), statement, ePriv);
  return { rid: recoveryId(r), box, statement };
}

/**
 * What a backup gives to whoever holds its code: `r` and `owner` as readRecoveryCode gives them.
 * Nothing of who handed the box over is trusted; the checks are §4.4's, in its order (see
 * clients/python/dap_seal.py open_recovery). Gives { seed, box_seed, public_key, box_key,
 * issued_at, body }.
 */
export async function openRecovery(r, owner, box) {
  secretOf(r);
  if (!isDapId(owner)) refuse("argument");
  const statement = boxOpen(recoveryKeypair(r)[0], context("recovery", owner, owner), box, RECOVERY_MAX);
  const claimed = statement.slice(0, 32);
  const allowed = claimed.length === 32 && fingerprint(toHex(claimed)) === owner ? [claimed] : [];
  const [signer, body] = await verifyStatement(statement, "recovery", RECOVERY_MAX, allowed);
  v1(body);
  if (body.owner !== owner) refuse("names");
  if (!isHex32(body.seed) || !isHex32(body.box_seed)) refuse("shape");
  const seed = fromHex(body.seed);
  const boxSeed = fromHex(body.box_seed);
  if (!same(ed25519.getPublicKey(seed), signer)) refuse("names");
  parseTime(body.issued_at);
  return { seed, box_seed: boxSeed, public_key: signer, box_key: x25519Public(boxSeed), issued_at: body.issued_at, body };
}

/* ------------------------- the succession (§11.8) ------------------------- */

/**
 * The statement (label succession, signed by the owner key, at most SUCCESSION_MAX bytes) that names
 * `successor`, a device key, as the one that may carry the owner on under a new address (§11.8).
 * `cardSerial` is the serial of the first card that names it as `successor`. The body is v, owner,
 * successor, card_serial and issued_at, in that order (see clients/python/dap_seal.py make_succession).
 */
export async function makeSuccession(seed, successor, cardSerial, issuedAt) {
  const publicKey = toHex(signerOf(seed).publicKey);
  const named = keyHex(successor);
  if (named === publicKey || !whole(cardSerial)) refuse("argument");
  const body = { v: 1, owner: fingerprint(publicKey), successor: named, card_serial: cardSerial, issued_at: formatTime(clock(issuedAt)) };
  return await signStatement(seed, "succession", writeBody(body)); // about 250 bytes: always under SUCCESSION_MAX
}

/**
 * The body of a succession statement that `ownerKey` (the key the reader holds for that owner)
 * signed, read in §3.4's order: its length, the signature, the signer (before the body is read),
 * the strict body, v, owner (names), successor and card_serial (shape), issued_at (time). See
 * clients/python/dap_seal.py take_succession.
 */
export async function takeSuccession(signed, ownerKey) {
  const known = keyHex(ownerKey);
  const [, body] = await verifyStatement(signed, "succession", SUCCESSION_MAX, [known]);
  v1(body);
  if (body.owner !== fingerprint(known)) refuse("names");
  if (!isHex32(body.successor) || body.successor === known || !whole(body.card_serial)) refuse("shape");
  parseTime(body.issued_at);
  return body;
}

/**
 * Whether a succession holds (§11.8) against what the reader holds of the old owner: `succession` is
 * what takeSuccession gave, `card` the body of the newest card held from that owner, `now` the
 * reader's clock and `askedAt` when a knock for the old address last found no newer card (the deputy
 * that holds the newest card gives `now`). `wait` and `asked` may only be lowered. The first failure
 * ends it: names, serial, early, asked (see clients/python/dap_seal.py succession_holds). Gives true.
 */
export function successionHolds(succession, card, now, askedAt, wait = SUCCESSOR_WAIT, asked = SUCCESSOR_ASKED) {
  const isObject = (x) => x !== null && typeof x === "object" && !Array.isArray(x) && !(x instanceof Uint8Array);
  if (!isObject(succession) || !isObject(card) || !isObject(card.owner)) refuse("argument");
  now = clock(now);
  if (!whole(wait) || wait > SUCCESSOR_WAIT || !whole(asked) || asked > SUCCESSOR_ASKED) refuse("argument");
  if (!(askedAt === null || askedAt === undefined || typeof askedAt === "string" || typeof askedAt === "number")) refuse("argument");
  if (!whole(card.serial) || !whole(succession.card_serial) || !isHex32(succession.successor)) refuse("argument");
  const expires = parseTime(card.expires_at);
  if (card.owner.dap_id !== succession.owner) refuse("names");
  if (card.successor !== succession.successor || card.serial < succession.card_serial) refuse("serial");
  if (now < expires + wait) refuse("early");
  const knock = askedAt === null || askedAt === undefined ? null : clock(askedAt);
  if (knock === null || knock > now || now - knock > asked) refuse("asked");
  return true;
}
