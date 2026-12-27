import { eq } from "drizzle-orm";
import { db, type DbTx } from "@/lib/db";
import { transactions, transactionEvents, providerTransactions } from "@/lib/db/schema";
import { postLedgerEntry } from "@/lib/ledger/service";
import { resolvePrice, type PriceTier, type ResolvedPrice } from "@/lib/pricing/service";
import { getProviderForService } from "@/lib/providers/router";
import { normalizeNigerianPhone, toLocalFormat } from "@/lib/security/phone";
import { generateClientReference, generateProviderIdempotencyKey, ledgerReferenceForTransaction } from "./reference";
import { ProviderTimeoutError, ProviderHttpError } from "@/lib/providers/errors";
import { resolveProviderRowId } from "@/lib/providers/registry-lookup";
import { assertServiceAvailable } from "@/lib/settings/service";
import { finalizeSuccess, finalizeFailureWithRefund, markPendingReconciliation, type PurchaseResult } from "./finalize";
import { spendScForPurchase } from "@/lib/referrals/service";
import { KOBO_PER_SC } from "@/lib/referrals/rules";

export interface PurchaseDataInput {
  userId: string;
  walletId: string;
  businessId?: string;
  serviceProductId: string;
  providerPlanId: string; // e.g. Boltnet's plan id, from the service_products row
  network: "MTN" | "GLO" | "AIRTEL" | "9MOBILE";
  rawPhoneNumber: string;
  /** True if the recipient's number was ported from another network. Passed to the provider; defaults to false. */
  isPortedNumber?: boolean;
  priceTier: PriceTier;
  /** Price already worked out by the caller (e.g. merchant pricing). When set, it is used instead of resolving the tier again. */
  resolvedPrice?: ResolvedPrice;
  /** Set when an approved merchant bought this plan at merchant pricing. Recorded on the transaction. */
  merchantId?: string | null;
  /** Whole SC paying part of the plan price (1 SC = ₦1). The rest is charged in naira. */
  scSpend?: number;
  /** Set by the B2B API layer from the caller's `Idempotency-Key` header (spec §28) — see lib/transactions/idempotency-guard.ts. */
  idempotencyKeyOverride?: string;
}

export type PurchaseDataResult = PurchaseResult;

/**
 * The reference implementation of the flow diagrammed in spec §84:
 * customer -> our API -> wallet/ledger -> transaction engine -> provider
 * router -> provider. lib/transactions/airtime-purchase.ts,
 * electricity-purchase.ts and cable-purchase.ts follow this exact same
 * shape, sharing finalizeSuccess/finalizeFailureWithRefund/
 * markPendingReconciliation from ./finalize.ts:
 *
 *   1. Resolve price server-side (never trust a client-supplied amount).
 *   2. In ONE db.transaction: insert the transactions row AND debit the
 *      wallet via postLedgerEntry, using the transaction's own id as
 *      the ledger reference. If the wallet has insufficient funds, the
 *      whole thing rolls back — no transactions row is left behind.
 *   3. Only after that commits, call the provider (a network call must
 *      never happen while holding the wallet row lock from step 2).
 *   4. Map the provider's outcome to SUCCESS / FAILED / PENDING:
 *      - SUCCESS: mark the transaction complete, record profit.
 *      - FAILED (provider conclusively did not fulfil): refund.
 *      - TIMEOUT / PENDING / anything ambiguous: PENDING_RECONCILIATION,
 *        no refund yet — see lib/reconciliation/data.ts. Never refund
 *        here on an ambiguous outcome (spec §6, §7, §17).
 */
export async function purchaseData(input: PurchaseDataInput): Promise<PurchaseDataResult> {
  // Before anything else: if this throws, no money has moved.
  await assertServiceAvailable("DATA");

  const normalizedPhone = normalizeNigerianPhone(input.rawPhoneNumber);
  if (!normalizedPhone) {
    throw new Error(`Invalid Nigerian phone number: ${input.rawPhoneNumber}`);
  }
  const localPhone = toLocalFormat(normalizedPhone);

  const price = input.resolvedPrice ?? (await resolvePrice(input.serviceProductId, input.priceTier));
  const scSpend = input.scSpend ?? 0;
  if (!Number.isInteger(scSpend) || scSpend < 0 || scSpend * KOBO_PER_SC > price.priceKobo) {
    throw new RangeError("SC used must be a whole number no larger than the plan price");
  }
  const nairaKobo = price.priceKobo - scSpend * KOBO_PER_SC;
  const clientReference = generateClientReference("DATA");

  const transactionId = await db.transaction(async (tx: DbTx) => {
    const [txnRow] = await tx
      .insert(transactions)
      .values({
        userId: input.userId,
        businessId: input.businessId,
        type: "DATA",
        service: `${input.network}_DATA`,
        clientReference,
        idempotencyKey: input.idempotencyKeyOverride ?? clientReference,
        amountKobo: price.priceKobo,
        currency: "NGN",
        status: "PENDING",
        metadata: {
          recipient: localPhone,
          serviceProductId: input.serviceProductId,
          network: input.network,
          priceTier: input.merchantId ? "merchant" : input.priceTier,
          ...(input.merchantId ? { merchantId: input.merchantId } : {}),
          ...(scSpend > 0 ? { scSpend } : {}),
        },
      })
      .returning();

    if (!txnRow) throw new Error("Failed to create transaction row");

    if (nairaKobo > 0) {
      await postLedgerEntry(tx, {
        walletId: input.walletId,
        entryType: "DEBIT",
        amountKobo: nairaKobo,
        reference: ledgerReferenceForTransaction(txnRow.id, "debit"),
        description: `${input.network} data purchase`,
        relatedTransactionId: txnRow.id,
        metadata: { clientReference },
      });
    }
    await spendScForPurchase(tx, {
      userId: input.userId,
      transactionId: txnRow.id,
      scSpend,
      description: `${input.network} data purchase (SC)`,
    });

    await tx.update(transactions).set({ status: "PROCESSING" }).where(eq(transactions.id, txnRow.id));
    await tx.insert(transactionEvents).values({
      transactionId: txnRow.id,
      eventType: "STATUS_CHANGED",
      fromStatus: "PENDING",
      toStatus: "PROCESSING",
      actor: `USER:${input.userId}`,
    });

    return txnRow.id;
  });

  const provider = getProviderForService("DATA");
  const idempotencyKey = generateProviderIdempotencyKey("data", transactionId);

  try {
    const result = await provider.purchaseData({
      network: input.network,
      localPhoneNumber: localPhone,
      isPortedNumber: input.isPortedNumber ?? false,
      providerPlanId: input.providerPlanId,
      clientReference,
      idempotencyKey,
    });

    await db.insert(providerTransactions).values({
      transactionId,
      providerId: await resolveProviderRowId(provider.name),
      providerReference: result.providerReference,
      clientReference,
      idempotencyKey,
      responsePayload: result.raw,
      succeeded: result.state === "SUCCESS",
      errorMessage: result.state === "FAILED" ? result.providerMessage : undefined,
    });

    if (result.state === "SUCCESS") {
      return finalizeSuccess(transactionId, price.priceKobo, result.providerCostKobo, result.providerMessage);
    }
    if (result.state === "FAILED") {
      return finalizeFailureWithRefund(transactionId, input.walletId, price.priceKobo, result.providerMessage);
    }
    return markPendingReconciliation(transactionId, result.providerMessage);
  } catch (err) {
    const message =
      err instanceof ProviderTimeoutError
        ? "Provider request timed out — awaiting reconciliation"
        : err instanceof ProviderHttpError
          ? `Provider HTTP error: ${err.providerMessage}`
          : err instanceof Error
            ? err.message
            : "Unknown provider error";

    await db.insert(providerTransactions).values({
      transactionId,
      providerId: await resolveProviderRowId(provider.name),
      clientReference,
      idempotencyKey,
      succeeded: null,
      errorMessage: message,
    });

    return markPendingReconciliation(transactionId, message);
  }
}
