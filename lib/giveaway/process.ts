import { and, eq, inArray, sql } from "drizzle-orm";
import { db, type DbTx } from "@/lib/db";
import { giveaways, giveawayRecipients, serviceProducts, transactions, transactionEvents } from "@/lib/db/schema";
import { postLedgerEntry } from "@/lib/ledger/service";
import { getProviderForService } from "@/lib/providers/router";
import { resolveProviderRowId } from "@/lib/providers/registry-lookup";
import { runWithConcurrencyLimit } from "@/lib/concurrency/pool";
import { ledgerReferenceForTransaction } from "@/lib/transactions/reference";
import { toLocalFormat } from "@/lib/security/phone";
import { env } from "@/lib/env";
import { ProviderTimeoutError, ProviderHttpError } from "@/lib/providers/errors";
import { notifyUser } from "@/lib/notifications/service";
import { assertServiceAvailable, ServiceUnavailableError } from "@/lib/settings/service";

export type GiveawayRecipientRow = typeof giveawayRecipients.$inferSelect;
export type GiveawayRow = typeof giveaways.$inferSelect;
type Network = "MTN" | "GLO" | "AIRTEL" | "9MOBILE";

/**
 * The network a recipient's airtime or data goes to. New Giveaways set it per recipient (detected from the number).
 * Older single-network Giveaways have it only on the giveaway, so fall back to that.
 */
export function recipientNetwork(giveaway: GiveawayRow, recipient: GiveawayRecipientRow): Network {
  const network = recipient.network ?? giveaway.network;
  if (!network) throw new Error(`Giveaway recipient ${recipient.id} has no network`);
  return network;
}

/** The plan a recipient's data goes to: their own plan, or the giveaway's for older single-plan Giveaways. */
function recipientServiceProductId(giveaway: GiveawayRow, recipient: GiveawayRecipientRow): string | null {
  return recipient.serviceProductId ?? giveaway.serviceProductId ?? null;
}

export interface ProcessBatchResult {
  giveawayId: string;
  claimed: number;
  succeeded: number;
  failed: number;
  pendingReconciliation: number;
  giveawayStatus: GiveawayRow["status"];
  remainingPending: number;
}

/**
 * Claims up to `batchSize` PENDING recipients for this Giveaway using
 * `FOR UPDATE SKIP LOCKED`, so multiple concurrent invocations (a retry
 * request racing a cron tick, say) never claim the same recipient twice
 * — each just picks up whatever's left unlocked. This is what makes it
 * safe to call this function repeatedly / concurrently instead of
 * needing a single long-running worker (spec §16).
 */
async function claimBatch(giveawayId: string, batchSize: number): Promise<GiveawayRecipientRow[]> {
  return db.transaction(async (tx: DbTx) => {
    const claimable = await tx.execute(sql`
      SELECT id FROM giveaway_recipients
      WHERE giveaway_id = ${giveawayId} AND status = 'PENDING'
      ORDER BY created_at
      LIMIT ${batchSize}
      FOR UPDATE SKIP LOCKED
    `);

    const ids = (claimable.rows as { id: string }[]).map((r) => r.id);
    if (ids.length === 0) return [];

    await tx
      .update(giveawayRecipients)
      .set({ status: "PROCESSING" })
      .where(inArray(giveawayRecipients.id, ids));

    return tx.select().from(giveawayRecipients).where(inArray(giveawayRecipients.id, ids));
  });
}

/**
 * Processes one batch of a Giveaway (spec §16's job diagram). Intended
 * to be called repeatedly — from a "process next batch" route the
 * client polls after confirming, and/or from a cron sweep
 * (process-giveaways) that picks up any Giveaway still short of
 * COMPLETED — until `remainingPending` reaches 0.
 */
export async function processGiveawayBatch(giveawayId: string): Promise<ProcessBatchResult> {
  const giveaway = await db.query.giveaways.findFirst({ where: eq(giveaways.id, giveawayId) });
  if (!giveaway) throw new Error(`Giveaway ${giveawayId} not found`);
  if (giveaway.status === "DRAFT") {
    throw new Error(`Giveaway ${giveawayId} has not had funds reserved yet`);
  }

  // If an admin has paused the service mid-Giveaway, hold: claim nothing,
  // change nothing. Funds stay reserved and the cron sweep resumes the
  // Giveaway once the service is back. (Reconciliation is deliberately
  // NOT gated — confirming what already happened must always run.)
  try {
    await assertServiceAvailable("GIVEAWAY");
    await assertServiceAvailable(giveaway.type === "DATA" ? "DATA" : "AIRTIME");
  } catch (err) {
    if (err instanceof ServiceUnavailableError) {
      const [pendingRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(giveawayRecipients)
        .where(and(eq(giveawayRecipients.giveawayId, giveawayId), eq(giveawayRecipients.status, "PENDING")));
      return {
        giveawayId,
        claimed: 0,
        succeeded: 0,
        failed: 0,
        pendingReconciliation: 0,
        giveawayStatus: giveaway.status,
        remainingPending: pendingRow?.count ?? 0,
      };
    }
    throw err;
  }

  if (giveaway.status === "FUNDS_RESERVED") {
    await db.update(giveaways).set({ status: "PROCESSING" }).where(eq(giveaways.id, giveawayId));
  }

  const batch = await claimBatch(giveawayId, env.MAX_CONCURRENT_PROVIDER_REQUESTS);

  // Each recipient may have its own plan (multi-network Giveaways), so look up the provider plan id per plan in this batch.
  const providerPlanIds = new Map<string, string>();
  if (giveaway.type === "DATA") {
    const planIds = new Set<string>();
    for (const recipient of batch) {
      const planId = recipientServiceProductId(giveaway, recipient);
      if (!planId) throw new Error(`Giveaway ${giveawayId} is DATA type but a recipient has no plan`);
      planIds.add(planId);
    }
    for (const planId of planIds) {
      const product = await db.query.serviceProducts.findFirst({ where: eq(serviceProducts.id, planId) });
      if (!product) throw new Error(`Service product ${planId} not found`);
      providerPlanIds.set(planId, product.providerPlanId);
    }
  }

  const outcomes = await runWithConcurrencyLimit(batch, env.MAX_CONCURRENT_PROVIDER_REQUESTS, (recipient) => {
    const planId = giveaway.type === "DATA" ? recipientServiceProductId(giveaway, recipient) : null;
    const providerPlanId = planId ? providerPlanIds.get(planId) : undefined;
    return processOneRecipient(giveaway, recipient, providerPlanId);
  });

  const succeeded = outcomes.filter((o) => o === "SUCCESS").length;
  const failed = outcomes.filter((o) => o === "FAILED").length;
  const pendingReconciliation = outcomes.filter((o) => o === "PENDING_RECONCILIATION").length;

  const remainingPending = await countUnsettledRecipients(giveawayId);

  const finalStatus = await maybeFinalizeGiveaway(giveawayId);

  return {
    giveawayId,
    claimed: batch.length,
    succeeded,
    failed,
    pendingReconciliation,
    giveawayStatus: finalStatus,
    remainingPending,
  };
}

async function processOneRecipient(
  giveaway: GiveawayRow,
  recipient: GiveawayRecipientRow,
  providerPlanId: string | undefined
): Promise<"SUCCESS" | "FAILED" | "PENDING_RECONCILIATION"> {
  const network = recipientNetwork(giveaway, recipient);
  const localPhone = toLocalFormat(recipient.normalizedPhoneNumber);
  const provider = getProviderForService(giveaway.type === "DATA" ? "DATA" : "AIRTIME");

  try {
    const result =
      giveaway.type === "DATA"
        ? await provider.purchaseData({
            network,
            localPhoneNumber: localPhone,
            providerPlanId: providerPlanId as string,
            clientReference: recipient.clientReference,
            idempotencyKey: recipient.idempotencyKey,
          })
        : await provider.purchaseAirtime({
            network,
            localPhoneNumber: localPhone,
            amountKobo: recipient.amountKobo,
            clientReference: recipient.clientReference,
            idempotencyKey: recipient.idempotencyKey,
          });

    const providerRowId = await resolveProviderRowId(provider.name);

    if (result.state === "SUCCESS") {
      await settleRecipientSuccess(giveaway, recipient, providerRowId, result.providerCostKobo, result.providerMessage, result.providerReference, result.raw);
      return "SUCCESS";
    }
    if (result.state === "FAILED") {
      await settleRecipientFailure(giveaway, recipient, providerRowId, result.providerMessage, result.raw);
      return "FAILED";
    }
    await settleRecipientPending(recipient, providerRowId, result.providerMessage, result.raw);
    return "PENDING_RECONCILIATION";
  } catch (err) {
    const message =
      err instanceof ProviderTimeoutError
        ? "Provider request timed out — awaiting reconciliation"
        : err instanceof ProviderHttpError
          ? `Provider HTTP error: ${err.providerMessage}`
          : err instanceof Error
            ? err.message
            : "Unknown provider error";

    try {
      const providerRowId = await resolveProviderRowId(provider.name);
      await settleRecipientPending(recipient, providerRowId, message, {});
    } catch (recordErr) {
      // Writing the reconciliation record failed. Still move the recipient out of PROCESSING, so the
      // stale-recovery job doesn't have to find it.
      console.error("[giveaway] could not record pending recipient", { recipientId: recipient.id, recordErr });
      await db
        .update(giveawayRecipients)
        .set({ status: "PENDING_RECONCILIATION" })
        .where(eq(giveawayRecipients.id, recipient.id))
        .catch(() => {});
    }
    return "PENDING_RECONCILIATION";
  }
}

/** Success: release the recipient's slice of the reservation, then debit it for real via a proper transactions row. */
export async function settleRecipientSuccess(
  giveaway: GiveawayRow,
  recipient: GiveawayRecipientRow,
  providerRowId: string,
  providerCostKobo: number | null,
  providerMessage: string,
  providerReference: string | null,
  raw: Record<string, unknown>
): Promise<void> {
  await db.transaction(async (tx: DbTx) => {
    const [txnRow] = await tx
      .insert(transactions)
      .values({
        userId: giveaway.userId,
        businessId: giveaway.businessId ?? undefined,
        type: "GIVEAWAY",
        service: `${recipientNetwork(giveaway, recipient)}_${giveaway.type}`,
        providerCostKobo: providerCostKobo ?? undefined,
        profitKobo: providerCostKobo != null ? recipient.amountKobo - providerCostKobo : undefined,
        clientReference: recipient.clientReference,
        idempotencyKey: recipient.idempotencyKey,
        amountKobo: recipient.amountKobo,
        status: "SUCCESS",
        completedAt: new Date().toISOString(),
        metadata: { giveawayId: giveaway.id, recipientId: recipient.id },
      })
      .returning();
    if (!txnRow) throw new Error("Failed to create transaction row for Giveaway recipient");

    const walletId = await walletIdForGiveaway(tx, giveaway);

    // Two ledger legs, both auditable: release the hold back to
    // spendable, then debit it for the actual purchase. Net balance
    // effect is identical to a single debit, but this keeps every
    // reservation's lifecycle fully visible in wallet_ledger.
    await postLedgerEntry(tx, {
      walletId,
      entryType: "RESERVATION_RELEASE",
      amountKobo: recipient.amountKobo,
      reference: ledgerReferenceForTransaction(recipient.id, "release"),
      description: "Giveaway reservation released ahead of settlement",
      relatedTransactionId: txnRow.id,
    });
    await postLedgerEntry(tx, {
      walletId,
      entryType: "DEBIT",
      amountKobo: recipient.amountKobo,
      reference: ledgerReferenceForTransaction(recipient.id, "debit"),
      description: `Giveaway recipient settled: ${recipient.normalizedPhoneNumber}`,
      relatedTransactionId: txnRow.id,
    });

    await tx
      .update(giveawayRecipients)
      .set({ status: "SUCCESS", transactionId: txnRow.id, providerReference, completedAt: new Date().toISOString() })
      .where(eq(giveawayRecipients.id, recipient.id));

    await tx
      .update(giveaways)
      .set({ successfulAmountKobo: sql`${giveaways.successfulAmountKobo} + ${recipient.amountKobo}` })
      .where(eq(giveaways.id, giveaway.id));

    await tx.insert(transactionEvents).values({
      transactionId: txnRow.id,
      eventType: "STATUS_CHANGED",
      fromStatus: "PENDING",
      toStatus: "SUCCESS",
      actor: "SYSTEM",
      metadata: { providerMessage, giveawayId: giveaway.id },
    });

    const { providerTransactions } = await import("@/lib/db/schema");
    await tx.insert(providerTransactions).values({
      transactionId: txnRow.id,
      providerId: providerRowId,
      providerReference,
      clientReference: recipient.clientReference,
      idempotencyKey: recipient.idempotencyKey,
      responsePayload: raw,
      succeeded: true,
    });
  });
}

/** Conclusive failure: release the hold back to spendable balance — the recipient was never actually charged. */
export async function settleRecipientFailure(
  giveaway: GiveawayRow,
  recipient: GiveawayRecipientRow,
  providerRowId: string,
  failureReason: string,
  raw: Record<string, unknown>
): Promise<void> {
  await db.transaction(async (tx: DbTx) => {
    await postLedgerEntry(tx, {
      walletId: await walletIdForGiveaway(tx, giveaway),
      entryType: "RESERVATION_RELEASE",
      amountKobo: recipient.amountKobo,
      reference: ledgerReferenceForTransaction(recipient.id, "release-failed"),
      description: `Giveaway recipient failed, funds released: ${recipient.normalizedPhoneNumber}`,
    });

    await tx
      .update(giveawayRecipients)
      .set({ status: "FAILED", failureReason, completedAt: new Date().toISOString() })
      .where(eq(giveawayRecipients.id, recipient.id));

    await tx
      .update(giveaways)
      .set({ refundedAmountKobo: sql`${giveaways.refundedAmountKobo} + ${recipient.amountKobo}` })
      .where(eq(giveaways.id, giveaway.id));

    const { providerTransactions } = await import("@/lib/db/schema");
    await tx.insert(providerTransactions).values({
      transactionId: null, // no transactions row exists for a never-fulfilled recipient
      providerId: providerRowId,
      clientReference: recipient.clientReference,
      idempotencyKey: recipient.idempotencyKey,
      requestPayload: { giveawayRecipientId: recipient.id },
      responsePayload: raw,
      succeeded: false,
      errorMessage: failureReason,
    });
  });
}

/** Ambiguous/timeout outcome: leave the reservation untouched, flag for reconciliation. Never guess here. */
async function settleRecipientPending(
  recipient: GiveawayRecipientRow,
  providerRowId: string,
  message: string,
  raw: Record<string, unknown>
): Promise<void> {
  await db.update(giveawayRecipients).set({ status: "PENDING_RECONCILIATION" }).where(eq(giveawayRecipients.id, recipient.id));

  const { providerTransactions } = await import("@/lib/db/schema");
  await db.insert(providerTransactions).values({
    transactionId: null, // no settled transaction exists yet for a pending recipient
    providerId: providerRowId,
    clientReference: recipient.clientReference,
    idempotencyKey: recipient.idempotencyKey,
    requestPayload: { giveawayRecipientId: recipient.id },
    responsePayload: raw,
    succeeded: null,
    errorMessage: message,
  });
}

export async function walletIdForGiveaway(tx: DbTx, giveaway: GiveawayRow): Promise<string> {
  const { wallets } = await import("@/lib/db/schema");
  const ownerType = giveaway.businessId ? "BUSINESS" : "USER";
  const ownerId = giveaway.businessId ?? giveaway.userId;
  const [row] = await tx.select().from(wallets).where(and(eq(wallets.ownerType, ownerType), eq(wallets.ownerId, ownerId)));
  if (!row) throw new Error(`No wallet found for ${ownerType}:${ownerId}`);
  return row.id;
}

/**
 * Recipients that are not yet settled: PENDING (not sent), PROCESSING (claimed by a batch that is still
 * running, possibly a concurrent one), or PENDING_RECONCILIATION (provider outcome unknown).
 */
async function countUnsettledRecipients(giveawayId: string): Promise<number> {
  const rows = await db
    .select({ status: giveawayRecipients.status, count: sql<number>`count(*)::int` })
    .from(giveawayRecipients)
    .where(eq(giveawayRecipients.giveawayId, giveawayId))
    .groupBy(giveawayRecipients.status);
  return rows
    .filter((r) => r.status === "PENDING" || r.status === "PROCESSING" || r.status === "PENDING_RECONCILIATION")
    .reduce((sum, r) => sum + r.count, 0);
}

/**
 * Moves the giveaway to a terminal status only when EVERY recipient is settled (SUCCESS or FAILED).
 * The check counts recipients itself rather than trusting a count from the caller: a batch running
 * concurrently holds its recipients as PROCESSING, and finalizing while those are open marked the
 * giveaway COMPLETED while transactions were still pending.
 */
export async function maybeFinalizeGiveaway(giveawayId: string): Promise<GiveawayRow["status"]> {
  if ((await countUnsettledRecipients(giveawayId)) > 0) return "PROCESSING";

  const counts = await db
    .select({ status: giveawayRecipients.status, count: sql<number>`count(*)::int` })
    .from(giveawayRecipients)
    .where(eq(giveawayRecipients.giveawayId, giveawayId))
    .groupBy(giveawayRecipients.status);

  const successCount = counts.find((c) => c.status === "SUCCESS")?.count ?? 0;
  const failedCount = counts.find((c) => c.status === "FAILED")?.count ?? 0;
  const total = successCount + failedCount;

  const finalStatus = failedCount === 0 ? "COMPLETED" : successCount === 0 ? "FAILED" : "PARTIALLY_COMPLETED";

  const [giveawayRow] = await db
    .update(giveaways)
    .set({ status: finalStatus, completedAt: new Date().toISOString() })
    .where(eq(giveaways.id, giveawayId))
    .returning({ userId: giveaways.userId });

  if (giveawayRow) {
    const message =
      finalStatus === "COMPLETED"
        ? `Your Giveaway to ${total} recipients is complete.`
        : `Your Giveaway finished: ${successCount} succeeded, ${failedCount} failed and were refunded.`;
    await notifyUser(giveawayRow.userId, "Giveaway completed", message, { giveawayId });
  }

  return finalStatus;
}
