import { NextResponse } from "next/server";
import { issueMobileToken, ABSOLUTE_MAX_AGE_SECONDS, verifyMobileToken } from "@/lib/auth/mobile-token";

export const dynamic = "force-dynamic";

/**
 * Exchanges a still-valid bearer token for a fresh one with a new 7-day window.
 * Refresh is refused once the ORIGINAL sign-in is 30 days old, which forces a password
 * (and 2FA) sign-in periodically even for an active device.
 */
export async function POST(req: Request) {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const claims = await verifyMobileToken(header.slice(7).trim());
  if (!claims) {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (nowSeconds - claims.authAt > ABSOLUTE_MAX_AGE_SECONDS) {
    return NextResponse.json({ error: "For your security, please sign in again.", code: "REAUTH_REQUIRED" }, { status: 401 });
  }

  const { token, expiresAt } = await issueMobileToken(claims);
  return NextResponse.json({ token, expiresAt });
}
