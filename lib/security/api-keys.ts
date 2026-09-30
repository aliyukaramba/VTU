import crypto from "crypto";

/**
 * Unlike login passwords/PINs (low entropy, need a slow hash to resist
 * offline brute force), an API key is a 256-bit random value we
 * generate ourselves — a fast SHA-256 hash of it is already
 * infeasible to reverse or brute-force, and using argon2 here would
 * just add needless latency to every API request's auth check.
 */
const KEY_BYTE_LENGTH = 32;

export interface GeneratedApiKey {
  /** The full secret — shown to the client exactly once, never stored. */
  fullKey: string;
  /** Short, non-secret prefix stored alongside the hash so a client can recognize which key is which in the dashboard. */
  keyPrefix: string;
  /** What actually gets stored in api_keys.keyHash. */
  keyHash: string;
}

export function generateApiKey(environment: "TEST" | "LIVE"): GeneratedApiKey {
  const envTag = environment === "LIVE" ? "live" : "test";
  const random = crypto.randomBytes(KEY_BYTE_LENGTH).toString("base64url");
  const fullKey = `vtu_${envTag}_${random}`;
  const keyPrefix = fullKey.slice(0, 14); // e.g. "vtu_live_8f2a3b"

  return {
    fullKey,
    keyPrefix,
    keyHash: hashApiKey(fullKey),
  };
}

export function hashApiKey(fullKey: string): string {
  return crypto.createHash("sha256").update(fullKey).digest("hex");
}
