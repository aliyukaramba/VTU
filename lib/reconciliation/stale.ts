import { and, eq, inArray, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions, giveawayRecipients } from "@/lib/db/schema";

const STALE_PROCESSING_MINUTES = 10;

/**
 * The gap this closes: a purchase debits the wallet and inserts a
 * `transactions` row as PROCESSING in one DB transaction, THEN calls
 * the provider. If the process is killed in between (Vercel function
 * timeout, deploy, crash) — money is gone from the wallet, but nothing
 * ever calls the provider or marks the transaction PENDING_RECONCILIATION,
 * so the normal reconciler (lib/reconciliation/data.ts) never picks it
 * up, because it only looks at PENDING_RECONCILIATION rows.
 *
 * This sweep finds anything stuck in PROCESSING past a safety margin
 * and promotes it to PENDING_RECONCILIATION, which IS visible to the
 * normal reconciler — the provider's own status endpoint is still the
 * only thing that ever decides success/failure/refund from there.
 */
export async function promoteStaleProcessingTransactions(limit = 100): Promise<{ promoted: number }> {
  const cutoff = new Date(Date.now() - STALE_PROCESSING_MINUTES * 60_000);

  const stale = await db
    .select({ id: transactions.id })
    .from(transactions)
    .where(and(eq(transactions.status, "PROCESSING"), lt(transactions.updatedAt, cutoff)))
    .limit(limit);

  if (stale.length === 0) return { promoted: 0 };

  await db
    .update(transactions)
    .set({ status: "PENDING_RECONCILIATION" })
    .where(inArray(transactions.id, stale.map((t) => t.id)));

  return { promoted: stale.length };
}

/**
 * Same idea for Giveaway recipients: a batch claim (claimBatch in
 * lib/giveaway/process.ts) sets recipients to PROCESSING before
 * calling the provider for each. If the invocation dies mid-batch,
 * those recipients are stuck PROCESSING forever — the recipient-level
 * reconciler only looks at PENDING_RECONCILIATION. This demotes stale
 * PROCESSING recipients back to PENDING so the normal batch claimer
 * (claimBatch's `WHERE status = 'PENDING'`) picks them back up and
 * retries the provider call cleanly, rather than promoting straight to
 * reconciliation — we don't even know if the provider was called yet
 * for these, so a fresh attempt (with the SAME clientReference/
 * idempotencyKey, so the provider's own idempotency still protects
 * against a double-charge) is the safer default.
 */
export async function recoverStaleProcessingGiveawayRecipients(limit = 200): Promise<{ recovered: number }> {
  const cutoff = new Date(Date.now() - STALE_PROCESSING_MINUTES * 60_000);

  const stale = await db
    .select({ id: giveawayRecipients.id })
    .from(giveawayRecipients)
    .where(and(eq(giveawayRecipients.status, "PROCESSING"), lt(giveawayRecipients.updatedAt, cutoff)))
    .limit(limit);

  if (stale.length === 0) return { recovered: 0 };

  await db
    .update(giveawayRecipients)
    .set({ status: "PENDING" })
    .where(inArray(giveawayRecipients.id, stale.map((r) => r.id)));

  return { recovered: stale.length };
}
