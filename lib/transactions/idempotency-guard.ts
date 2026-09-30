import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import type { PurchaseResult } from "./finalize";

function rowToResult(row: typeof transactions.$inferSelect): PurchaseResult {
  const status =
    row.status === "SUCCESS" || row.status === "FAILED" ? row.status : "PENDING_RECONCILIATION";
  return {
    transactionId: row.id,
    status,
    amountKobo: row.amountKobo,
    providerMessage:
      status === "SUCCESS"
        ? "Purchase successful."
        : status === "FAILED"
          ? "This purchase was not completed and any charge was refunded."
          : "This purchase is still being confirmed with the provider.",
  };
}

/**
 * Wraps any of the purchase functions (purchaseData, purchaseAirtime,
 * etc.) with idempotency-key semantics for the B2B API (spec §28): the
 * SAME Idempotency-Key must never produce two purchases, whether the
 * caller retries sequentially (client timed out, didn't see the first
 * response) or — worse — fires two requests concurrently.
 *
 * `run` must insert its transactions row using `idempotencyKey` as
 * `transactions.idempotencyKey` (every purchase function above accepts
 * an `idempotencyKeyOverride` for exactly this). The database's own
 * unique index on that column is what makes the concurrent case safe:
 * whichever request loses the race gets a unique-violation from
 * Postgres, which we catch here and resolve by returning the winner's
 * result instead of erroring.
 */
export async function withIdempotencyGuard(
  idempotencyKey: string,
  run: () => Promise<PurchaseResult>
): Promise<PurchaseResult> {
  const existing = await db.query.transactions.findFirst({
    where: eq(transactions.idempotencyKey, idempotencyKey),
  });
  if (existing) {
    return rowToResult(existing);
  }

  try {
    return await run();
  } catch (err) {
    const pgErr = err as { code?: string; constraint?: string };
    if (pgErr?.code === "23505" && pgErr.constraint?.includes("idempotency")) {
      // Lost the race to a concurrent request with the same key —
      // that request's transaction is now the source of truth.
      const winner = await db.query.transactions.findFirst({
        where: eq(transactions.idempotencyKey, idempotencyKey),
      });
      if (winner) return rowToResult(winner);
    }
    throw err;
  }
}
