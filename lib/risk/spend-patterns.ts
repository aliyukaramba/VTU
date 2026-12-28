import { and, eq, gte, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { riskEvents, transactions, users } from "@/lib/db/schema";
import { logRiskEvent } from "@/lib/risk/velocity";

/**
 * Simple statistical checks on purchases. Run hourly from the internal cron.
 * Each check compares a purchase with the customer's own history, so there's no
 * model to train. A flag is for an admin to look at, never an automatic block.
 */

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** How far back each run looks. Runs overlap, and already-flagged transactions are skipped. */
const LOOKBACK_MS = 2 * HOUR_MS;
const BASELINE_DAYS = 30;
const MIN_HISTORY = 5;
const OUTLIER_MULTIPLE = 5;
const OUTLIER_MIN_KOBO = 5_000_00;
const NEW_ACCOUNT_DAYS = 3;
const NEW_ACCOUNT_MIN_KOBO = 50_000_00;
const MAX_PER_RUN = 500;

const SPEND_OUTLIER = "SPEND_OUTLIER";
const NEW_ACCOUNT_LARGE_SPEND = "NEW_ACCOUNT_LARGE_SPEND";

export async function runSpendPatternChecks(): Promise<{ scanned: number; flagged: number }> {
  const now = Date.now();
  const since = new Date(now - LOOKBACK_MS);

  // Purchases only: wallet funding is money coming in, not spending.
  const recent = await db
    .select({ id: transactions.id, userId: transactions.userId, amountKobo: transactions.amountKobo })
    .from(transactions)
    .where(
      and(
        eq(transactions.status, "SUCCESS"),
        gte(transactions.createdAt, since),
        or(isNull(transactions.service), ne(transactions.service, "WALLET_FUNDING"))
      )
    )
    .limit(MAX_PER_RUN);
  if (recent.length === 0) return { scanned: 0, flagged: 0 };

  const userIds = [...new Set(recent.map((t) => t.userId))];

  // Each customer's typical purchase over the last month, before this window.
  const baselineRows = await db
    .select({
      userId: transactions.userId,
      count: sql<number>`count(*)::int`,
      median: sql<number>`percentile_cont(0.5) within group (order by ${transactions.amountKobo})::float`,
    })
    .from(transactions)
    .where(
      and(
        inArray(transactions.userId, userIds),
        eq(transactions.status, "SUCCESS"),
        gte(transactions.createdAt, new Date(now - BASELINE_DAYS * DAY_MS)),
        lt(transactions.createdAt, since)
      )
    )
    .groupBy(transactions.userId);
  const baseline = new Map(baselineRows.map((r) => [r.userId, r]));

  const accounts = await db
    .select({ id: users.id, createdAt: users.createdAt })
    .from(users)
    .where(inArray(users.id, userIds));
  const createdAt = new Map(accounts.map((u) => [u.id, new Date(u.createdAt).getTime()]));

  // Skip transactions already flagged, so the hourly runs don't repeat the same alert.
  const already = await db
    .select({ transactionId: sql<string>`${riskEvents.details}->>'transactionId'` })
    .from(riskEvents)
    .where(and(inArray(riskEvents.eventType, [SPEND_OUTLIER, NEW_ACCOUNT_LARGE_SPEND]), gte(riskEvents.createdAt, new Date(now - 3 * DAY_MS))));
  const flaggedIds = new Set(already.map((r) => r.transactionId));

  let flagged = 0;
  for (const tx of recent) {
    if (flaggedIds.has(tx.id)) continue;

    const accountAgeDays = (now - (createdAt.get(tx.userId) ?? now)) / DAY_MS;
    const history = baseline.get(tx.userId);

    if (history && history.count >= MIN_HISTORY && tx.amountKobo >= OUTLIER_MIN_KOBO && tx.amountKobo >= OUTLIER_MULTIPLE * history.median) {
      await logRiskEvent(tx.userId, SPEND_OUTLIER, "MEDIUM", {
        transactionId: tx.id,
        amountKobo: tx.amountKobo,
        typicalKobo: Math.round(history.median),
        historyCount: history.count,
      });
      flagged++;
      continue;
    }

    if (accountAgeDays < NEW_ACCOUNT_DAYS && tx.amountKobo >= NEW_ACCOUNT_MIN_KOBO) {
      await logRiskEvent(tx.userId, NEW_ACCOUNT_LARGE_SPEND, "MEDIUM", {
        transactionId: tx.id,
        amountKobo: tx.amountKobo,
        accountAgeDays: Math.round(accountAgeDays * 10) / 10,
      });
      flagged++;
    }
  }

  return { scanned: recent.length, flagged };
}
