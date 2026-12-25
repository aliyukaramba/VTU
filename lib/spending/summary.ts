import { and, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";

const TIME_ZONE = "Africa/Lagos";
/** Money-out types only. Wallet funding and refunds are not spending. */
export const SPEND_TYPES = ["AIRTIME", "DATA", "ELECTRICITY", "CABLE", "GIVEAWAY"] as const;
export type SpendType = (typeof SPEND_TYPES)[number];

export type SpendingSummary = {
  currentMonth: string; // "YYYY-MM" in Lagos time
  months: { month: string; totalKobo: number; count: number }[]; // oldest first
  currentMonthByType: Record<SpendType, number>;
};

/** The "YYYY-MM" key for a date, in Lagos time. */
function monthKey(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit" }).formatToParts(d);
  return `${parts.find((p) => p.type === "year")?.value}-${parts.find((p) => p.type === "month")?.value}`;
}

/** Splits a "YYYY-MM" key into numbers. */
function parseMonthKey(key: string): { year: number; month: number } {
  const [y = "0", m = "1"] = key.split("-");
  return { year: Number(y), month: Number(m) };
}

/** The last `count` month keys, oldest first, ending with the current Lagos month. */
function lastMonthKeys(now: Date, count: number): string[] {
  const { year, month } = parseMonthKey(monthKey(now));
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1));
    keys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return keys;
}

export async function spendingSummary(userId: string, now: Date = new Date(), monthsBack = 6): Promise<SpendingSummary> {
  const keys = lastMonthKeys(now, monthsBack);
  const { year: startYear, month: startMonth } = parseMonthKey(keys[0] ?? monthKey(now));
  // A day of margin covers the difference between UTC and Lagos at the start of the window.
  const since = new Date(Date.UTC(startYear, startMonth - 1, 1) - 24 * 60 * 60 * 1000);

  const rows = await db
    .select({ type: transactions.type, amountKobo: transactions.amountKobo, createdAt: transactions.createdAt })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.status, "SUCCESS"),
        inArray(transactions.type, [...SPEND_TYPES]),
        gte(transactions.createdAt, since)
      )
    );

  const buckets = new Map(keys.map((k) => [k, { totalKobo: 0, count: 0 }]));
  const current = monthKey(now);
  const currentMonthByType = Object.fromEntries(SPEND_TYPES.map((t) => [t, 0])) as Record<SpendType, number>;

  for (const row of rows) {
    const key = monthKey(row.createdAt);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.totalKobo += row.amountKobo;
    bucket.count += 1;
    if (key === current) currentMonthByType[row.type as SpendType] += row.amountKobo;
  }

  return {
    currentMonth: current,
    months: keys.map((k) => ({ month: k, ...buckets.get(k)! })),
    currentMonthByType,
  };
}
