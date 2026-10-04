import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, HttpError } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";
import { GENERIC_ERROR } from "@/lib/errors/friendly";
import { FORGOT_ACCEPTED_MESSAGE, requestPasswordReset } from "@/lib/auth/password-reset";

export const dynamic = "force-dynamic";

const schema = z.object({ email: z.string().trim().email("Enter a valid email address.").max(255, "That email address is too long.") });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  try {
    await requestPasswordReset(parsed.data.email, clientIp(req));
    return NextResponse.json({ ok: true, message: FORGOT_ACCEPTED_MESSAGE });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[forgot-password] unexpected error", err);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
