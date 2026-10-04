import { createHash } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles, users } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { hashPassword, isPasswordStrongEnough } from "@/lib/auth/password";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { recordAuditLog } from "@/lib/security/audit";
import { countRecentAudit } from "@/lib/security/audit-query";
import { notifyUser } from "@/lib/notifications/service";
import { HttpError } from "@/lib/http/user-route";
import { currentCode, isValidCode } from "@/lib/verification/code";
import { DeliveryFailedError, DeliveryNotConfiguredError, emailDeliveryAvailable, sendPasswordResetEmail } from "@/lib/verification/delivery";

const COOLDOWN_MS = 60_000;
const MAX_CODES_PER_HOUR = 5;
const MAX_WRONG_TRIES = 5;
const WRONG_TRY_WINDOW_MS = 15 * 60_000;

/** The same answer whether or not the email has an account, so this form can't be used to find out who is registered. */
export const FORGOT_ACCEPTED_MESSAGE = "If there's an account for that email, we've sent a 6-digit code to it. It works for a few minutes.";
export const BAD_CODE_MESSAGE = "That code isn't right, or it has expired. Check it and try again, or ask for a new one.";

/**
 * Binds a reset code to the account's CURRENT password. The moment the password
 * changes (including by using this very code), the fingerprint changes and every
 * code issued before it stops working, so a code can only ever be used once.
 */
export function resetCodeTarget(email: string, passwordHash: string): string {
  const fingerprint = createHash("sha256").update(passwordHash).digest("hex").slice(0, 16);
  return `${email.trim().toLowerCase()}|${fingerprint}`;
}

function codeInput(userId: string, email: string, passwordHash: string) {
  return { secret: env.JWT_SIGNING_SECRET, userId, channel: "PASSWORD_RESET" as const, target: resetCodeTarget(email, passwordHash) };
}

export async function requestPasswordReset(rawEmail: string, ip: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase();

  // Limits apply to everyone alike (existing account or not), so they leak nothing.
  const [byIp, byEmail] = await Promise.all([
    checkRateLimit(`pwreset-req:ip:${ip}`, 10, 3600),
    checkRateLimit(`pwreset-req:email:${email}`, 5, 3600),
  ]);
  if (!byIp.allowed || !byEmail.allowed) {
    throw new HttpError("You've asked for several codes. Please wait a while, then try again.", 429);
  }

  // A server that can't send email is a server problem, not something about this person's account.
  if (!emailDeliveryAvailable()) {
    console.error("[password-reset] email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM.");
    throw new HttpError("We can't send reset codes right now. Please try again later, or contact support.", 503);
  }

  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user || user.status === "SUSPENDED" || user.status === "DEACTIVATED") return; // silently: same response either way

  const sentLastHour = await countRecentAudit({ action: "PASSWORD_RESET_CODE_SENT", entityId: user.id, since: new Date(Date.now() - 3600_000) });
  const sentLastMinute = await countRecentAudit({ action: "PASSWORD_RESET_CODE_SENT", entityId: user.id, since: new Date(Date.now() - COOLDOWN_MS) });
  if (sentLastMinute > 0 || sentLastHour >= MAX_CODES_PER_HOUR) return;

  const profile = await db.query.profiles.findFirst({ where: eq(profiles.userId, user.id) });
  const code = currentCode(codeInput(user.id, user.email, user.passwordHash));
  try {
    await sendPasswordResetEmail(user.email, code, profile?.firstName);
  } catch (err) {
    if (err instanceof DeliveryNotConfiguredError || err instanceof DeliveryFailedError) {
      console.error("[password-reset] could not send the email", err.message);
      return; // still the same generic answer; the person can retry in a minute
    }
    throw err;
  }
  await recordAuditLog({ actor: "SYSTEM", action: "PASSWORD_RESET_CODE_SENT", entity: "user", entityId: user.id, ipAddress: ip });
}

export async function resetPassword(params: { email: string; code: string; newPassword: string; ip: string }): Promise<void> {
  const email = params.email.trim().toLowerCase();

  const [byIp, byEmail] = await Promise.all([
    checkRateLimit(`pwreset-confirm:ip:${params.ip}`, 20, 900),
    checkRateLimit(`pwreset-confirm:email:${email}`, 10, 900),
  ]);
  if (!byIp.allowed || !byEmail.allowed) throw new HttpError("Too many attempts. Please wait a few minutes and try again.", 429);

  if (!isPasswordStrongEnough(params.newPassword)) {
    throw new HttpError("Choose a password with at least 10 characters, including a letter and a number.", 422);
  }

  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user || user.status === "SUSPENDED" || user.status === "DEACTIVATED") throw new HttpError(BAD_CODE_MESSAGE, 422);

  const wrongRecently = await countRecentAudit({ action: "PASSWORD_RESET_FAILED", entityId: user.id, since: new Date(Date.now() - WRONG_TRY_WINDOW_MS) });
  if (wrongRecently >= MAX_WRONG_TRIES) {
    throw new HttpError("Too many incorrect codes. Please wait about 15 minutes, then ask for a new code.", 429);
  }

  if (!isValidCode(codeInput(user.id, user.email, user.passwordHash), params.code)) {
    await recordAuditLog({ actor: "SYSTEM", action: "PASSWORD_RESET_FAILED", entity: "user", entityId: user.id, ipAddress: params.ip });
    throw new HttpError(BAD_CODE_MESSAGE, 422);
  }

  // Receiving the code at this address also proves they control the inbox.
  const now = new Date();
  await db
    .update(users)
    .set({
      passwordHash: await hashPassword(params.newPassword),
      emailVerifiedAt: user.emailVerifiedAt ?? now,
      ...(user.status === "PENDING_VERIFICATION" ? { status: "ACTIVE" as const } : {}),
    })
    .where(eq(users.id, user.id));

  await recordAuditLog({ actor: `USER:${user.id}`, action: "PASSWORD_RESET", entity: "user", entityId: user.id, ipAddress: params.ip });
  await notifyUser(user.id, "Password changed", "Your password was reset. If this wasn't you, contact support right away.");
}
