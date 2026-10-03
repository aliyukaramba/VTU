import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { HttpError, userRoute } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";
import { changeUnverifiedPhone } from "@/lib/verification/service";

export const dynamic = "force-dynamic";

const schema = z.object({ phoneNumber: z.string().trim().min(1, "Enter your phone number.").max(20, "That phone number is too long.") });

export const PATCH = userRoute(async (req, session) => {
  const rate = await checkRateLimit(`phone-change:${session.user.id}`, 5, 600);
  if (!rate.allowed) throw new HttpError("Too many attempts. Please wait a few minutes and try again.", 429);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  const result = await changeUnverifiedPhone(session.user.id, parsed.data.phoneNumber);
  return NextResponse.json({ ok: true, phoneNumber: result.phoneNumber });
}, "profile-phone");
