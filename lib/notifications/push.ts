import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { pushTokens } from "@/lib/db/schema";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const CHUNK_SIZE = 100;
const TIMEOUT_MS = 10_000;

type PushMessage = {
  to: string;
  title: string;
  body: string;
  sound: "default";
  data?: Record<string, unknown>;
};

type PushTicket = { status: "ok" } | { status: "error"; details?: { error?: string } };

/**
 * Sends a push to every device registered for this account. Best-effort: it never throws, so a
 * failed push can't fail the purchase, refund or funding that triggered it. Expo's
 * DeviceNotRegistered answer removes that token, so a reinstalled app stops receiving sends.
 */
export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> {
  try {
    const rows = await db.select({ token: pushTokens.token }).from(pushTokens).where(eq(pushTokens.userId, userId));
    const tokens = rows.map((r) => r.token);
    for (let i = 0; i < tokens.length; i += CHUNK_SIZE) {
      const batch = tokens.slice(i, i + CHUNK_SIZE);
      await sendBatch(
        batch.map((token) => ({ to: token, title, body, sound: "default" as const, data })),
        batch
      );
    }
  } catch (err) {
    console.error("[push] failed to send", err);
  }
}

/**
 * Sends to every registered device (used for announcements). Same best-effort rules as
 * sendPushToUser: it never throws. Returns how many devices were addressed.
 */
export async function sendPushToAllDevices(
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<{ devices: number }> {
  try {
    const rows = await db.select({ token: pushTokens.token }).from(pushTokens);
    const tokens = rows.map((r) => r.token);
    for (let i = 0; i < tokens.length; i += CHUNK_SIZE) {
      const batch = tokens.slice(i, i + CHUNK_SIZE);
      await sendBatch(
        batch.map((token) => ({ to: token, title, body, sound: "default" as const, data })),
        batch
      );
    }
    return { devices: tokens.length };
  } catch (err) {
    console.error("[push] failed to send to all devices", err);
    return { devices: 0 };
  }
}

async function sendBatch(messages: PushMessage[], tokens: string[]): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(messages),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error("[push] Expo responded with", res.status);
      return;
    }
    const json = (await res.json()) as { data?: PushTicket[] };
    const tickets = json.data ?? [];
    // Failed tickets are logged so push problems (for example missing FCM credentials) are visible.
    tickets.forEach((ticket) => {
      if (ticket.status === "error") console.error("[push] ticket error", ticket.details?.error ?? "unknown");
    });
    // Expo returns one ticket per message, in the same order as the messages we sent.
    const dead = tokens.filter((_, idx) => {
      const ticket = tickets[idx];
      return ticket?.status === "error" && ticket.details?.error === "DeviceNotRegistered";
    });
    if (dead.length > 0) {
      await db.delete(pushTokens).where(inArray(pushTokens.token, dead));
    }
  } finally {
    clearTimeout(timer);
  }
}
