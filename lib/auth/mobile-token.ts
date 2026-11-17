import { encode, decode } from "next-auth/jwt";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { env } from "@/lib/env";

/**
 * Bearer tokens for the native mobile app. They use the SAME JWT format and
 * signing secret as the NextAuth web session cookie, so requireSession() can
 * verify either one. The only difference is where the token travels.
 *
 * Lifetimes:
 *   - each token is valid for TOKEN_MAX_AGE_SECONDS (7 days, matching the web session);
 *   - refresh is allowed only within ABSOLUTE_MAX_AGE_SECONDS of the original sign-in
 *     (30 days), so a stolen token cannot be kept alive indefinitely by refreshing.
 */
export const TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
export const ABSOLUTE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export type MobileTokenClaims = {
  userId: string;
  email: string;
  accountType: "CONSUMER" | "BUSINESS";
  /** Unix seconds of the original interactive sign-in. Carried through refreshes. */
  authAt: number;
};

export async function issueMobileToken(claims: MobileTokenClaims): Promise<{ token: string; expiresAt: string }> {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const token = await encode({
    token: {
      sub: claims.userId,
      userId: claims.userId,
      email: claims.email,
      accountType: claims.accountType,
      authAt: claims.authAt,
    },
    secret: env.NEXTAUTH_SECRET,
    maxAge: TOKEN_MAX_AGE_SECONDS,
  });
  return { token, expiresAt: new Date((nowSeconds + TOKEN_MAX_AGE_SECONDS) * 1000).toISOString() };
}

/**
 * Verifies a bearer token's signature and expiry, then checks the account is
 * still allowed to use the app. Returns null for any invalid token; never throws.
 */
export async function verifyMobileToken(token: string): Promise<MobileTokenClaims | null> {
  let payload: Record<string, unknown> | null = null;
  try {
    payload = (await decode({ token, secret: env.NEXTAUTH_SECRET })) as Record<string, unknown> | null;
  } catch {
    return null;
  }
  if (!payload) return null;

  const userId = typeof payload.userId === "string" ? payload.userId : null;
  const email = typeof payload.email === "string" ? payload.email : null;
  const accountType = payload.accountType === "BUSINESS" ? "BUSINESS" : "CONSUMER";
  const authAt = typeof payload.authAt === "number" ? payload.authAt : null;
  if (!userId || !email || authAt === null) return null;

  // Suspended or deactivated accounts lose access immediately, not at token expiry.
  // The web cookie path does not do this check; mobile tokens are long-lived enough
  // that it matters.
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user || user.status === "SUSPENDED" || user.status === "DEACTIVATED") return null;

  return { userId, email, accountType, authAt };
}
