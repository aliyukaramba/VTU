import { headers } from "next/headers";
import { getServerSession, type Session } from "next-auth";
import { authOptions } from "@/lib/auth/options";
import { verifyMobileToken } from "@/lib/auth/mobile-token";

export async function getCurrentSession() {
  return getServerSession(authOptions);
}

export class UnauthenticatedError extends Error {
  constructor(message = "You must be signed in to do this") {
    super(message);
    this.name = "UnauthenticatedError";
  }
}

/**
 * Reads `Authorization: Bearer <token>` from the current request, if there is one.
 * Returns null when no header is present or the token is invalid. In that case
 * the caller falls back to the cookie session, so browser behaviour is unchanged.
 */
async function sessionFromBearer(): Promise<Session | null> {
  let authorization: string | null = null;
  try {
    authorization = (await headers()).get("authorization");
  } catch {
    // Called outside a request scope (e.g. a background job). No bearer token is possible there.
    return null;
  }
  if (!authorization?.startsWith("Bearer ")) return null;

  const claims = await verifyMobileToken(authorization.slice(7).trim());
  if (!claims) return null;

  return {
    user: { id: claims.userId, email: claims.email, accountType: claims.accountType },
    expires: new Date(claims.authAt * 1000 + 7 * 24 * 60 * 60 * 1000).toISOString(),
  } as Session;
}

/**
 * Use at the top of any Route Handler / Server Action that requires a
 * signed-in user. Throws rather than returning null so call sites can't
 * accidentally fall through and act as an anonymous user.
 *
 * Accepts either the browser session cookie or a mobile bearer token.
 */
export async function requireSession() {
  const bearer = await sessionFromBearer();
  if (bearer?.user?.id) return bearer;

  const session = await getCurrentSession();
  if (!session?.user?.id) {
    throw new UnauthenticatedError();
  }
  return session;
}
