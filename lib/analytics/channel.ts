import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";

export const CHANNELS = ["ANDROID_APP", "IOS_APP", "ANDROID_WEB", "IPHONE_WEB", "DESKTOP_WEB", "API", "OTHER"] as const;
export type Channel = (typeof CHANNELS)[number];

/**
 * Works out where a request came from. The mobile apps send `X-Client-Platform`, which is the
 * reliable signal. Older app builds don't send it, so their native networking user agents are
 * recognised as a fallback. Pure, so it is easy to test.
 */
export function classifyChannel(userAgent: string | null, platformHeader: string | null): Channel {
  const platform = (platformHeader ?? "").trim().toLowerCase();
  if (platform === "android-app") return "ANDROID_APP";
  if (platform === "ios-app") return "IOS_APP";

  const ua = userAgent ?? "";
  // Native stacks: Android's Java client (Dalvik/okhttp), and iOS's CFNetwork without a Safari token.
  if (/^Dalvik\/|okhttp/i.test(ua)) return "ANDROID_APP";
  if (/CFNetwork/i.test(ua) && !/Safari/i.test(ua)) return "IOS_APP";
  // Browsers. Check phones before desktop, since phone user agents also say "Linux" or "Mac".
  if (/iPhone|iPad|iPod/i.test(ua)) return "IPHONE_WEB";
  if (/Android/i.test(ua)) return "ANDROID_WEB";
  if (/Windows|Macintosh|X11|Linux/i.test(ua)) return "DESKTOP_WEB";
  return "OTHER";
}

export function channelFromRequest(req: Request): Channel {
  return classifyChannel(req.headers.get("user-agent"), req.headers.get("x-client-platform"));
}

/** Records the channel on a purchase's transaction row. Analytics only, so it must never fail the purchase. */
export async function tagTransactionChannel(transactionId: string, channel: Channel): Promise<void> {
  try {
    await db.update(transactions).set({ channel }).where(eq(transactions.id, transactionId));
  } catch (err) {
    console.error("[analytics] could not tag transaction channel", { transactionId, channel, err });
  }
}
