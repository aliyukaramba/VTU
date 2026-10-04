import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, HttpError } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";
import { GENERIC_ERROR } from "@/lib/errors/friendly";
import { resetPassword } from "@/lib/auth/password-reset";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(255, "That email address is too long."),
  code: z.string().trim().min(1, "Enter the 6-digit code we emailed you.").max(12, "That code is too long. It should be 6 digits."),
  newPassword: z.string().min(1, "Choose a new password.").max(128, "Keep your password under 128 characters."),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  try {
    await resetPassword({ ...parsed.data, ip: clientIp(req) });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[reset-password] unexpected error", err);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
