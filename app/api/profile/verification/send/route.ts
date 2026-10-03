import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { clientIp, userRoute } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";
import { sendVerificationCode } from "@/lib/verification/service";

export const dynamic = "force-dynamic";

const schema = z.object({ channel: z.enum(["EMAIL", "PHONE"], { errorMap: () => ({ message: "Choose whether to verify your email or your phone." }) }) });

export const POST = userRoute(async (req, session) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  const profile = await db.query.profiles.findFirst({ where: eq(profiles.userId, session.user.id) });
  const result = await sendVerificationCode(session.user.id, parsed.data.channel, clientIp(req), profile?.firstName);
  return NextResponse.json({ ok: true, ...result });
}, "verification-send");
