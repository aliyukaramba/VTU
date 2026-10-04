import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { clientIp, HttpError, userRoute } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";
import { recordAuditLog } from "@/lib/security/audit";
import { notifyUser } from "@/lib/notifications/service";
import { enableTwoFactor, getTwoFactorStatus, readSetupToken } from "@/lib/security/two-factor";
import { verifyTotp } from "@/lib/security/totp";

export const dynamic = "force-dynamic";

const schema = z.object({
  setupToken: z.string().min(1, "Start again from the beginning."),
  code: z.string().trim().min(1, "Enter the 6-digit code from your authenticator app.").max(12, "That code is too long. It should be 6 digits."),
});

/** Step 2: the person types the code their app shows; only then is two-factor switched on. */
export const POST = userRoute(async (req, session) => {
  const rate = await checkRateLimit(`2fa-enable:${session.user.id}`, 10, 600);
  if (!rate.allowed) throw new HttpError("Too many attempts. Please wait a few minutes and try again.", 429);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  if ((await getTwoFactorStatus(session.user.id)).enabled) throw new HttpError("Two-factor sign-in is already on for your account.", 409);

  const secret = readSetupToken(parsed.data.setupToken, session.user.id);
  if (!secret) throw new HttpError("That setup has expired. Start again to get a fresh code.", 422);

  const step = verifyTotp(secret, parsed.data.code);
  if (step === null) {
    throw new HttpError("That code isn't right, or it has expired. Wait for your app to show a new one and try again.", 422);
  }

  const recoveryCodes = await enableTwoFactor(session.user.id, secret, step);
  await recordAuditLog({ actor: `USER:${session.user.id}`, action: "TWO_FACTOR_ENABLED", entity: "user", entityId: session.user.id, ipAddress: clientIp(req) });
  await notifyUser(session.user.id, "Two-factor sign-in is on", "From now on you'll need a code from your authenticator app to sign in.");

  return NextResponse.json({ ok: true, recoveryCodes });
}, "two-factor-enable");
