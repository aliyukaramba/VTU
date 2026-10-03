import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, userRoute } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";
import { confirmVerificationCode } from "@/lib/verification/service";

export const dynamic = "force-dynamic";

const schema = z.object({
  channel: z.enum(["EMAIL", "PHONE"], { errorMap: () => ({ message: "Choose whether to verify your email or your phone." }) }),
  code: z.string().trim().min(1, "Enter the 6-digit code we sent you.").max(12, "That code is too long. It should be 6 digits."),
});

export const POST = userRoute(async (req, session) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  const result = await confirmVerificationCode(session.user.id, parsed.data.channel, parsed.data.code, clientIp(req));
  return NextResponse.json({ ok: true, ...result });
}, "verification-confirm");
