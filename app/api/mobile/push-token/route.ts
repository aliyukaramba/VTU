import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { pushTokens } from "@/lib/db/schema";
import { userRoute } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  token: z
    .string()
    .trim()
    .max(300)
    .regex(/^Expo(nent)?PushToken\[.+\]$/, "That is not an Expo push token."),
  platform: z.enum(["ios", "android"]),
});

const removeSchema = z.object({ token: z.string().trim().min(1).max(300) });

/** Registers this device for push. If another account had the token, it moves to this one. */
export const POST = userRoute(async (req, session) => {
  const parsed = registerSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  await db
    .insert(pushTokens)
    .values({ userId: session.user.id, token: parsed.data.token, platform: parsed.data.platform })
    .onConflictDoUpdate({
      target: pushTokens.token,
      set: { userId: session.user.id, platform: parsed.data.platform, updatedAt: new Date() },
    });

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}, "mobile-push-token-register");

/** Removes this device's token on sign-out. Only the signed-in account's own token is removed. */
export const DELETE = userRoute(async (req, session) => {
  const parsed = removeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  await db
    .delete(pushTokens)
    .where(and(eq(pushTokens.token, parsed.data.token), eq(pushTokens.userId, session.user.id)));

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}, "mobile-push-token-remove");
