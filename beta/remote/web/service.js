/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * The cloud service an owner with only a phone asks for a deputy (docs/CLOUD.md §9.2, §11.2), and
 * the relay's door it is reached through: stamped by scripts/build-remote.py (`--service`, the
 * service key's 64 hex, as DAP_SERVICE is stamped into the app; `--relay`, the relay's host). A
 * page built without them names no service, and offers no *Jag har bara en telefon* (§11.1).
 */
export const SERVICE = {"dap_id": "dap:crypto:ded4095d8ba0d99b", "public_key": "8a09618baddbdc9d801b35d39b2a3cb2dd965094db3c7c063f2f3eacb6e5dd93"};
export const RELAY = "relay.dapshare.app";
