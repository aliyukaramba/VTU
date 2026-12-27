import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications, transactions, users } from "@/lib/db/schema";
import { notifyUser } from "@/lib/notifications/service";

/** A customer is reminded after this many days without a successful purchase. */
export const INACTIVE_AFTER_DAYS = 7;
/** Reminders are only sent between these hours (Lagos time), so no one is woken up. */
const QUIET_START_HOUR = 9;
const QUIET_END_HOUR = 20;
/** Keeps one hourly run inside the cron's time limit. Anyone not reached this hour is reached in a later run. */
const MAX_PER_RUN = 300;
const DAY_MS = 86_400_000;

function lagosHour(now: Date): number {
  const hour = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "numeric", hour12: false }).format(now);
  return Number(hour);
}

/**
 * Sends a push and in-app reminder to customers who have not bought anything for INACTIVE_AFTER_DAYS.
 * Covers two groups: customers whose last successful purchase is that old, and customers who signed up
 * that long ago and have never bought.
 *
 * Each inactive stretch is reminded once. The reminder records the customer's last purchase time (or
 * "never"), so the next reminder waits for a new purchase followed by another quiet week.
 */
export async function sendInactivityReminders(now: Date = new Date()): Promise<{ sent: number; skipped?: string }> {
  const hour = lagosHour(now);
  if (hour < QUIET_START_HOUR || hour >= QUIET_END_HOUR) return { sent: 0, skipped: "quiet hours" };

  const cutoff = new Date(now.getTime() - INACTIVE_AFTER_DAYS * DAY_MS);

  // Last successful purchase for each customer who has bought anything.
  const lastBuys = await db
    .select({
      userId: transactions.userId,
      lastAt: sql<string>`max(${transactions.createdAt})`,
    })
    .from(transactions)
    .where(eq(transactions.status, "SUCCESS"))
    .groupBy(transactions.userId);
  const lastBuyByUser = new Map(lastBuys.map((r) => [r.userId, new Date(r.lastAt)]));

  // Active accounts that are not scheduled for deletion.
  const accounts = await db
    .select({ id: users.id, createdAt: users.createdAt })
    .from(users)
    .where(and(eq(users.status, "ACTIVE"), isNull(users.deletionScheduledAt)));

  // Reminders already sent in the last 60 days, so the same stretch is not reminded twice.
  const since = new Date(now.getTime() - 60 * DAY_MS);
  const sentRows = await db
    .select({ userId: notifications.userId, metadata: notifications.metadata })
    .from(notifications)
    .where(
      and(
        eq(notifications.channel, "IN_APP"),
        sql`${notifications.createdAt} >= ${since}`,
        sql`${notifications.metadata}->>'kind' = 'INACTIVITY'`
      )
    );
  const alreadySent = new Set<string>();
  for (const row of sentRows) {
    const cycle = (row.metadata ?? {}).cycle;
    if (typeof cycle === "string") alreadySent.add(`${row.userId}|${cycle}`);
  }

  type Due = { userId: string; cycle: string; hasBought: boolean };
  const due: Due[] = [];
  for (const account of accounts) {
    const lastBuy = lastBuyByUser.get(account.id);
    if (lastBuy) {
      if (lastBuy > cutoff) continue;
      due.push({ userId: account.id, cycle: lastBuy.toISOString(), hasBought: true });
    } else {
      if (new Date(account.createdAt) > cutoff) continue;
      due.push({ userId: account.id, cycle: "never", hasBought: false });
    }
  }

  let sent = 0;
  for (const item of due) {
    if (sent >= MAX_PER_RUN) break;
    if (alreadySent.has(`${item.userId}|${item.cycle}`)) continue;

    const title = item.hasBought ? "We miss you on SC Data" : "Get started with SC Data";
    const body = item.hasBought
      ? "It's been a week since your last purchase. Top up airtime or data in a few taps."
      : "Buy airtime or data in a few taps from your wallet.";
    await notifyUser(item.userId, title, body, { kind: "INACTIVITY", cycle: item.cycle });
    sent++;
  }
  return { sent };
}
