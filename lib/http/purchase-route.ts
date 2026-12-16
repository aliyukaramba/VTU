import { NextResponse } from "next/server";
import { reportServerError } from "@/lib/bug-reports/report";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { customerFacingReason } from "@/lib/transactions/failure-reason";
import { wallets } from "@/lib/db/schema";
import { requireSession } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { InsufficientFundsError, WalletFrozenError } from "@/lib/wallet/errors";
import { ServiceUnavailableError } from "@/lib/settings/service";
import { VelocityLimitError } from "@/lib/risk/velocity";
import { ProviderTimeoutError, ProviderHttpError, ProviderValidationError } from "@/lib/providers/errors";
import type { PurchaseResult } from "@/lib/transactions/finalize";

/**
 * Shared plumbing for the consumer purchase routes (airtime, electricity, cable) so each route
 * file holds only what is specific to it. Mirrors the response contract of /api/data/purchase:
 * raw provider errors never reach the customer (spec §56).
 */

export type Authed = { userId: string } | { response: NextResponse };

export async function authenticate(rateKey: string, limit = 10, windowSeconds = 60): Promise<Authed> {
  let session;
  try {
    session = await requireSession();
  } catch {
    return { response: NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 }) };
  }
  const rate = await checkRateLimit(`${rateKey}:${session.user.id}`, limit, windowSeconds);
  if (!rate.allowed) {
    return { response: NextResponse.json({ error: "Too many attempts. Please slow down." }, { status: 429 }) };
  }
  return { userId: session.user.id };
}

export async function findUserWalletId(userId: string): Promise<string | null> {
  const wallet = await db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, userId)) });
  return wallet?.id ?? null;
}

export const walletMissingResponse = () =>
  NextResponse.json({ error: "We couldn't find your wallet. Please contact support so we can sort it out." }, { status: 500 });

export function purchaseResponse(result: PurchaseResult): NextResponse {
  if (result.status === "FAILED") {
    return NextResponse.json(
      {
        transactionId: result.transactionId,
        status: result.status,
        message: "We couldn't complete this purchase. Your wallet has been refunded.",
        reason: customerFacingReason(result.providerMessage),
      },
      { status: 200 }
    );
  }
  if (result.status === "PENDING_RECONCILIATION") {
    return NextResponse.json(
      {
        transactionId: result.transactionId,
        status: result.status,
        message:
          "We're confirming this purchase with the provider. We'll update you shortly — your wallet will only be affected once we know the outcome.",
      },
      { status: 202 }
    );
  }
  return NextResponse.json({ transactionId: result.transactionId, status: result.status, message: "Purchase successful." });
}

/** Maps the errors a purchase attempt can throw to customer-safe responses. `tag` is for server logs only. */
export async function purchaseErrorResponse(err: unknown, tag: string): Promise<NextResponse> {
  if (err instanceof InsufficientFundsError) {
    return NextResponse.json({ error: "Your wallet balance is too low for this. Fund your wallet and try again." }, { status: 402 });
  }
  if (err instanceof WalletFrozenError) {
    return NextResponse.json({ error: "Your wallet is temporarily restricted, so this can't go through. Please contact support." }, { status: 403 });
  }
  if (err instanceof VelocityLimitError) {
    return NextResponse.json({ error: err.message }, { status: 429 });
  }
  if (err instanceof ServiceUnavailableError) {
    return NextResponse.json({ error: `${err.userMessage} You have not been charged.` }, { status: 503 });
  }
  console.error(`[${tag}] unexpected error`, err);
  await reportServerError(tag, err);
  return NextResponse.json(
    { error: "We couldn't complete this purchase because of a temporary issue. Your wallet has not been charged." },
    { status: 500 }
  );
}

/**
 * For the verify (name lookup) routes: a ProviderValidationError carries a message we wrote for the
 * customer ("Could not verify this meter…"); timeouts / HTTP errors say nothing about the meter, so
 * they become a generic "try again" rather than a false "invalid meter".
 */
export async function verifyErrorResponse(err: unknown, tag: string): Promise<NextResponse> {
  if (err instanceof ProviderValidationError) {
    return NextResponse.json({ error: err.message }, { status: 422 });
  }
  if (err instanceof ProviderTimeoutError || err instanceof ProviderHttpError) {
    return NextResponse.json({ error: "We couldn't reach the provider to check this just now. Please try again in a moment." }, { status: 503 });
  }
  console.error(`[${tag}] unexpected error`, err);
  await reportServerError(tag, err);
  return NextResponse.json({ error: "We couldn't check this right now. Please try again." }, { status: 500 });
}
