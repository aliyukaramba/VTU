import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications, transactions } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings/service";
import { rewardFor } from "@/lib/referrals/rules";

const DAY_MS = 86_400_000;
const MAX_PER_RUN = 500;

/**
 * An in-app invitation to Refer & earn, sent once, shortly after a customer's first successful purchase.
 * It shows the current reward from platform settings. It sends nothing when referrals are off or the
 * reward is zero.
 */
export async function sendReferPrompts(now: Date = new Date()): Promise<{ sent: number; skipped?: string }> {
  const settings = await getSettings();
  const reward = rewardFor(settings.referrals, 0);
  if (reward <= 0) return { sent: 0, skipped: "referrals off or no reward" };

  const since = new Date(now.getTime() - DAY_MS);

  // Customers whose first successful purchase was in the last day.
  const firstBuys = await db
    .select({ userId: transactions.userId })
    .from(transactions)
    .where(eq(transactions.status, "SUCCESS"))
    .groupBy(transactions.userId)
    .having(gte(sql<Date>`min(${transactions.createdAt})`, since))
    .limit(MAX_PER_RUN);

  const alreadyPrompted = new Set<string>();
  const sentRows = await db
    .select({ userId: notifications.userId })
    .from(notifications)
    .where(
      and(
        eq(notifications.channel, "IN_APP"),
        gte(notifications.createdAt, new Date(now.getTime() - 60 * DAY_MS)),
        sql`${notifications.metadata}->>'kind' = 'REFER_PROMPT'`
      )
    );
  for (const row of sentRows) alreadyPrompted.add(row.userId);

  let sent = 0;
  for (const { userId } of firstBuys) {
    if (alreadyPrompted.has(userId)) continue;
    await db.insert(notifications).values({
      userId,
      channel: "IN_APP",
      title: "Invite friends and earn SC",
      body: `Share your code with a friend. When they make their first purchase, you earn ${reward} SC.`,
      metadata: { kind: "REFER_PROMPT" },
    });
    sent++;
  }
  return { sent };
}
