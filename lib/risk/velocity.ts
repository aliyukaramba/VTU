import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions, riskEvents } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings/service";


export class VelocityLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VelocityLimitError";
  }
}

const IN_FLIGHT_STATUSES = ["PENDING", "PROCESSING", "SUCCESS", "PENDING_RECONCILIATION"] as const;

/**
 * Call this BEFORE debiting a wallet, from the route layer (not buried
 * inside the purchase engines, so a caller can choose to skip it for
 * B2B API traffic that already has its own per-client rate limit if
 * that's ever the right call). Throws VelocityLimitError — never
 * silently degrades — and always logs a risk_events row when it fires,
 * so admins see the pattern even if the user just retries and succeeds
 * on their next legitimate attempt.
 */
export async function enforceVelocityLimits(userId: string, amountKobo: number): Promise<void> {
  const { limits } = await getSettings();
  const MAX_TRANSACTIONS_PER_HOUR = limits.maxTransactionsPerHour;
  const DEFAULT_DAILY_LIMIT_KOBO = limits.dailySpendKobo;
  const oneHourAgo = new Date(Date.now() - 60 * 60_000);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [hourlyCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), gte(transactions.createdAt, oneHourAgo)));

  const hourlyCount = hourlyCountRow?.count ?? 0;
  if (hourlyCount >= MAX_TRANSACTIONS_PER_HOUR) {
    await logRiskEvent(userId, "VELOCITY_LIMIT_EXCEEDED", "MEDIUM", { hourlyCount, limit: MAX_TRANSACTIONS_PER_HOUR });
    throw new VelocityLimitError("You've made too many transactions in the last hour. Please try again later.");
  }

  const [dailySpendRow] = await db
    .select({ total: sql<number>`coalesce(sum(${transactions.amountKobo}), 0)::int` })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        gte(transactions.createdAt, startOfToday),
        inArray(transactions.status, [...IN_FLIGHT_STATUSES])
      )
    );

  const dailySpend = dailySpendRow?.total ?? 0;
  if (dailySpend + amountKobo > DEFAULT_DAILY_LIMIT_KOBO) {
    await logRiskEvent(userId, "DAILY_SPEND_LIMIT_EXCEEDED", "MEDIUM", {
      dailySpend,
      attemptedAmountKobo: amountKobo,
      limit: DEFAULT_DAILY_LIMIT_KOBO,
    });
    throw new VelocityLimitError("This purchase would exceed your daily spending limit.");
  }
}

export async function logRiskEvent(
  userId: string,
  eventType: string,
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  details: Record<string, unknown>
): Promise<void> {
  try {
    await db.insert(riskEvents).values({ userId, eventType, severity, details });
  } catch (err) {
    console.error("[risk] failed to log risk event", err);
  }
}
