import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { giveaways, giveawayRecipients, transactions } from "@/lib/db/schema";
import { settleRecipientFailure, settleRecipientSuccess } from "@/lib/giveaway/process";
import { resolveProviderRowId } from "@/lib/providers/registry-lookup";
import { finalizeFailureWithRefund, finalizeSuccess } from "@/lib/transactions/finalize";
import { getDebitedWalletId, hasRefundEntry } from "@/lib/transactions/refund-wallet";

export interface SmartteckEvent {
  event?: string;
  event_type?: string;
  data?: { reference?: string; amount?: string | number; status?: string; id?: number };
  metadata?: Record<string, unknown>;
}

export type SmartteckEventResult = "SETTLED" | "ALREADY_SETTLED" | "UNKNOWN_REFERENCE" | "IGNORED";

/**
 * Settles a PENDING data purchase from SmartTeck's webhook. Only transaction.success and
 * transaction.failed change money; other events are acknowledged and ignored. The reference is
 * SmartTeck's `ident` (DT...), stored as providerReference when the purchase is made.
 */
export async function handleSmartteckEvent(event: SmartteckEvent): Promise<SmartteckEventResult> {
  const name = event.event ?? event.event_type;
  const reference = event.data?.reference;
  if (!reference) return "IGNORED";

  const outcome = name === "transaction.success" ? "SUCCESS" : name === "transaction.failed" ? "FAILED" : null;
  if (!outcome) return "IGNORED";

  const providerCostKobo =
    event.data?.amount !== undefined && Number.isFinite(Number(event.data.amount))
      ? Math.round(Number(event.data.amount) * 100)
      : null;
  const reason = typeof event.metadata?.failure_reason === "string" ? event.metadata.failure_reason : null;
  const message = outcome === "SUCCESS" ? "Delivered by SmartTeck" : reason ?? "Failed at SmartTeck";

  const [txn] = await db
    .select()
    .from(transactions)
    .where(eq(transactions.providerReference, reference))
    .limit(1);

  if (txn) {
    if (txn.status !== "PENDING_RECONCILIATION") return "ALREADY_SETTLED";

    if (outcome === "SUCCESS") {
      await finalizeSuccess(txn.id, txn.amountKobo, providerCostKobo, message);
      return "SETTLED";
    }

    if (await hasRefundEntry(txn.id)) return "ALREADY_SETTLED";
    const walletId = await getDebitedWalletId(txn.id);
    if (!walletId) throw new Error(`No debited wallet found for transaction ${txn.id}`);
    await finalizeFailureWithRefund(txn.id, walletId, txn.amountKobo, message);
    return "SETTLED";
  }

  const [recipient] = await db
    .select()
    .from(giveawayRecipients)
    .where(eq(giveawayRecipients.providerReference, reference))
    .limit(1);

  if (recipient) {
    if (recipient.status !== "PENDING") return "ALREADY_SETTLED";

    const [giveaway] = await db.select().from(giveaways).where(eq(giveaways.id, recipient.giveawayId)).limit(1);
    if (!giveaway) throw new Error(`Giveaway ${recipient.giveawayId} not found for recipient ${recipient.id}`);

    const providerRowId = await resolveProviderRowId("SMARTTECK");
    if (outcome === "SUCCESS") {
      await settleRecipientSuccess(giveaway, recipient, providerRowId, providerCostKobo, message, reference, event as unknown as Record<string, unknown>);
    } else {
      await settleRecipientFailure(giveaway, recipient, providerRowId, message, event as unknown as Record<string, unknown>);
    }
    return "SETTLED";
  }

  return "UNKNOWN_REFERENCE";
}
