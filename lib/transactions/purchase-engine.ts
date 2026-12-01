import { eq } from "drizzle-orm";
import { db, type DbTx } from "@/lib/db";
import { transactions, transactionEvents, providerTransactions } from "@/lib/db/schema";
import { postLedgerEntry } from "@/lib/ledger/service";
import { getProviderForService, type ServiceType } from "@/lib/providers/router";
import { generateClientReference, generateProviderIdempotencyKey, ledgerReferenceForTransaction } from "./reference";
import { ProviderTimeoutError, ProviderHttpError } from "@/lib/providers/errors";
import { resolveProviderRowId } from "@/lib/providers/registry-lookup";
import { assertServiceAvailable, ServiceUnavailableError } from "@/lib/settings/service";
import { saveReceipt } from "./receipt";
import { finalizeSuccess, finalizeFailureWithRefund, markPendingReconciliation, type PurchaseResult } from "./finalize";
import { spendScForPurchase } from "@/lib/referrals/service";
import { KOBO_PER_SC } from "@/lib/referrals/rules";
import type { ProviderTransactionResult, VTUProvider } from "@/lib/providers/types";

export interface GenericPurchaseInput {
  userId: string;
  walletId: string;
  businessId?: string;
  type: "AIRTIME" | "ELECTRICITY" | "CABLE";
  serviceType: ServiceType; // which provider-router bucket this uses
  service: string; // e.g. "MTN_AIRTIME", "IKEDC_PREPAID"
  amountKobo: number; // already resolved by the caller (spec §10 — never trust a client amount)
  /** Whole SC used to pay part of `amountKobo` (1 SC = ₦1). Only airtime and data pass this. */
  scSpend?: number;
  metadata?: Record<string, unknown>;
  /** Set by the B2B API layer from the caller's `Idempotency-Key` header (spec §28). */
  idempotencyKeyOverride?: string;
  /** Given the resolved provider, actually make the purchase call. */
  callProvider: (provider: VTUProvider, clientReference: string, idempotencyKey: string) => Promise<ProviderTransactionResult>;
}

/**
 * The shared engine behind lib/transactions/{airtime,electricity,cable}-
 * purchase.ts. See data-purchase.ts's doc comment for the full
 * rationale — this is the exact same shape, parameterized so it
 * doesn't care which provider method it's calling.
 */
export async function executeGenericPurchase(input: GenericPurchaseInput): Promise<PurchaseResult> {
  if (input.amountKobo <= 0) {
    throw new Error("Purchase amount must be greater than zero");
  }
  const scSpend = input.scSpend ?? 0;
  if (!Number.isInteger(scSpend) || scSpend < 0 || scSpend * KOBO_PER_SC > input.amountKobo) {
    throw new RangeError("SC used must be a whole number no larger than the purchase price");
  }
  const nairaKobo = input.amountKobo - scSpend * KOBO_PER_SC;
  // Before anything else: if this throws, no money has moved.
  await assertServiceAvailable(input.type);

  // Resolve the provider BEFORE debiting. If it can't be built (e.g. VTpass keys not configured yet),
  // fail now, while no money has moved, instead of after the wallet has already been charged.
  let provider: VTUProvider;
  try {
    provider = getProviderForService(input.serviceType);
  } catch (err) {
    console.error(`[purchase] provider for ${input.serviceType} is not available`, err);
    throw new ServiceUnavailableError(input.type, "This service isn't available right now.");
  }

  // Same rule for the provider's database row (created by `npm run db:seed`). It is needed again after
  // the provider call, and failing THERE would leave the wallet debited behind a 500 that wrongly says
  // "not charged". Look it up now, while no money has moved.
  let providerRowId: string;
  try {
    providerRowId = await resolveProviderRowId(provider.name);
  } catch (err) {
    console.error(`[purchase] provider row for ${provider.name} is missing — run \`npm run db:seed\``, err);
    throw new ServiceUnavailableError(input.type, "This service isn't available right now.");
  }

  const clientReference = generateClientReference(input.type);

  const transactionId = await db.transaction(async (tx: DbTx) => {
    const [txnRow] = await tx
      .insert(transactions)
      .values({
        userId: input.userId,
        businessId: input.businessId,
        type: input.type,
        service: input.service,
        clientReference,
        idempotencyKey: input.idempotencyKeyOverride ?? clientReference,
        amountKobo: input.amountKobo,
        currency: "NGN",
        status: "PENDING",
        metadata: scSpend > 0 ? { ...input.metadata, scSpend } : input.metadata,
      })
      .returning();

    if (!txnRow) throw new Error("Failed to create transaction row");

    if (nairaKobo > 0) {
      await postLedgerEntry(tx, {
        walletId: input.walletId,
        entryType: "DEBIT",
        amountKobo: nairaKobo,
        reference: ledgerReferenceForTransaction(txnRow.id, "debit"),
        description: `${input.service} purchase`,
        relatedTransactionId: txnRow.id,
        metadata: { clientReference },
      });
    }
    await spendScForPurchase(tx, {
      userId: input.userId,
      transactionId: txnRow.id,
      scSpend,
      description: `${input.service} purchase (SC)`,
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

  const idempotencyKey = generateProviderIdempotencyKey(input.type.toLowerCase(), transactionId);

  try {
    const result = await input.callProvider(provider, clientReference, idempotencyKey);

    await db.insert(providerTransactions).values({
      transactionId,
      providerId: providerRowId,
      providerReference: result.providerReference,
      clientReference,
      idempotencyKey,
      responsePayload: result.raw,
      succeeded: result.state === "SUCCESS",
      errorMessage: result.state === "FAILED" ? result.providerMessage : undefined,
    });

    if (result.state === "SUCCESS") {
      await saveReceipt(transactionId, result.receipt);
      return finalizeSuccess(transactionId, input.amountKobo, result.providerCostKobo, result.providerMessage);
    }
    if (result.state === "FAILED") {
      return finalizeFailureWithRefund(transactionId, input.walletId, input.amountKobo, result.providerMessage);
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
      providerId: providerRowId,
      clientReference,
      idempotencyKey,
      succeeded: null,
      errorMessage: message,
    });

    return markPendingReconciliation(transactionId, message);
  }
}
