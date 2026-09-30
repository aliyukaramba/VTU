import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, paymentEvents } from "@/lib/db/schema";
import { getPaymentProvider, getPrimaryPaymentProviderName, type PaymentProviderName } from "@/lib/payments/router";
import { creditWalletFromDeposit } from "@/lib/wallet/service";
import { DuplicateReferenceError } from "@/lib/wallet/errors";
import { ulid } from "ulid";
import { env } from "@/lib/env";
import { notifyUser } from "@/lib/notifications/service";
import { getSettings } from "@/lib/settings/service";
import { formatNaira } from "@/lib/wallet/money";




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
  const providerName = getPrimaryPaymentProviderName();
  const provider = getPaymentProvider(providerName);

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
  });

  return { authorizationUrl: result.authorizationUrl, internalReference };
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

  const payment = await db.query.payments.findFirst({
    where: and(eq(payments.provider, params.provider), eq(payments.providerReference, params.providerReference)),
  });
  if (!payment) {
    return { credited: false, reason: "no matching payment record for this reference" };
  }
  if (payment.status === "SUCCESS") {
    return { credited: false, reason: "payment already marked SUCCESS" };
  }

  // Re-verify directly against Paystack's API rather than trusting the
  // webhook payload's own `data.status` field — defends against a
  // forged or replayed-with-edits payload even if the signature check
  // upstream had a bug.
  const provider = getPaymentProvider(params.provider);
  const verified = await provider.verify(params.providerReference);

  if (verified.status !== "SUCCESS") {
    await db.update(payments).set({ status: "FAILED" }).where(eq(payments.id, payment.id));
    return { credited: false, reason: `verify returned ${verified.status}` };
  }

  if (verified.amountKobo !== payment.amountKobo) {
    // Amount mismatch is a red flag (spec §12) — do NOT credit, leave
    // as PENDING for manual investigation rather than guessing which
    // amount is correct.
    return { credited: false, reason: "amount mismatch between payment record and gateway verification" };
  }

  const wallet = await import("@/lib/wallet/service").then((m) => m.getOrCreateWallet("USER", payment.userId));

  try {
    await creditWalletFromDeposit({
      walletId: wallet.id,
      amountKobo: payment.amountKobo,
      reference: `deposit-${payment.id}`,
      description: `Wallet funding via ${params.provider}`,
      metadata: { paymentId: payment.id, providerReference: params.providerReference },
    });
  } catch (err) {
    if (err instanceof DuplicateReferenceError) {
      // Ledger entry already exists — this payment was credited by a
      // previous (perhaps racing) webhook delivery. Not an error.
      return { credited: false, reason: "wallet already credited for this payment" };
    }
    throw err;
  }

  await db.update(payments).set({ status: "SUCCESS" }).where(eq(payments.id, payment.id));

  await notifyUser(payment.userId, "Wallet funded", `${formatNaira(payment.amountKobo)} has been added to your wallet.`, {
    paymentId: payment.id,
  });

  return { credited: true, reason: "credited" };
}
