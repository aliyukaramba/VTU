import crypto from "crypto";

/**
 * AES-256-GCM for anything stored at rest that must be recoverable in
 * plaintext later (provider API keys, per-client webhook signing
 * secrets) — this is NOT for passwords/PINs, which are one-way hashed
 * (see lib/auth/password.ts, lib/auth/pin.ts) and never need decrypting.
 *
 * Requires a 32-byte key from ENCRYPTION_KEY (base64), which is
 * deliberately separate from JWT_SIGNING_SECRET / NEXTAUTH_SECRET —
 * rotating one should never force-rotate the others. Not yet added to
 * lib/env.ts's schema; do that before wiring real credential storage.
 */
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // recommended for GCM

function getKey(): Buffer {
  const b64 = process.env.ENCRYPTION_KEY;
  if (!b64) {
    throw new Error(
      "ENCRYPTION_KEY is not set. Generate one with: openssl rand -base64 32"
    );
  }
  const key = Buffer.from(b64, "base64");
  if (key.length !== 32) {
    throw new Error("ENCRYPTION_KEY must decode to exactly 32 bytes");
  }
  return key;
}

export interface EncryptedPayload {
  ciphertext: string; // base64
  iv: string; // base64
  authTag: string; // base64
  keyVersion: number;
}

export function encryptSecret(plaintext: string, keyVersion = 1): EncryptedPayload {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    keyVersion,
  };
}

export function decryptSecret(payload: EncryptedPayload): string {
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    getKey(),
    Buffer.from(payload.iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(payload.authTag, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, "base64")),
    decipher.final(),
  ]);
  return plaintext.toString("utf8");
}

/** Serializes an EncryptedPayload into the single text column we store it in. */
export function packEncryptedPayload(payload: EncryptedPayload): string {
  return `${payload.keyVersion}.${payload.iv}.${payload.authTag}.${payload.ciphertext}`;
}

export function unpackEncryptedPayload(packed: string): EncryptedPayload {
  const [keyVersion, iv, authTag, ciphertext] = packed.split(".");
  if (!keyVersion || !iv || !authTag || !ciphertext) {
    throw new Error("Malformed encrypted payload");
  }
  return { keyVersion: Number(keyVersion), iv, authTag, ciphertext };
}
