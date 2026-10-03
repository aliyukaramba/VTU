import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { hashPassword, isPasswordStrongEnough, verifyPassword } from "@/lib/auth/password";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { recordAuditLog } from "@/lib/security/audit";
import { notifyUser } from "@/lib/notifications/service";
import { clientIp, HttpError, userRoute } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

const schema = z.object({
  currentPassword: z.string().min(1, "Enter your current password."),
  newPassword: z.string().min(1, "Enter a new password.").max(128, "Keep your password under 128 characters."),
});

export const POST = userRoute(async (req, session) => {
  const rate = await checkRateLimit(`password-change:${session.user.id}`, 5, 600);
  if (!rate.allowed) throw new HttpError("Too many attempts. Please wait a few minutes and try again.", 429);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);
  const { currentPassword, newPassword } = parsed.data;

  const user = await db.query.users.findFirst({ where: eq(users.id, session.user.id) });
  if (!user) throw new HttpError("We couldn't find your account. Please sign in again.", 401);

  if (!(await verifyPassword(user.passwordHash, currentPassword))) {
    throw new HttpError("Your current password isn't right.", 422);
  }
  if (!isPasswordStrongEnough(newPassword)) {
    throw new HttpError("Choose a password with at least 10 characters, including a letter and a number.", 422);
  }
  if (newPassword === currentPassword) {
    throw new HttpError("Your new password needs to be different from the current one.", 422);
  }

  await db.update(users).set({ passwordHash: await hashPassword(newPassword) }).where(eq(users.id, user.id));
  await recordAuditLog({ actor: `USER:${user.id}`, action: "PASSWORD_CHANGED", entity: "user", entityId: user.id, ipAddress: clientIp(req) });
  await notifyUser(user.id, "Password changed", "Your password was just changed. If this wasn't you, contact support right away.");

  return NextResponse.json({ ok: true });
}, "profile-password");
