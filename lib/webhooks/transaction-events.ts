import { dispatchWebhookEvent, type WebhookEvent } from "./dispatch";

/**
 * Sends a transaction event to the business that owns the transaction, for outcomes that happen AFTER
 * the original API request has returned (reconciliation, admin mark-delivered, refunds). Consumer
 * transactions have no businessId and are skipped. Never throws: a webhook problem must not undo or
 * fail the status change that triggered it.
 */
export async function notifyBusinessOfTransaction(
  txn: { id: string; businessId: string | null; amountKobo: number },
  event: WebhookEvent,
  status: string,
  extra: Record<string, unknown> = {}
): Promise<void> {
  if (!txn.businessId) return;
  try {
    await dispatchWebhookEvent(txn.businessId, event, {
      transactionId: txn.id,
      status,
      amountKobo: txn.amountKobo,
      environment: "LIVE",
      ...extra,
    });
  } catch (err) {
    console.error("[webhooks] failed to notify business of transaction", txn.id, err);
  }
}
