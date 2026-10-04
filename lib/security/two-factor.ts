import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { decryptSecret, encryptSecret, packEncryptedPayload, unpackEncryptedPayload } from "@/lib/security/encryption";
import { verifyTotp } from "@/lib/security/totp";

/** The name an authenticator app shows next to the account. */
export function authenticatorIssuer(): string {
  if (env.APP_NAME) return env.APP_NAME;
  try {
    return new URL(env.NEXT_PUBLIC_APP_URL).hostname;
  } catch {
    return "Account";
  }
}

/**
 * Everything two-factor needs lives in the existing `users.two_factor_secret`
 * column, as one AES-GCM encrypted JSON blob:
 *   secret   – the TOTP secret (base32)
 *   lastStep – last time step used to sign in, so a code can't be replayed
 *   recovery – HMAC of each unused single-use recovery code
 * so no schema change is needed. `users.two_factor_enabled` is the on/off switch.
 */
interface Blob {
  v: 1;
  secret: string;
  lastStep: number;
  recovery: string[];
}

const RECOVERY_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o/1/i/l
const RECOVERY_CODE_COUNT = 8;
const RECOVERY_CODE_LENGTH = 10;

function pack(blob: Blob): string {
  return packEncryptedPayload(encryptSecret(JSON.stringify(blob)));
}

function unpack(stored: string | null): Blob | null {
  if (!stored) return null;
  try {
    const blob = JSON.parse(decryptSecret(unpackEncryptedPayload(stored))) as Blob;
    return blob && blob.v === 1 && typeof blob.secret === "string" ? blob : null;
  } catch {
    return null; // wrong key or damaged value: treat as "not set up" rather than crash a sign-in
  }
}

export function normalizeRecoveryCode(input: string): string | null {
  const cleaned = input.toLowerCase().replace(/[\s-]+/g, "");
  if (cleaned.length !== RECOVERY_CODE_LENGTH) return null;
  return [...cleaned].every((c) => RECOVERY_ALPHABET.includes(c)) ? cleaned : null;
}

export function hashRecoveryCode(normalized: string): string {
  return createHmac("sha256", env.JWT_SIGNING_SECRET).update(`recovery|${normalized}`).digest("hex");
}

/** Plain codes, shown to the person once ("abcde-fghjk"). Only their hashes are stored. */
export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  return Array.from({ length: count }, () => {
    const bytes = randomBytes(RECOVERY_CODE_LENGTH);
    const chars = [...bytes].map((b) => RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length]).join("");
    return `${chars.slice(0, 5)}-${chars.slice(5)}`;
  });
}

export async function getTwoFactorStatus(userId: string): Promise<{ enabled: boolean; recoveryCodesLeft: number }> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  const blob = user?.twoFactorEnabled ? unpack(user.twoFactorSecret) : null;
  return { enabled: !!blob, recoveryCodesLeft: blob?.recovery.length ?? 0 };
}

export type SecondFactorResult = { ok: true; method: "totp" | "recovery" } | { ok: false };

/**
 * Checks an authenticator code or a recovery code and, on success, records its
 * use. The write is compare-and-set against the stored value, so two requests
 * racing with the same code can't both succeed.
 */
export async function verifySecondFactor(userId: string, submitted: string, nowMs: number = Date.now()): Promise<SecondFactorResult> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user?.twoFactorEnabled || !user.twoFactorSecret) return { ok: false };
  const blob = unpack(user.twoFactorSecret);
  if (!blob) return { ok: false };

  let next: Blob | null = null;
  let method: "totp" | "recovery" = "totp";

  const step = verifyTotp(blob.secret, submitted, nowMs, blob.lastStep);
  if (step !== null) {
    next = { ...blob, lastStep: step };
  } else {
    const normalized = normalizeRecoveryCode(submitted);
    if (normalized) {
      const hash = Buffer.from(hashRecoveryCode(normalized), "hex");
      const idx = blob.recovery.findIndex((h) => {
        const candidate = Buffer.from(h, "hex");
        return candidate.length === hash.length && timingSafeEqual(candidate, hash);
      });
      if (idx !== -1) {
        method = "recovery";
        next = { ...blob, recovery: blob.recovery.filter((_, i) => i !== idx) };
      }
    }
  }
  if (!next) return { ok: false };

  const updated = await db
    .update(users)
    .set({ twoFactorSecret: pack(next) })
    .where(and(eq(users.id, userId), eq(users.twoFactorSecret, user.twoFactorSecret)))
    .returning({ id: users.id });
  return updated.length ? { ok: true, method } : { ok: false };
}

/** Turns two-factor on with a freshly verified secret. Returns the one-time recovery codes. */
export async function enableTwoFactor(userId: string, secret: string, firstStep: number): Promise<string[]> {
  const codes = generateRecoveryCodes();
  const blob: Blob = { v: 1, secret, lastStep: firstStep, recovery: codes.map((c) => hashRecoveryCode(normalizeRecoveryCode(c)!)) };
  await db.update(users).set({ twoFactorEnabled: true, twoFactorSecret: pack(blob) }).where(eq(users.id, userId));
  return codes;
}

export async function regenerateRecoveryCodes(userId: string): Promise<string[] | null> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  const blob = user?.twoFactorEnabled ? unpack(user.twoFactorSecret) : null;
  if (!user || !blob) return null;
  const codes = generateRecoveryCodes();
  await db
    .update(users)
    .set({ twoFactorSecret: pack({ ...blob, recovery: codes.map((c) => hashRecoveryCode(normalizeRecoveryCode(c)!)) }) })
    .where(eq(users.id, userId));
  return codes;
}

export async function disableTwoFactor(userId: string): Promise<void> {
  await db.update(users).set({ twoFactorEnabled: false, twoFactorSecret: null }).where(eq(users.id, userId));
}

/* ---- enrollment hand-off: the pending secret travels in a signed token, so setup needs no storage ---- */

const SETUP_TTL_MS = 15 * 60_000;

function sign(payload: string): string {
  return createHmac("sha256", env.JWT_SIGNING_SECRET).update(`2fa-setup|${payload}`).digest("base64url");
}

export function createSetupToken(userId: string, secret: string, nowMs: number = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ u: userId, s: secret, e: nowMs + SETUP_TTL_MS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readSetupToken(token: string, userId: string, nowMs: number = Date.now()): string | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { u: string; s: string; e: number };
    return data.u === userId && data.e > nowMs && typeof data.s === "string" ? data.s : null;
  } catch {
    return null;
  }
}
