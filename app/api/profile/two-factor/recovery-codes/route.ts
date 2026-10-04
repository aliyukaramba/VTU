import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { requireCurrentPassword } from "@/lib/auth/reauth";
import { clientIp, HttpError, userRoute } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";
import { recordAuditLog } from "@/lib/security/audit";
import { countRecentAudit } from "@/lib/security/audit-query";
import { regenerateRecoveryCodes, verifySecondFactor } from "@/lib/security/two-factor";

export const dynamic = "force-dynamic";

const schema = z.object({
  password: z.string().min(1, "Enter your password to continue."),
  code: z.string().trim().min(1, "Enter a code from your authenticator app.").max(20, "That code is too long."),
});

/** Replaces all recovery codes with a fresh set (the old ones stop working). */
export const POST = userRoute(async (req, session) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);
  const userId = session.user.id;

  const user = await requireCurrentPassword(userId, parsed.data.password, "2fa-recovery");
  if (!user.twoFactorEnabled) throw new HttpError("Turn on two-factor sign-in first.", 409);

  const rate = await checkRateLimit(`2fa-recovery:${userId}`, 10, 600);
  const failures = await countRecentAudit({ action: "TWO_FACTOR_DISABLE_FAILED", entityId: userId, since: new Date(Date.now() - 15 * 60_000) });
  if (!rate.allowed || failures >= 5) throw new HttpError("Too many incorrect codes. Please wait about 15 minutes and try again.", 429);

  const second = await verifySecondFactor(userId, parsed.data.code);
  if (!second.ok) {
    await recordAuditLog({ actor: `USER:${userId}`, action: "TWO_FACTOR_DISABLE_FAILED", entity: "user", entityId: userId, ipAddress: clientIp(req) });
    throw new HttpError("That code isn't right, or it has expired. Try a fresh code.", 422);
  }

  const codes = await regenerateRecoveryCodes(userId);
  if (!codes) throw new HttpError("We couldn't make new recovery codes. Please try again.", 409);
  await recordAuditLog({ actor: `USER:${userId}`, action: "RECOVERY_CODES_REGENERATED", entity: "user", entityId: userId, ipAddress: clientIp(req) });
  return NextResponse.json({ ok: true, recoveryCodes: codes });
}, "two-factor-recovery");
