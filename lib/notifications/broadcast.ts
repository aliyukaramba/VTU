import { db } from "@/lib/db";
import { notifications, users } from "@/lib/db/schema";
import { sendPushToAllDevices } from "@/lib/notifications/push";

const INSERT_CHUNK = 500;

/**
 * Sends an announcement to every user: an in-app notification row for each account (so it shows
 * in the notifications list) plus a push to every registered device. Callers must check permissions.
 */
export async function broadcastAnnouncement(input: { title: string; body: string }): Promise<{ recipients: number; devices: number }> {
  const userRows = await db.select({ id: users.id }).from(users);
  const sentAt = new Date().toISOString();
  const metadata = { kind: "ANNOUNCEMENT" };

  for (let i = 0; i < userRows.length; i += INSERT_CHUNK) {
    const chunk = userRows.slice(i, i + INSERT_CHUNK);
    await db.insert(notifications).values(
      chunk.map((u) => ({ userId: u.id, channel: "IN_APP" as const, title: input.title, body: input.body, metadata, sentAt }))
    );
  }

  const { devices } = await sendPushToAllDevices(input.title, input.body, metadata);
  return { recipients: userRows.length, devices };
}
