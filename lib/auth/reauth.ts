import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { verifyPassword } from "@/lib/auth/password";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { HttpError } from "@/lib/http/user-route";

/**
 * "Type your password again" gate for sensitive account changes, so a stolen
 * or left-open session can't quietly turn security settings off or on.
 * Rate limited per user, and answers with the same message for a wrong
 * password every time.
 */
export async function requireCurrentPassword(userId: string, password: string, bucket: string) {
  const rate = await checkRateLimit(`reauth:${bucket}:${userId}`, 8, 600);
  if (!rate.allowed) throw new HttpError("Too many attempts. Please wait a few minutes and try again.", 429);

  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) throw new HttpError("We couldn't find your account. Please sign in again.", 401);
  if (!(await verifyPassword(user.passwordHash, password))) throw new HttpError("That password isn't right.", 422);
  return user;
}
