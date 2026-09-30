import { and, eq, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions, transactionEvents } from "@/lib/db/schema";
import { getProviderForService } from "@/lib/providers/router";
import { AmigoProvider } from "@/lib/providers/amigo/provider";
import { creditWalletRefund } from "@/lib/wallet/service";
import { ledgerReferenceForTransaction } from "@/lib/transactions/reference";
import { recordAuditLog } from "@/lib/security/audit";

const MIN_AGE_BEFORE_REQUERY_MS = 30_000; // give the provider a moment before we even ask

/**
 * Intended to run on a schedule (spec §48, §81 — a Vercel cron hitting
 * an admin/internal route that calls this). For every transaction
 * stuck in PENDING_RECONCILIATION, ask the provider what actually
 * happened and only then decide:
 *   - provider says SUCCESS -> mark SUCCESS, no refund
 *   - provider says FAILED  -> refund, mark FAILED
 *   - provider still says PENDING/UNKNOWN, or the requery itself fails
 *     -> leave it exactly as is for the next run. Never guess.
 *
 * This NEVER refunds purely because a request timed out (spec §7) —
 * only because the provider's own status endpoint conclusively says
 * the purchase did not go through.
 */
export async function reconcilePendingDataTransactions(limit = 50): Promise<{
  checked: number;
  resolved: number;
  stillPending: number;
}> {
  const cutoff = new Date(Date.now() - MIN_AGE_BEFORE_REQUERY_MS);

  const pending = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.status, "PENDING_RECONCILIATION"), eq(transactions.type, "DATA"), lt(transactions.createdAt, cutoff)))
    .limit(limit);

  let resolved = 0;

  for (const txn of pending) {
    const outcome = await reconcileOne(txn.id, txn.clientReference, txn.amountKobo, txn.userId);
    if (outcome !== "STILL_PENDING") resolved += 1;
  }

  return { checked: pending.length, resolved, stillPending: pending.length - resolved };
}

async function reconcileOne(
  transactionId: string,
  clientReference: string,
  amountKobo: number,
  userId: string
): Promise<"RESOLVED_SUCCESS" | "RESOLVED_FAILED" | "STILL_PENDING"> {
  const provider = getProviderForService("DATA");

  // checkTransactionByClientReference is Amigo-specific right now; the
  // generic VTUProvider.checkTransaction interface takes a single
  // `reference` that's ambiguous between provider-ref and client-ref.
  // TODO(next provider): widen VTUProvider.checkTransaction to accept
  // { providerReference?, clientReference? } so this doesn't need an
  // AmigoProvider instanceof check.
  const status =
    provider instanceof AmigoProvider
      ? await provider.checkTransactionByClientReference(clientReference)
      : await provider.checkTransaction(clientReference);

  if (status.state === "SUCCESS") {
    await db
      .update(transactions)
      .set({ status: "SUCCESS", completedAt: new Date().toISOString() })
      .where(eq(transactions.id, transactionId));
    await db.insert(transactionEvents).values({
      transactionId,
      eventType: "REQUERIED",
      fromStatus: "PENDING_RECONCILIATION",
      toStatus: "SUCCESS",
      actor: "SYSTEM",
      metadata: { providerMessage: status.providerMessage },
    });
    return "RESOLVED_SUCCESS";
  }

  if (status.state === "FAILED") {
    await creditWalletRefund({
      walletId: await resolveWalletIdForUser(userId),
      amountKobo,
      reference: ledgerReferenceForTransaction(transactionId, "reconcile-refund"),
      description: "Refund: reconciliation confirmed the provider did not fulfil this purchase",
      relatedTransactionId: transactionId,
    });

    await db
      .update(transactions)
      .set({ status: "FAILED", completedAt: new Date().toISOString() })
      .where(eq(transactions.id, transactionId));

    await db.insert(transactionEvents).values({
      transactionId,
      eventType: "REQUERIED",
      fromStatus: "PENDING_RECONCILIATION",
      toStatus: "FAILED",
      actor: "SYSTEM",
      metadata: { providerMessage: status.providerMessage, refunded: true },
    });

    await recordAuditLog({
      actor: "SYSTEM",
      action: "TRANSACTION_RECONCILED_FAILED_REFUNDED",
      entity: "transaction",
      entityId: transactionId,
    });

    return "RESOLVED_FAILED";
  }

  // Still PENDING or UNKNOWN — leave alone, log the requery attempt for visibility.
  await db.insert(transactionEvents).values({
    transactionId,
    eventType: "REQUERIED",
    fromStatus: "PENDING_RECONCILIATION",
    toStatus: "PENDING_RECONCILIATION",
    actor: "SYSTEM",
    metadata: { providerMessage: status.providerMessage, state: status.state },
  });
  return "STILL_PENDING";
}

async function resolveWalletIdForUser(userId: string): Promise<string> {
  const { wallets } = await import("@/lib/db/schema");
  const row = await db.query.wallets.findFirst({
    where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, userId)),
  });
  if (!row) throw new Error(`No wallet found for user ${userId}`);
  return row.id;
}
