import { and, eq, inArray, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { reconcileTransaction } from "./transaction";

const MIN_AGE_BEFORE_REQUERY_MS = 30_000; // give the provider a moment before we even ask

/**
 * Runs on a schedule (spec §48, §81). For every data, airtime, electricity or cable purchase stuck in
 * PENDING_RECONCILIATION, ask the provider what actually happened and
 * only then decide — the rules live in ./transaction.ts so the admin
 * "Requery" button behaves identically. Never refunds because of a
 * timeout (spec §7); only when the provider conclusively says it failed.
 */
export async function reconcilePendingDataTransactions(limit = 50): Promise<{
  checked: number;
  resolved: number;
  stillPending: number;
}> {
  const cutoff = new Date(Date.now() - MIN_AGE_BEFORE_REQUERY_MS);

  const pending = await db
    .select({ id: transactions.id })
    .from(transactions)
    .where(and(eq(transactions.status, "PENDING_RECONCILIATION"), inArray(transactions.type, ["DATA", "AIRTIME", "ELECTRICITY", "CABLE"]), lt(transactions.createdAt, cutoff)))
    .limit(limit);

  let resolved = 0;

  for (const { id } of pending) {
    try {
      const result = await reconcileTransaction(id, "SYSTEM");
      if (result.outcome === "DELIVERED" || result.outcome === "FAILED_REFUNDED") resolved += 1;
    } catch (err) {
      // One bad transaction must not stop the rest of the batch.
      console.error(`[reconcile] ${id} failed`, err);
    }
  }

  return { checked: pending.length, resolved, stillPending: pending.length - resolved };
}
