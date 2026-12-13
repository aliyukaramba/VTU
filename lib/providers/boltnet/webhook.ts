import { timingSafeEqual } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { providerTransactions, transactions } from "@/lib/db/schema";
import { reconcileTransaction } from "@/lib/reconciliation/transaction";

/**
 * Boltnet webhook handling.
 *
 * Boltnet's docs don't say how webhooks are signed, so this never trusts the body. The body only says
 * "something happened to purchase X". The status is then fetched from Boltnet's lookup API by
 * reconcileTransaction, and that is the only thing that can settle a purchase. A forged webhook can
 * therefore make us ask Boltnet a question, but cannot make us mark anything as delivered or refunded.
 *
 * Access is limited by a secret token in the webhook URL (BOLTNET_WEBHOOK_SECRET). Requests without the
 * right token are refused before the body is read.
 */

export type BoltnetWebhookOutcome =
  | { status: 200; message: string; action: "IGNORED" | "ALREADY_FINAL" | "RECONCILED"; reconcileOutcome?: string }
  | { status: 202; message: string; action: "IN_PROGRESS" }
  | { status: 404; message: string; action: "UNKNOWN_PURCHASE" };

/** Constant-time comparison of the URL token, so the secret can't be guessed by timing. */
export function tokenMatches(given: string | null, expected: string | undefined): boolean {
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Events we act on. "Balance updates" and anything else are acknowledged and ignored. */
const PURCHASE_EVENT_HINTS = ["successful", "success", "failed", "failure", "transaction successful", "transaction failed"];

export function isPurchaseEvent(payload: Record<string, unknown>): boolean {
  const candidates = [payload.Status, payload.transaction_status, payload.event, payload.type]
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim().toLowerCase());
  return candidates.some((c) => PURCHASE_EVENT_HINTS.includes(c) || c.startsWith("transaction"));
}

/**
 * Find our purchase for a webhook. Prefer request_id (it is ours, so it is the clientReference). If it is
 * missing, fall back to ident, which we stored as the provider reference when we bought the plan.
 */
export async function findPurchaseForWebhook(payload: Record<string, unknown>): Promise<{ id: string; status: string } | null> {
  const requestId = typeof payload.request_id === "string" ? payload.request_id.trim() : "";
  if (requestId) {
    const row = await db.query.transactions.findFirst({
      where: eq(transactions.clientReference, requestId),
      columns: { id: true, status: true },
    });
    return row ?? null;
  }

  const ident = typeof payload.ident === "string" ? payload.ident.trim() : "";
  if (!ident) return null;
  const [row] = await db
    .select({ id: transactions.id, status: transactions.status })
    .from(providerTransactions)
    .innerJoin(transactions, eq(transactions.id, providerTransactions.transactionId))
    .where(and(eq(providerTransactions.providerReference, ident), inArray(transactions.type, ["DATA"])))
    .limit(1);
  return row ?? null;
}

/**
 * Handle one webhook after the token has been checked. Returns the HTTP status to send back. A 5xx is
 * never returned for a normal outcome, so Boltnet won't retry a purchase that has already been handled.
 */
export async function handleBoltnetWebhook(payload: Record<string, unknown>): Promise<BoltnetWebhookOutcome> {
  if (!isPurchaseEvent(payload)) {
    return { status: 200, message: "Event ignored", action: "IGNORED" };
  }

  const purchase = await findPurchaseForWebhook(payload);
  if (!purchase) {
    return { status: 404, message: "No purchase matches this webhook", action: "UNKNOWN_PURCHASE" };
  }

  if (purchase.status === "SUCCESS" || purchase.status === "FAILED" || purchase.status === "REFUNDED") {
    return { status: 200, message: "Purchase is already final", action: "ALREADY_FINAL" };
  }

  // Still being sent to Boltnet by our own request. Our request will finish it, or the stale-processing job
  // moves it on, so the webhook shouldn't race it.
  if (purchase.status !== "PENDING_RECONCILIATION") {
    return { status: 202, message: "Purchase is still in progress", action: "IN_PROGRESS" };
  }

  const result = await reconcileTransaction(purchase.id, "SYSTEM");
  return { status: 200, message: "Purchase checked with Boltnet", action: "RECONCILED", reconcileOutcome: result.outcome };
}
