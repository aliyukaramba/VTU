import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { identifierLookup } from "@/lib/auth/options";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { clientIp } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

const schema = z.object({ identifier: z.string().trim().min(3).max(255) });

/**
 * Tells the sign-in page whether an account has two-factor on, so the code field can show before the password is sent.
 * Unknown accounts get the same answer as accounts without 2FA. Limited per IP and per identifier.
 */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  const identifier = parsed.data.identifier;
  const [byIp, byIdentifier] = await Promise.all([
    checkRateLimit(`2fa-status:ip:${clientIp(req)}`, 30, 5 * 60),
    checkRateLimit(`2fa-status:id:${identifier.toLowerCase()}`, 10, 5 * 60),
  ]);
  if (!byIp.allowed || !byIdentifier.allowed) {
    return NextResponse.json({ error: "Too many attempts. Try again in a few minutes." }, { status: 429 });
  }

  const lookup = identifierLookup(identifier);
  const user = lookup ? await db.query.users.findFirst({ where: lookup.where, columns: { twoFactorEnabled: true } }) : undefined;
  return NextResponse.json({ twoFactorRequired: Boolean(user?.twoFactorEnabled) });
}
