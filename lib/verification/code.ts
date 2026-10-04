import { createHmac, timingSafeEqual } from "crypto";

/**
 * Verification codes are derived, not stored: HMAC(secret, user|channel|target|time-window),
 * reduced to six digits. That keeps verification working without a new
 * database table, while still binding each code to ONE user, ONE channel and
 * ONE email/phone value (change the number and every old code stops working).
 *
 * A code is valid for the window it was issued in and the one before it, so a
 * customer has between 5 and 10 minutes. Guessing is bounded separately: the
 * service locks a user out after a few wrong tries (counted in the audit log,
 * which every server instance shares).
 */
export const WINDOW_MS = 5 * 60_000;

export type VerificationChannel = "EMAIL" | "PHONE";
/** What a code is for. Codes for one purpose never validate for another. */
export type CodePurpose = VerificationChannel | "PASSWORD_RESET";

interface CodeInput {
  secret: string;
  userId: string;
  channel: CodePurpose;
  target: string; // the email address or E.164 phone the code is for
}

function codeForWindow(input: CodeInput, window: number): string {
  const digest = createHmac("sha256", input.secret)
    .update(`verify|${input.userId}|${input.channel}|${input.target.trim().toLowerCase()}|${window}`)
    .digest();
  return String(digest.readUInt32BE(0) % 1_000_000).padStart(6, "0");
}

export function currentCode(input: CodeInput, now: number = Date.now()): string {
  return codeForWindow(input, Math.floor(now / WINDOW_MS));
}

export function isValidCode(input: CodeInput, submitted: string, now: number = Date.now()): boolean {
  const cleaned = submitted.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleaned)) return false;
  const window = Math.floor(now / WINDOW_MS);
  const candidate = Buffer.from(cleaned);
  // Check both windows without short-circuiting, so timing does not reveal which one matched.
  const results = [window, window - 1].map((w) => {
    const expected = Buffer.from(codeForWindow(input, w));
    return timingSafeEqual(candidate, expected);
  });
  return results.some(Boolean);
}
