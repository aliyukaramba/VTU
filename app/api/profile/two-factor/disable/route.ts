import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { requireCurrentPassword } from "@/lib/auth/reauth";
import { getPlatformPermissionKeys } from "@/lib/auth/rbac";
import { clientIp, HttpError, userRoute } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";
import { recordAuditLog } from "@/lib/security/audit";
import { countRecentAudit } from "@/lib/security/audit-query";
import { notifyUser } from "@/lib/notifications/service";
import { disableTwoFactor, verifySecondFactor } from "@/lib/security/two-factor";

export const dynamic = "force-dynamic";

const schema = z.object({
  password: z.string().min(1, "Enter your password to continue."),
  code: z.string().trim().min(1, "Enter a code from your authenticator app, or a recovery code.").max(20, "That code is too long."),
});

export const POST = userRoute(async (req, session) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);
  const userId = session.user.id;

  const user = await requireCurrentPassword(userId, parsed.data.password, "2fa-disable");
  if (!user.twoFactorEnabled) throw new HttpError("Two-factor sign-in is already off.", 409);

  // If the business requires staff to use it, staff can't switch it off.
  if (env.REQUIRE_ADMIN_2FA && (await getPlatformPermissionKeys(userId)).length > 0) {
    throw new HttpError("Staff accounts must keep two-factor sign-in on.", 403);
  }

  const rate = await checkRateLimit(`2fa-disable:${userId}`, 10, 600);
  const failures = await countRecentAudit({ action: "TWO_FACTOR_DISABLE_FAILED", entityId: userId, since: new Date(Date.now() - 15 * 60_000) });
  if (!rate.allowed || failures >= 5) throw new HttpError("Too many incorrect codes. Please wait about 15 minutes and try again.", 429);

  const second = await verifySecondFactor(userId, parsed.data.code);
  if (!second.ok) {
    await recordAuditLog({ actor: `USER:${userId}`, action: "TWO_FACTOR_DISABLE_FAILED", entity: "user", entityId: userId, ipAddress: clientIp(req) });
    throw new HttpError("That code isn't right, or it has expired. Try a fresh code or a recovery code.", 422);
  }

  await disableTwoFactor(userId);
  await recordAuditLog({ actor: `USER:${userId}`, action: "TWO_FACTOR_DISABLED", entity: "user", entityId: userId, ipAddress: clientIp(req) });
  await notifyUser(userId, "Two-factor sign-in is off", "Two-factor sign-in was turned off. If this wasn't you, change your password and contact support right away.");
  return NextResponse.json({ ok: true });
}, "two-factor-disable");
