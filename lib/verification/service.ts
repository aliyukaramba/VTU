import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs, users } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { recordAuditLog } from "@/lib/security/audit";
import { normalizeNigerianPhone } from "@/lib/security/phone";
import { notifyUser } from "@/lib/notifications/service";
import { HttpError } from "@/lib/http/user-route";
import { currentCode, isValidCode, type VerificationChannel } from "./code";
import { DeliveryFailedError, DeliveryNotConfiguredError, sendEmailCode, sendSmsCode } from "./delivery";

const RESEND_COOLDOWN_SECONDS = 60;
const MAX_CODES_PER_HOUR = 5;
const MAX_WRONG_TRIES = 5;
const WRONG_TRY_WINDOW_MS = 15 * 60_000;

const label = (c: VerificationChannel) => (c === "EMAIL" ? "email address" : "phone number");

export function maskEmail(email: string): string {
  const [name = "", domain = ""] = email.split("@");
  return `${name.slice(0, 1)}${"*".repeat(Math.max(2, Math.min(name.length - 1, 6)))}@${domain}`;
}

export function maskPhone(e164: string): string {
  return `${e164.slice(0, 4)}${"*".repeat(Math.max(0, e164.length - 8))}${e164.slice(-4)}`;
}

function eventsSince(userId: string, action: string, channel: VerificationChannel, since: Date) {
  return db
    .select({ createdAt: auditLogs.createdAt })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.action, action),
        eq(auditLogs.entity, "user"),
        eq(auditLogs.entityId, userId),
        gte(auditLogs.createdAt, since),
        sql`${auditLogs.metadata}->>'channel' = ${channel}`
      )
    )
    .orderBy(desc(auditLogs.createdAt));
}

async function loadTarget(userId: string, channel: VerificationChannel) {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) throw new HttpError("We couldn't find your account. Please sign in again.", 401);
  const target = channel === "EMAIL" ? user.email : user.phoneNumber;
  if (!target) throw new HttpError("Add a phone number to your profile first.", 422);
  const verifiedAt = channel === "EMAIL" ? user.emailVerifiedAt : user.phoneVerifiedAt;
  return { user, target, verifiedAt };
}

export async function sendVerificationCode(userId: string, channel: VerificationChannel, ip?: string, firstName?: string | null) {
  const { target, verifiedAt } = await loadTarget(userId, channel);
  if (verifiedAt) throw new HttpError(`Your ${label(channel)} is already verified.`, 409);

  const recent = await eventsSince(userId, "VERIFICATION_CODE_SENT", channel, new Date(Date.now() - 60 * 60_000));
  const last = recent[0];
  if (last) {
    const waited = Math.floor((Date.now() - new Date(last.createdAt).getTime()) / 1000);
    if (waited < RESEND_COOLDOWN_SECONDS) {
      const wait = RESEND_COOLDOWN_SECONDS - waited;
      throw new HttpError(`A code was just sent. You can ask for another in ${wait} second${wait === 1 ? "" : "s"}.`, 429, { retryAfterSeconds: wait });
    }
  }
  if (recent.length >= MAX_CODES_PER_HOUR) {
    throw new HttpError("You've asked for several codes in the last hour. Please wait a while, then try again.", 429);
  }

  const code = currentCode({ secret: env.JWT_SIGNING_SECRET, userId, channel, target });
  try {
    if (channel === "EMAIL") await sendEmailCode(target, code, firstName);
    else await sendSmsCode(target, code);
  } catch (err) {
    if (err instanceof DeliveryNotConfiguredError) {
      console.error(
        `[verification] ${channel} delivery is not configured. Set ${channel === "EMAIL" ? "RESEND_API_KEY and EMAIL_FROM" : "SMS_PROVIDER_API_KEY and SMS_SENDER_ID"}.`
      );
      throw new HttpError("We can't send verification codes right now. Please try again later.", 503);
    }
    if (err instanceof DeliveryFailedError) {
      console.error(`[verification] ${channel} delivery failed`, err.message);
      throw new HttpError(`We couldn't send the code. Check that your ${label(channel)} is right, then try again in a minute.`, 502);
    }
    throw err;
  }

  await recordAuditLog({
    actor: `USER:${userId}`,
    action: "VERIFICATION_CODE_SENT",
    entity: "user",
    entityId: userId,
    ipAddress: ip,
    metadata: { channel },
  });

  return { sentTo: channel === "EMAIL" ? maskEmail(target) : maskPhone(target), retryAfterSeconds: RESEND_COOLDOWN_SECONDS };
}

export async function confirmVerificationCode(userId: string, channel: VerificationChannel, submitted: string, ip?: string) {
  const { user, target, verifiedAt } = await loadTarget(userId, channel);
  if (verifiedAt) throw new HttpError(`Your ${label(channel)} is already verified.`, 409);

  const wrong = await eventsSince(userId, "VERIFICATION_FAILED", channel, new Date(Date.now() - WRONG_TRY_WINDOW_MS));
  if (wrong.length >= MAX_WRONG_TRIES) {
    throw new HttpError("Too many incorrect codes. Please wait about 15 minutes, then ask for a new code.", 429);
  }

  if (!isValidCode({ secret: env.JWT_SIGNING_SECRET, userId, channel, target }, submitted)) {
    await recordAuditLog({
      actor: `USER:${userId}`,
      action: "VERIFICATION_FAILED",
      entity: "user",
      entityId: userId,
      ipAddress: ip,
      metadata: { channel },
    });
    const left = MAX_WRONG_TRIES - wrong.length - 1;
    throw new HttpError(
      left > 0
        ? `That code isn't right, or it has expired. Check it and try again (${left} ${left === 1 ? "try" : "tries"} left), or ask for a new one.`
        : "That code isn't right. You've used all your tries, so please wait about 15 minutes and ask for a new code.",
      422
    );
  }

  const now = new Date();
  const activate = channel === "EMAIL" && user.status === "PENDING_VERIFICATION";
  await db
    .update(users)
    .set({
      ...(channel === "EMAIL" ? { emailVerifiedAt: now } : { phoneVerifiedAt: now }),
      ...(activate ? { status: "ACTIVE" as const } : {}),
    })
    .where(eq(users.id, userId));

  await recordAuditLog({
    actor: `USER:${userId}`,
    action: channel === "EMAIL" ? "EMAIL_VERIFIED" : "PHONE_VERIFIED",
    entity: "user",
    entityId: userId,
    ipAddress: ip,
    metadata: { channel, activated: activate },
  });
  await notifyUser(userId, channel === "EMAIL" ? "Email verified" : "Phone number verified", `Your ${label(channel)} is now verified.`);

  return { verified: true, status: activate ? "ACTIVE" : user.status };
}

/** A typo at signup shouldn't lock someone out of verifying, so an UNVERIFIED number can be corrected. */
export async function changeUnverifiedPhone(userId: string, rawPhone: string) {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) throw new HttpError("We couldn't find your account. Please sign in again.", 401);
  if (user.phoneVerifiedAt) {
    throw new HttpError("Your phone number is already verified. To change it, please contact support.", 409);
  }

  const phone = normalizeNigerianPhone(rawPhone);
  if (!phone) throw new HttpError("That phone number doesn't look right. Use a Nigerian number like 08012345678.", 422);
  if (phone === user.phoneNumber) return { phoneNumber: phone };

  const taken = await db.query.users.findFirst({ where: eq(users.phoneNumber, phone) });
  if (taken) throw new HttpError("We couldn't use that number. Check it, or try a different one.", 409);

  await db.update(users).set({ phoneNumber: phone, phoneVerifiedAt: null }).where(eq(users.id, userId));
  await recordAuditLog({ actor: `USER:${userId}`, action: "PHONE_CHANGED", entity: "user", entityId: userId });
  return { phoneNumber: phone };
}
