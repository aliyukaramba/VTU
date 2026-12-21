import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeCredentials } from "@/lib/auth/options";
import { issueMobileToken } from "@/lib/auth/mobile-token";
import { clientIp } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

// "identifier" is an email or phone number. "email" is still accepted for app builds that predate phone login.
const schema = z
  .object({
    identifier: z.string().trim().min(3).max(255).optional(),
    email: z.string().trim().max(255).optional(),
    password: z.string().min(1, "Enter your password.").max(128),
    totp: z.string().trim().max(16).optional(),
  })
  .refine((d) => Boolean(d.identifier ?? d.email), { message: "Enter your email or phone number.", path: ["identifier"] });

const TWO_FACTOR_MESSAGES: Record<string, string> = {
  TWO_FACTOR_REQUIRED: "Enter the 6-digit code from your authenticator app to continue.",
  TWO_FACTOR_INVALID: "That code isn't right. Try again.",
};

type AuthorizedUser = { id: string; email: string; accountType: "CONSUMER" | "BUSINESS" };

/**
 * The credentials provider's authorize() is reused as-is: rate limiting, lockout, suspended-account
 * checks, 2FA and audit logging all run through the same code as the web sign-in.
 */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  let user: AuthorizedUser | null;
  try {
    user = await authorizeCredentials(
      { identifier: parsed.data.identifier ?? parsed.data.email, password: parsed.data.password, totp: parsed.data.totp },
      { headers: { "x-forwarded-for": clientIp(req) } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.startsWith("Too many")) return NextResponse.json({ error: message }, { status: 429 });
    if (message in TWO_FACTOR_MESSAGES) {
      return NextResponse.json({ error: TWO_FACTOR_MESSAGES[message], code: message }, { status: 401 });
    }
    if (message) return NextResponse.json({ error: message }, { status: 403 });
    console.error("[mobile-login] unexpected error", err);
    return NextResponse.json({ error: "We couldn't sign you in right now. Please try again." }, { status: 500 });
  }

  if (!user) {
    return NextResponse.json({ error: "That email or phone number and password isn't right." }, { status: 401 });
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
