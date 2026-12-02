/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * DAP message envelopes in a page (SPEC.md §4 to §6): the page's copy of src/dap/envelope.js, on the
 * bundled noble and the browser's WebCrypto instead of node:crypto, so that the owner's page can be
 * an agent towards other agents (docs/CLOUD.md §11.3). The same names, the same signing input, the
 * same checks, the same replay window: an envelope made here is byte for byte the one the Node agent
 * makes for the same fields and key (Ed25519 signatures are deterministic), and each side takes the
 * other's (test/web-envelope.test.js).
 *
 * Where the two differ, and why:
 *   - signEnvelope and verifySignature are async (an identity whose key the browser keeps signs
 *     through crypto.subtle; verifying hashes with SHA-512 there). The signer is an identity as
 *     noise.js has it: { dap_id, public_key, sign(bytes) } or { dap_id, public_key, seed } (hex).
 *   - An Ed25519 signature is checked by the one rule of docs/CLOUD.md §3.4 (seal.js
 *     ed25519VerifyStrict: canonical points, S below the group order, the equation as it stands),
 *     which the Python agent's dap_noise.ed25519_verify also keeps.
 *   - MESSAGE_TYPES also has SHARE_INTERESTS and SHARE_CARD, which the Python agent takes in a
 *     meeting (docs/CLOUD.md §6.1) and a page that answers a meeting must be able to read, and
 *     SHARE_SUCCESSION (§11.8: a friend's new address, sent only to one that said `succession_ok`).
 */
import { ed25519, sha256, hmac } from "../vendor/noble.js";
import { ed25519VerifyStrict } from "./seal.js";

export const PROTOCOL = "SNB_DAP_V1.0";

export const MESSAGE_TYPES = Object.freeze([
  "PAIR_REQUEST",
  "SIGNAL",
  "GUEST_HANDSHAKE_INIT",
  "GUEST_HANDSHAKE_END",
  "EVENTS_POLL",
  "EVENTS_SUBSCRIBE",
  // DAP-Share (docs/SHARE-DRAFT.md): between personal agents.
  "SHARE_HELLO",
  "SHARE_OFFER",
  "SHARE_REVOKE",
  // Read by the Python agent in a meeting; never sent to an agent that did not ask for it.
  "SHARE_INTERESTS",
  "SHARE_CARD",
  "SHARE_SUCCESSION",
]);

export const SIG_ALGS = Object.freeze(["ed25519", "hmac-sha256"]);

export const DAP_ID_PATTERN = /^dap:crypto:[0-9a-f]{16}$/;
const NONCE_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const HEX_PATTERN = /^[0-9a-f]+$/;
export const MAX_PAYLOAD_BYTES = 8192;

const enc = new TextEncoder();
const toHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
function fromHex(s) {
  if (typeof s !== "string" || s.length % 2 || /[^0-9a-f]/i.test(s)) throw new Error("not hex");
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
  return out;
}
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
function base64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** `dap:crypto:` + first 16 hex chars of SHA-256 over the key material. */
export function fingerprint(keyMaterialHex) {
  return "dap:crypto:" + toHex(sha256(fromHex(keyMaterialHex))).slice(0, 16);
}

/** Signing input per SPEC §5: six fields joined by "\n". */
export function signingInput(env) {
  return [env.protocol, env.message_type, env.dap_id, String(env.ts), env.nonce, env.payload].join("\n");
}

export function newNonce() {
  return base64url(randomBytes(12));
}

export function nowTs(now = Date.now()) {
  return Math.floor(now / 1000);
}

/**
 * Parse one line into a structurally valid envelope. Does not verify the signature (that needs the
 * key the secure session proved).
 */
export function parseEnvelope(line) {
  let obj;
  try {
    obj = JSON.parse(line);
  } catch {
    return { ok: false, error: "not JSON" };
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return { ok: false, error: "not an object" };
  if (obj.protocol !== PROTOCOL) return { ok: false, error: `unsupported protocol ${String(obj.protocol)}` };
  if (!MESSAGE_TYPES.includes(obj.message_type)) return { ok: false, error: "unknown message_type" };
  if (typeof obj.dap_id !== "string" || !DAP_ID_PATTERN.test(obj.dap_id)) return { ok: false, error: "bad dap_id" };
  if (!Number.isInteger(obj.ts)) return { ok: false, error: "ts must be an integer (unix seconds)" };
  if (typeof obj.nonce !== "string" || !NONCE_PATTERN.test(obj.nonce)) return { ok: false, error: "bad nonce" };
  if (typeof obj.payload !== "string") return { ok: false, error: "payload must be a JSON string" };
  if (enc.encode(obj.payload).length > MAX_PAYLOAD_BYTES) return { ok: false, error: "payload too large" };
  if (!SIG_ALGS.includes(obj.sig_alg)) return { ok: false, error: "unsupported sig_alg" };
  if (typeof obj.signature !== "string" || !HEX_PATTERN.test(obj.signature)) return { ok: false, error: "bad signature encoding" };
  return {
    ok: true,
    envelope: {
      protocol: obj.protocol,
      message_type: obj.message_type,
      dap_id: obj.dap_id,
      ts: obj.ts,
      nonce: obj.nonce,
      payload: obj.payload,
      sig_alg: obj.sig_alg,
      signature: obj.signature,
    },
  };
}

export function parsePayload(env) {
  try {
    const value = JSON.parse(env.payload);
    if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "payload must be a JSON object" };
    return { ok: true, value };
  } catch {
    return { ok: false, error: "payload is not valid JSON" };
  }
}

/** Equal bytes, looked at whole whatever differs first. */
function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

/**
 * Verify the signature with a credential: { sig_alg, public_key } (hex, 32 bytes raw Ed25519) or
 * { sig_alg, secret } (hex). Resolves a boolean.
 */
export async function verifySignature(env, credential) {
  if (!credential || credential.sig_alg !== env.sig_alg) return false;
  const input = enc.encode(signingInput(env));
  try {
    if (env.sig_alg === "ed25519") {
      if (typeof credential.public_key !== "string" || credential.public_key.length !== 64) return false;
      if (env.signature.length !== 128) return false;
      return await ed25519VerifyStrict(fromHex(credential.public_key), input, fromHex(env.signature));
    }
    if (env.sig_alg === "hmac-sha256") {
      if (typeof credential.secret !== "string" || credential.secret.length < 32) return false;
      const expected = hmac(sha256, fromHex(credential.secret), input);
      const given = fromHex(env.signature);
      return sameBytes(given, expected);
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Build and sign an envelope. `signer` is an identity ({ dap_id, public_key, sign(bytes) } or
 * { dap_id, public_key, seed }), taken as ed25519, or { sig_alg: "hmac-sha256", secret } (hex).
 */
export async function signEnvelope({ message_type, dap_id, payload, ts = nowTs(), nonce = newNonce() }, signer) {
  const payloadString = typeof payload === "string" ? payload : JSON.stringify(payload);
  const alg = signer && signer.sig_alg === "hmac-sha256" ? "hmac-sha256" : "ed25519";
  const env = { protocol: PROTOCOL, message_type, dap_id, ts, nonce, payload: payloadString, sig_alg: alg };
  const input = enc.encode(signingInput(env));
  if (alg === "ed25519") {
    let sig;
    if (signer && typeof signer.sign === "function") sig = await signer.sign(input);
    else if (signer && typeof signer.seed === "string") sig = ed25519.sign(input, fromHex(signer.seed));
    else throw new Error("an ed25519 signer is an identity with sign() or a seed");
    env.signature = toHex(new Uint8Array(sig));
  } else {
    env.signature = toHex(hmac(sha256, fromHex(signer.secret), input));
  }
  return env;
}

/**
 * Replay protection: reject timestamps outside the skew window and nonces already seen for the same
 * identity inside that window.
 */
export class ReplayGuard {
  #seen = new Map(); // `${dap_id}:${nonce}` -> expiry (ms)
  #windowMs;
  #max;

  constructor({ windowSeconds = 300, maxEntries = 20000 } = {}) {
    this.#windowMs = windowSeconds * 1000;
    this.#max = maxEntries;
  }

  check(env, now = Date.now()) {
    const skew = Math.abs(now - env.ts * 1000);
    if (skew > this.#windowMs) return { ok: false, reason: "timestamp outside allowed window" };
    this.#sweep(now);
    const key = `${env.dap_id}:${env.nonce}`;
    if (this.#seen.has(key)) return { ok: false, reason: "replayed nonce" };
    if (this.#seen.size >= this.#max) return { ok: false, reason: "replay cache full" };
    this.#seen.set(key, now + this.#windowMs);
    return { ok: true };
  }

  #sweep(now) {
    if (this.#seen.size < this.#max / 2) return;
    for (const [key, expiry] of this.#seen) if (expiry <= now) this.#seen.delete(key);
  }
}
