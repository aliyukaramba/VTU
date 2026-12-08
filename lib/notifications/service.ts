import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { sendPushToUser } from "@/lib/notifications/push";

/**
 * In-app notifications only for now (spec §49 also lists email/SMS/push
 * — those need a transactional-email/SMS provider wired up, which is
 * out of scope for this pass). Never throws into the caller's path: a
 * failed notification write should never roll back or fail the
 * underlying purchase/refund/funding it's describing.
 */
export async function notifyUser(
  userId: string,
  title: string,
  body: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    await db.insert(notifications).values({ userId, channel: "IN_APP", title, body, metadata });
  } catch (err) {
    console.error("[notifications] failed to write notification", err);
  }
  // Also push to the user's devices. sendPushToUser never throws.
  await sendPushToUser(userId, title, body, metadata);
}
