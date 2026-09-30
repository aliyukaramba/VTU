import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/options";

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
 * Use at the top of any Route Handler / Server Action that requires a
 * signed-in user. Throws rather than returning null so call sites can't
 * accidentally fall through and act as an anonymous user.
 */
export async function requireSession() {
  const session = await getCurrentSession();
  if (!session?.user?.id) {
    throw new UnauthenticatedError();
  }
  return session;
}
