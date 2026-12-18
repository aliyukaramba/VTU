import { eq } from "drizzle-orm";
import { db, type DbTx } from "@/lib/db";
import { transactions, transactionEvents } from "@/lib/db/schema";
import { creditWalletRefund } from "@/lib/wallet/service";
import { DuplicateReferenceError } from "@/lib/wallet/errors";
import { ledgerReferenceForTransaction } from "./reference";
import { recordAuditLog } from "@/lib/security/audit";
import { notifyUser } from "@/lib/notifications/service";
import { purchaseFailedBody, purchaseSucceededBody } from "@/lib/transactions/describe";
import { emailPurchaseReceipt } from "@/lib/receipts/email";
import { formatNaira } from "@/lib/wallet/money";
import { refundScForTransaction, rewardReferrerOnFirstPurchase } from "@/lib/referrals/service";
import { KOBO_PER_SC, cashRevenueKobo, scSpendFromMetadata } from "@/lib/referrals/rules";

export interface PurchaseResult {
  transactionId: string;
  status: "SUCCESS" | "FAILED" | "PENDING_RECONCILIATION";
  amountKobo: number;
  providerMessage: string;
}

/**
 * Shared by every single-item purchase engine (data, airtime,
 * electricity, cable): once a transaction has been debited and a
 * provider call attempted, these three functions are the only ways it
 * can end. Giveaway recipients have their own settlement logic
 * (lib/giveaway/process.ts) since they also touch reservation ledger
 * entries, not just a plain debit.
 */
export async function finalizeSuccess(
  transactionId: string,
  amountKobo: number,
  providerCostKobo: number | null,
  providerMessage: string
): Promise<PurchaseResult> {
  // Profit is cash received minus what the provider cost. The SC part of the price
  // brings in no cash, so it's left out of revenue.
  const [txnForProfit] = await db.select({ metadata: transactions.metadata }).from(transactions).where(eq(transactions.id, transactionId));
  const cashKobo = cashRevenueKobo(amountKobo, scSpendFromMetadata(txnForProfit?.metadata));
  // Plain subtraction, not subtractKobo: an SC-funded sale can cost more than the cash it brought in,
  // so profit can be negative. Throwing here would fail a purchase the provider has already fulfilled.
  const profitKobo = providerCostKobo != null ? cashKobo - providerCostKobo : null;

  const updatedRow = await db.transaction(async (tx: DbTx) => {
    const [row] = await tx
      .update(transactions)
      .set({
        status: "SUCCESS",
        providerCostKobo: providerCostKobo ?? undefined,
        profitKobo: profitKobo ?? undefined,
        completedAt: new Date().toISOString(),
      })
      .where(eq(transactions.id, transactionId))
      .returning({ userId: transactions.userId, type: transactions.type, service: transactions.service, metadata: transactions.metadata });

    await tx.insert(transactionEvents).values({
      transactionId,
      eventType: "STATUS_CHANGED",
      fromStatus: "PROCESSING",
      toStatus: "SUCCESS",
      actor: "SYSTEM",
      metadata: { providerMessage },
    });

    return row;
  });

  if (updatedRow) {
    await notifyUser(
      updatedRow.userId,
      "Transaction successful",
      purchaseSucceededBody(updatedRow, amountKobo),
      { transactionId }
    );
    await emailPurchaseReceipt(transactionId);
    // The referrer is paid on the referee's first success. This never throws.
    await rewardReferrerOnFirstPurchase(updatedRow.userId, transactionId);
  }

  return { transactionId, status: "SUCCESS", amountKobo, providerMessage };
}

export async function finalizeFailureWithRefund(
  transactionId: string,
  walletId: string,
  amountKobo: number,
  providerMessage: string
): Promise<PurchaseResult> {
  // Part of the price may have been paid in SC. Only the naira part goes back
  // to the wallet, and the SC part goes back to the SC balance.
  const [txnForRefund] = await db
    .select({ userId: transactions.userId, metadata: transactions.metadata })
    .from(transactions)
    .where(eq(transactions.id, transactionId));
  const scSpend = scSpendFromMetadata(txnForRefund?.metadata);
  const nairaRefundKobo = amountKobo - scSpend * KOBO_PER_SC;

  if (nairaRefundKobo > 0) {
    try {
      await creditWalletRefund({
        walletId,
        amountKobo: nairaRefundKobo,
        reference: ledgerReferenceForTransaction(transactionId, "refund"),
        description: "Refund: provider confirmed the purchase failed",
        relatedTransactionId: transactionId,
      });
    } catch (err) {
      // Another path (admin or reconciliation) already refunded this purchase: never pay twice.
      if (!(err instanceof DuplicateReferenceError)) throw err;
    }
  }
  if (scSpend > 0 && txnForRefund) {
    await refundScForTransaction(transactionId, txnForRefund.userId, scSpend);
  }

  await db.transaction(async (tx: DbTx) => {
    await tx
      .update(transactions)
      .set({ status: "FAILED", completedAt: new Date().toISOString() })
      .where(eq(transactions.id, transactionId));

    await tx.insert(transactionEvents).values({
      transactionId,
      eventType: "STATUS_CHANGED",
      fromStatus: "PROCESSING",
      toStatus: "FAILED",
      actor: "SYSTEM",
      metadata: { providerMessage, refunded: true },
    });
  });

  const [txnRow] = await db
    .select({ userId: transactions.userId, type: transactions.type, service: transactions.service, metadata: transactions.metadata })
    .from(transactions)
    .where(eq(transactions.id, transactionId));
  if (txnRow) {
    await notifyUser(
      txnRow.userId,
      "Transaction unsuccessful",
      purchaseFailedBody(txnRow, amountKobo),
      { transactionId }
    );
  }

  await recordAuditLog({
    actor: "SYSTEM",
    action: "TRANSACTION_FAILED_AUTO_REFUNDED",
    entity: "transaction",
    entityId: transactionId,
    metadata: { providerMessage },
  });

  return { transactionId, status: "FAILED", amountKobo, providerMessage };
}

export async function markPendingReconciliation(
  transactionId: string,
  providerMessage: string
): Promise<PurchaseResult> {
  await db.update(transactions).set({ status: "PENDING_RECONCILIATION" }).where(eq(transactions.id, transactionId));

  await db.insert(transactionEvents).values({
    transactionId,
    eventType: "STATUS_CHANGED",
    fromStatus: "PROCESSING",
    toStatus: "PENDING_RECONCILIATION",
    actor: "SYSTEM",
    metadata: { providerMessage },
  });

  const [row] = await db.select().from(transactions).where(eq(transactions.id, transactionId));

  return {
    transactionId,
    status: "PENDING_RECONCILIATION",
    amountKobo: row?.amountKobo ?? 0,
    providerMessage,
  };
}
