import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, userRoute } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";
import { requireCurrentPassword } from "@/lib/auth/reauth";
import { authenticatorIssuer, createSetupToken, getTwoFactorStatus } from "@/lib/security/two-factor";
import { formatSecret, generateSecret, otpauthUrl } from "@/lib/security/totp";
import { qrPngDataUrl } from "@/lib/security/qr";

export const dynamic = "force-dynamic";

const schema = z.object({ password: z.string().min(1, "Enter your password to continue.") });

/** Step 1: prove it's really you, then get a secret to add to an authenticator app. Nothing is saved yet. */
export const POST = userRoute(async (req, session) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  const user = await requireCurrentPassword(session.user.id, parsed.data.password, "2fa-setup");
  if ((await getTwoFactorStatus(user.id)).enabled) throw new HttpError("Two-factor sign-in is already on for your account.", 409);

  const secret = generateSecret();
  const url = otpauthUrl({ issuer: authenticatorIssuer(), account: user.email, secret });

  // The QR is a convenience for people on a computer. If drawing it ever failed, the typed key
  // and the tap-to-add link still work, so setup must not fail with it.
  const qrDataUrl = await qrPngDataUrl(url).catch((err) => {
    console.error("[two-factor] could not draw the QR code", err);
    return null;
  });

  return NextResponse.json({
    secret,
    secretDisplay: formatSecret(secret),
    otpauthUrl: url,
    qrDataUrl,
    setupToken: createSetupToken(user.id, secret),
  });
}, "two-factor-setup");
