import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications, transactions } from "@/lib/db/schema";
import { SPEND_TYPES, spendingSummary } from "@/lib/spending/summary";
import { lagosNow } from "@/lib/notifications/scheduled";

const MAX_PER_RUN = 500;
const SEND_FROM_HOUR = 9;
const SEND_BEFORE_HOUR = 20;
const DAY_MS = 86_400_000;

/** "2026-12" and its label for the month before the current Lagos month, plus its Lagos-time window. */
function previousMonth(now: Date) {
  const { date } = lagosNow(now);
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const key = `${prevYear}-${String(prevMonth).padStart(2, "0")}`;
  const label = new Date(Date.UTC(prevYear, prevMonth - 1, 15)).toLocaleString("en-NG", { month: "long", year: "numeric", timeZone: "UTC" });
  // Lagos is UTC+1 all year, so month edges are one hour before midnight UTC.
  const start = new Date(Date.UTC(prevYear, prevMonth - 1, 1) - 60 * 60 * 1000);
  const end = new Date(Date.UTC(year, month - 1, 1) - 60 * 60 * 1000);
  return { key, label, start, end };
}

/**
 * On the 1st of each month (Lagos time, 9:00 to 20:00), each customer who spent on airtime, data, bills or
 * send-to-many last month gets one in-app notification with their total. In-app only, no push.
 * Each month is sent once per customer.
 */
export async function sendMonthlySpendSummaries(now: Date = new Date()): Promise<{ sent: number; skipped?: string }> {
  const { date, time } = lagosNow(now);
  const hour = Number(time.slice(0, 2));
  if (date.slice(8, 10) !== "01") return { sent: 0, skipped: "not the 1st" };
  if (hour < SEND_FROM_HOUR || hour >= SEND_BEFORE_HOUR) return { sent: 0, skipped: "quiet hours" };

  const prev = previousMonth(now);

  const spenders = await db
    .selectDistinct({ userId: transactions.userId })
    .from(transactions)
    .where(
      and(
        eq(transactions.status, "SUCCESS"),
        inArray(transactions.type, [...SPEND_TYPES]),
        gte(transactions.createdAt, prev.start),
        lt(transactions.createdAt, prev.end)
      )
    )
    .limit(5000);

  const alreadySent = new Set<string>();
  const sentRows = await db
    .select({ userId: notifications.userId })
    .from(notifications)
    .where(
      and(
        eq(notifications.channel, "IN_APP"),
        gte(notifications.createdAt, new Date(now.getTime() - 40 * DAY_MS)),
        sql`${notifications.metadata}->>'kind' = 'MONTHLY_SUMMARY'`,
        sql`${notifications.metadata}->>'month' = ${prev.key}`
      )
    );
  for (const row of sentRows) alreadySent.add(row.userId);

  let sent = 0;
  for (const { userId } of spenders) {
    if (sent >= MAX_PER_RUN) break;
    if (alreadySent.has(userId)) continue;

    const summary = await spendingSummary(userId, now, 2);
    const entry = summary.months.find((m) => m.month === prev.key);
    if (!entry || entry.totalKobo <= 0) continue;

    const total = (entry.totalKobo / 100).toLocaleString("en-NG");
    await db.insert(notifications).values({
      userId,
      channel: "IN_APP",
      title: `Your spending in ${prev.label}`,
      body: `You made ${entry.count} purchase${entry.count === 1 ? "" : "s"} worth ₦${total}. Open Spending for the breakdown.`,
      metadata: { kind: "MONTHLY_SUMMARY", month: prev.key },
    });
    sent++;
  }
  return { sent };
}
