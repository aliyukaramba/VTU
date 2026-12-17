import { and, desc, eq, gt, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, paymentEvents } from "@/lib/db/schema";
import { TopifyProvider } from "@/lib/payments/topify/provider";
import type { PaymentProviderName } from "@/lib/payments/types";
import { creditWalletFromDeposit, getOrCreateWallet } from "@/lib/wallet/service";
import { DuplicateReferenceError } from "@/lib/wallet/errors";
import { ulid } from "ulid";
import { env } from "@/lib/env";
import { notifyUser } from "@/lib/notifications/service";
import { getSettings } from "@/lib/settings/service";
import { formatNaira } from "@/lib/wallet/money";

/** How long an unfinished top-up can be reopened before it is treated as abandoned. */
const OPEN_FUNDING_WINDOW_MS = 30 * 60 * 1000;




export async function initiateWalletFunding(params: {
  userId: string;
  email: string;
  amountKobo: number;
  callbackUrl: string;
}): Promise<{ authorizationUrl: string; internalReference: string }> {
  const { limits } = await getSettings();
  if (params.amountKobo < limits.minFundingKobo || params.amountKobo > limits.maxFundingKobo) {
    throw new Error(
      `Funding amount must be between ₦${limits.minFundingKobo / 100} and ₦${limits.maxFundingKobo / 100}`
    );
  }

  const internalReference = `FUND-${ulid()}`;
  const providerName: PaymentProviderName = "TOPIFY";
  const provider = new TopifyProvider();

  const result = await provider.initialize({
    amountKobo: params.amountKobo,
    email: params.email,
    internalReference,
    callbackUrl: params.callbackUrl,
  });

  await db.insert(payments).values({
    userId: params.userId,
    provider: providerName,
    providerReference: result.providerReference,
    internalReference,
    amountKobo: params.amountKobo,
    status: "PENDING",
    checkoutUrl: result.authorizationUrl,
  });

  return { authorizationUrl: result.authorizationUrl, internalReference };
}

/** A top-up the customer started but has not finished, if it is recent enough to reopen. */
export async function getOpenFunding(userId: string): Promise<{ internalReference: string; amountKobo: number; authorizationUrl: string } | null> {
  const cutoff = new Date(Date.now() - OPEN_FUNDING_WINDOW_MS);
  const row = await db.query.payments.findFirst({
    where: and(eq(payments.userId, userId), eq(payments.status, "PENDING"), gt(payments.createdAt, cutoff), isNotNull(payments.checkoutUrl)),
    orderBy: desc(payments.createdAt),
  });
  if (!row || !row.checkoutUrl) return null;
  return { internalReference: row.internalReference, amountKobo: row.amountKobo, authorizationUrl: row.checkoutUrl };
}

/** Cancels the customer's own unfinished top-up. Returns false if it was not theirs or already settled. */
export async function cancelOpenFunding(userId: string, internalReference: string): Promise<boolean> {
  const cancelled = await db
    .update(payments)
    .set({ status: "FAILED" })
    .where(and(eq(payments.userId, userId), eq(payments.internalReference, internalReference), eq(payments.status, "PENDING")))
    .returning({ id: payments.id });
  return cancelled.length > 0;
}

/**
 * Called from a webhook route ONLY after signature verification has
 * already passed (spec §12: "Never credit a wallet merely because the
 * frontend says payment succeeded" — and never merely because a
 * webhook arrived, either; we still re-verify server-side against the
 * gateway's own verify endpoint below, not just the webhook payload).
 */
export async function processVerifiedPaymentWebhook(params: {
  provider: PaymentProviderName;
  providerReference: string;
  providerEventId: string | null;
  rawPayload: Record<string, unknown>;
}): Promise<{ credited: boolean; reason: string }> {
  // Idempotency against replay/duplicate webhook delivery: the unique
  // index on (provider, providerEventId) makes a second identical
  // delivery a no-op insert failure we treat as "already processed."
  try {
    await db.insert(paymentEvents).values({
      provider: params.provider,
      providerEventId: params.providerEventId,
      rawPayload: params.rawPayload,
      signatureValid: "true",
    });
  } catch (err) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "23505") {
      return { credited: false, reason: "duplicate webhook event, already processed" };
    }
    throw err;
  }

  // The delivery is only "handled" once the payment is settled. If settling fails or is still pending,
  // release the marker so the gateway's retry can run again instead of being ignored as a duplicate.
  try {
    const result = await settlePaymentByReference(params.provider, params.providerReference);
    if (result.status === "PENDING") {
      await releaseWebhookEvent(params.provider, params.providerEventId);
    }
    return result;
  } catch (err) {
    await releaseWebhookEvent(params.provider, params.providerEventId);
    throw err;
  }
}

async function releaseWebhookEvent(provider: PaymentProviderName, providerEventId: string | null) {
  if (!providerEventId) return;
  await db
    .delete(paymentEvents)
    .where(and(eq(paymentEvents.provider, provider), eq(paymentEvents.providerEventId, providerEventId)));
}

export type PaymentSettlementStatus = "SUCCESS" | "FAILED" | "PENDING";

/**
 * Verifies a payment directly with the gateway and credits the wallet if
 * (and only if) it was really paid. Shared by the webhook and by the
 * post-payment callback page, so whichever arrives first does the work
 * and the other is a safe no-op: the ledger reference `deposit-<id>` is
 * unique, so a double credit is impossible even if both race.
 */
export async function settlePaymentByReference(
  providerName: PaymentProviderName,
  providerReference: string
): Promise<{ credited: boolean; reason: string; status: PaymentSettlementStatus }> {
  const payment = await db.query.payments.findFirst({
    where: and(eq(payments.provider, providerName), eq(payments.providerReference, providerReference)),
  });
  if (!payment) {
    return { credited: false, reason: "no matching payment record for this reference", status: "PENDING" };
  }
  if (payment.status === "SUCCESS") {
    return { credited: false, reason: "payment already marked SUCCESS", status: "SUCCESS" };
  }

  // Re-verify directly against the gateway's API rather than trusting
  // any payload we were handed (webhook body or browser query string).
  const provider = new TopifyProvider();
  const verified = await provider.verify(providerReference);

  if (verified.status === "PENDING") {
    // Still processing at the gateway (e.g. bank transfer) — leave it
    // PENDING so the webhook or a later check can settle it.
    return { credited: false, reason: "payment still pending at gateway", status: "PENDING" };
  }

  if (verified.status === "FAILED") {
    await db.update(payments).set({ status: "FAILED" }).where(eq(payments.id, payment.id));
    return { credited: false, reason: "verify returned FAILED", status: "FAILED" };
  }

  if (verified.amountKobo !== payment.amountKobo) {
    // Amount mismatch is a red flag (spec §12) — do NOT credit, leave
    // as PENDING for manual investigation rather than guessing which
    // amount is correct.
    return { credited: false, reason: "amount mismatch between payment record and gateway verification", status: "PENDING" };
  }

  const wallet = await getOrCreateWallet("USER", payment.userId);

  try {
    await creditWalletFromDeposit({
      walletId: wallet.id,
      amountKobo: payment.amountKobo,
      reference: `deposit-${payment.id}`,
      description: `Wallet funding via ${providerName}`,
      metadata: { paymentId: payment.id, providerReference },
    });
  } catch (err) {
    if (err instanceof DuplicateReferenceError) {
      // Ledger entry already exists — a racing webhook/callback credited
      // this payment first. Make sure the payment row reflects that.
      await db.update(payments).set({ status: "SUCCESS" }).where(eq(payments.id, payment.id));
      return { credited: false, reason: "wallet already credited for this payment", status: "SUCCESS" };
    }
    throw err;
  }

  await db.update(payments).set({ status: "SUCCESS" }).where(eq(payments.id, payment.id));

  await notifyUser(payment.userId, "Wallet funded", `${formatNaira(payment.amountKobo)} has been added to your wallet.`, {
    paymentId: payment.id,
  });

  return { credited: true, reason: "credited", status: "SUCCESS" };
}
