import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth/options";
import { issueMobileToken } from "@/lib/auth/mobile-token";
import { clientIp } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(255),
  password: z.string().min(1, "Enter your password.").max(128),
});

type AuthorizedUser = { id: string; email: string; accountType: "CONSUMER" | "BUSINESS" };

/**
 * The credentials provider's authorize() is reused as-is: rate limiting, lockout, suspended-account
 * checks, 2FA and audit logging all run through the same code as the web sign-in.
 */
function credentialsAuthorize(): (
  credentials: Record<string, string | undefined>,
  req: { headers: Record<string, string> }
) => Promise<AuthorizedUser | null> {
  const provider = authOptions.providers[0] as unknown as {
    authorize: (credentials: Record<string, string | undefined>, req: { headers: Record<string, string> }) => Promise<AuthorizedUser | null>;
  };
  return provider.authorize;
}

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  console.log("[debug-login] route parsed lengths:", parsed.data.email.length, parsed.data.password.length);
  let user: AuthorizedUser | null;
  try {
    user = await credentialsAuthorize()(
      { email: parsed.data.email, password: parsed.data.password },
      { headers: { "x-forwarded-for": clientIp(req) } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.startsWith("Too many")) return NextResponse.json({ error: message }, { status: 429 });
    if (message) return NextResponse.json({ error: message }, { status: 403 });
    console.error("[mobile-login] unexpected error", err);
    return NextResponse.json({ error: "We couldn't sign you in right now. Please try again." }, { status: 500 });
  }

  console.log("[debug-login] route got user:", !!user);
  if (!user) {
    return NextResponse.json({ error: "That email or password isn't right." }, { status: 401 });
  }

  const authAt = Math.floor(Date.now() / 1000);
  const { token, expiresAt } = await issueMobileToken({
    userId: user.id,
    email: user.email,
    accountType: user.accountType,
    authAt,
  });
  return NextResponse.json({ token, expiresAt, user: { id: user.id, email: user.email, accountType: user.accountType } });
}
