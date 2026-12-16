import { and, desc, eq, sql } from "drizzle-orm";
import { purchaseFailedBody, purchaseSucceededBody } from "@/lib/transactions/describe";
import { db } from "@/lib/db";
import { providerTransactions, providers, riskEvents, transactionEvents, transactions, wallets } from "@/lib/db/schema";
import { getProviderByName, getProviderForService, type ServiceType } from "@/lib/providers/router";
import { ProviderHttpError } from "@/lib/providers/errors";
import type { ProviderTransactionStatus } from "@/lib/providers/types";
import { creditWalletRefund } from "@/lib/wallet/service";
import { DuplicateReferenceError } from "@/lib/wallet/errors";
import { ledgerReferenceForTransaction } from "@/lib/transactions/reference";
import { getDebitedWalletId, hasRefundEntry } from "@/lib/transactions/refund-wallet";
import { recordAuditLog } from "@/lib/security/audit";
import { notifyUser } from "@/lib/notifications/service";
import { saveReceipt } from "@/lib/transactions/receipt";
import { emailPurchaseReceipt } from "@/lib/receipts/email";
import { looksLikeNotFound, shouldEscalate } from "./rules";
import { refundScForTransaction, rewardReferrerOnFirstPurchase } from "@/lib/referrals/service";
import { KOBO_PER_SC, scSpendFromMetadata } from "@/lib/referrals/rules";
import { notifyBusinessOfTransaction } from "@/lib/webhooks/transaction-events";

const RECONCILABLE_TYPES: readonly string[] = ["DATA", "AIRTIME", "ELECTRICITY", "CABLE"];

export type ReconcileOutcome =
  | { outcome: "DELIVERED"; message: string }
  | { outcome: "FAILED_REFUNDED"; message: string; refundedKobo: number }
  | { outcome: "STILL_PENDING"; message: string; escalated: boolean }
  | { outcome: "NOT_FOUND"; message: string; escalated: boolean }
  | { outcome: "PROVIDER_ERROR"; message: string }
  | { outcome: "NOT_ELIGIBLE"; message: string };

/** `SYSTEM` for the scheduled job, `ADMIN:<userId>` when an admin presses "Requery". */
export type ReconcileActor = "SYSTEM" | `ADMIN:${string}`;

/**
 * Requery the provider that handled this purchase (the one on its latest attempt row). Falls back to the
 * current routing only when no attempt was recorded. Without this, changing a service's provider would send
 * old pending purchases to a provider that has never seen them.
 */
async function askProvider(transactionId: string, type: ServiceType, clientReference: string): Promise<ProviderTransactionStatus> {
  const [attempt] = await db
    .select({ name: providers.name })
    .from(providerTransactions)
    .innerJoin(providers, eq(providers.id, providerTransactions.providerId))
    .where(eq(providerTransactions.transactionId, transactionId))
    .orderBy(desc(providerTransactions.createdAt))
    .limit(1);

  const provider = (attempt && getProviderByName(attempt.name)) || getProviderForService(type);
  return provider.checkTransaction(clientReference);
}

async function walletToRefund(txn: { id: string; userId: string; businessId: string | null }): Promise<string | null> {
  // Prefer the wallet the purchase was really debited from; fall back to the owner lookup.
  const debited = await getDebitedWalletId(txn.id);
  if (debited) return debited;
  const ownerType = txn.businessId ? "BUSINESS" : "USER";
  const ownerId = txn.businessId ?? txn.userId;
  const row = await db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, ownerType), eq(wallets.ownerId, ownerId)) });
  return row?.id ?? null;
}

/**
 * Ask the provider what really happened to one PENDING_RECONCILIATION
 * purchase, and act ONLY on a conclusive answer:
 *   SUCCESS -> mark delivered, no refund
 *   FAILED  -> refund once, mark failed
 *   anything else -> leave it alone, count the attempt, and after
 *   ESCALATE_AFTER_REQUERIES inconclusive answers raise a risk event so a
 *   human picks it up instead of it looping forever.
 * Never refunds because of a timeout or silence (spec §7). Shared by the
 * scheduled job and the admin "Requery" button so both behave identically.
 */
export async function reconcileTransaction(transactionId: string, actor: ReconcileActor = "SYSTEM"): Promise<ReconcileOutcome> {
  const txn = await db.query.transactions.findFirst({ where: eq(transactions.id, transactionId) });
  if (!txn) return { outcome: "NOT_ELIGIBLE", message: "Transaction not found." };
  if (txn.status !== "PENDING_RECONCILIATION") {
    return { outcome: "NOT_ELIGIBLE", message: `This transaction is ${txn.status.toLowerCase().replace(/_/g, " ")}, so there is nothing to reconcile.` };
  }
  if (!RECONCILABLE_TYPES.includes(txn.type)) {
    return { outcome: "NOT_ELIGIBLE", message: "Provider requery is only supported for data, airtime, electricity and cable purchases." };
  }

  let status: ProviderTransactionStatus | null = null;
  let notFoundByHttp = false;
  try {
    status = await askProvider(txn.id, txn.type as ServiceType, txn.clientReference);
  } catch (err) {
    if (err instanceof ProviderHttpError && err.httpStatus === 404) {
      notFoundByHttp = true;
    } else {
      // An outage says nothing about the purchase, so it does NOT count toward escalation.
      const message = err instanceof Error ? err.message : "The provider could not be reached.";
      await db.insert(transactionEvents).values({
        transactionId,
        eventType: "REQUERY_ERROR",
        fromStatus: "PENDING_RECONCILIATION",
        toStatus: "PENDING_RECONCILIATION",
        actor,
        metadata: { error: message },
      });
      return { outcome: "PROVIDER_ERROR", message };
    }
  }

  if (status?.state === "SUCCESS") {
    const [moved] = await db
      .update(transactions)
      .set({ status: "SUCCESS", completedAt: new Date().toISOString() })
      .where(and(eq(transactions.id, transactionId), eq(transactions.status, "PENDING_RECONCILIATION")))
      .returning({ id: transactions.id });
    if (!moved) return { outcome: "NOT_ELIGIBLE", message: "Another process resolved this transaction first." };
    await saveReceipt(transactionId, status.receipt);

    await db.insert(transactionEvents).values({
      transactionId,
      eventType: "REQUERIED",
      fromStatus: "PENDING_RECONCILIATION",
      toStatus: "SUCCESS",
      actor,
      metadata: { providerMessage: status.providerMessage },
    });
    await notifyUser(txn.userId, "Transaction successful", purchaseSucceededBody(txn, txn.amountKobo), { transactionId }).catch(() => {});
    await emailPurchaseReceipt(transactionId);
    await notifyBusinessOfTransaction(txn, "transaction.success", "SUCCESS", { resolvedAfterPending: true });
    await rewardReferrerOnFirstPurchase(txn.userId, transactionId);
    return { outcome: "DELIVERED", message: status.providerMessage };
  }

  if (status?.state === "FAILED") {
    const walletId = await walletToRefund(txn);
    if (!walletId) return { outcome: "NOT_ELIGIBLE", message: "The provider says this failed, but no wallet was found to refund." };

    // A refund may already exist from another path; never pay twice.
    // Only the naira part goes to the wallet. Any SC part goes back to the SC balance.
    const scSpend = scSpendFromMetadata(txn.metadata);
    const nairaRefundKobo = txn.amountKobo - scSpend * KOBO_PER_SC;
    if (nairaRefundKobo > 0 && !(await hasRefundEntry(transactionId))) {
      try {
        await creditWalletRefund({
          walletId,
          amountKobo: nairaRefundKobo,
          reference: ledgerReferenceForTransaction(transactionId, "reconcile-refund"),
          description: "Refund: reconciliation confirmed the provider did not fulfil this purchase",
          relatedTransactionId: transactionId,
        });
      } catch (err) {
        if (!(err instanceof DuplicateReferenceError)) throw err; // already refunded by a racing run: fine
      }
    }
    if (scSpend > 0) {
      await refundScForTransaction(transactionId, txn.userId, scSpend);
    }

    const [failedNow] = await db
      .update(transactions)
      .set({ status: "FAILED", completedAt: new Date().toISOString() })
      .where(and(eq(transactions.id, transactionId), eq(transactions.status, "PENDING_RECONCILIATION")))
      .returning({ id: transactions.id });
    await db.insert(transactionEvents).values({
      transactionId,
      eventType: "REQUERIED",
      fromStatus: "PENDING_RECONCILIATION",
      toStatus: "FAILED",
      actor,
      metadata: { providerMessage: status.providerMessage, refunded: true },
    });
    await recordAuditLog({
      actor,
      action: "TRANSACTION_RECONCILED_FAILED_REFUNDED",
      entity: "transaction",
      entityId: transactionId,
    });
    await notifyUser(txn.userId, "Transaction unsuccessful", purchaseFailedBody(txn, txn.amountKobo), { transactionId }).catch(() => {});
    if (failedNow) {
      await notifyBusinessOfTransaction(txn, "transaction.failed", "FAILED", { resolvedAfterPending: true, refunded: true });
    }
    return { outcome: "FAILED_REFUNDED", message: status.providerMessage, refundedKobo: txn.amountKobo };
  }

  // Inconclusive: provider says pending / unknown, or has no record of the reference.
  const notFound = notFoundByHttp || looksLikeNotFound({ state: status?.state, message: status?.providerMessage });
  const message = notFound ? "The provider has no record of this reference." : (status?.providerMessage ?? "The provider is still processing this.");

  await db.insert(transactionEvents).values({
    transactionId,
    eventType: "REQUERIED",
    fromStatus: "PENDING_RECONCILIATION",
    toStatus: "PENDING_RECONCILIATION",
    actor,
    metadata: { state: status?.state ?? "NOT_FOUND", providerMessage: message, notFound },
  });

  const escalated = await escalateIfNeeded(txn, message);
  return notFound ? { outcome: "NOT_FOUND", message, escalated } : { outcome: "STILL_PENDING", message, escalated };
}

/** Raises ONE risk event per stuck transaction once it has been inconclusive too many times. */
async function escalateIfNeeded(txn: { id: string; userId: string; amountKobo: number }, lastMessage: string): Promise<boolean> {
  const [counts] = await db
    .select({
      inconclusive: sql<number>`count(*) filter (where ${transactionEvents.eventType} = 'REQUERIED' and ${transactionEvents.toStatus} = 'PENDING_RECONCILIATION')::int`,
      escalated: sql<number>`count(*) filter (where ${transactionEvents.eventType} = 'ESCALATED')::int`,
    })
    .from(transactionEvents)
    .where(eq(transactionEvents.transactionId, txn.id));

  if (!shouldEscalate(counts?.inconclusive ?? 0, (counts?.escalated ?? 0) > 0)) return false;

  await db.insert(transactionEvents).values({
    transactionId: txn.id,
    eventType: "ESCALATED",
    fromStatus: "PENDING_RECONCILIATION",
    toStatus: "PENDING_RECONCILIATION",
    actor: "SYSTEM",
    metadata: { requeries: counts?.inconclusive, lastMessage },
  });
  await db.insert(riskEvents).values({
    userId: txn.userId,
    eventType: "STUCK_TRANSACTION",
    severity: "MEDIUM",
    details: { transactionId: txn.id, amountKobo: txn.amountKobo, requeries: counts?.inconclusive, lastMessage },
  });
  return true;
}
