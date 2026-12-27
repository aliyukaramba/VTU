import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { serviceProducts, wallets } from "@/lib/db/schema";
import { purchaseData } from "@/lib/transactions/data-purchase";
import { checkRateLimit } from "@/lib/rate-limit/limiter";
import { InsufficientFundsError, WalletFrozenError } from "@/lib/wallet/errors";
import { ServiceUnavailableError } from "@/lib/settings/service";
import { and } from "drizzle-orm";
import { enforceVelocityLimits, VelocityLimitError } from "@/lib/risk/velocity";
import { resolveDataPriceForUser } from "@/lib/merchants/pricing";
import { validationResponse } from "@/lib/http/validation";
import { checkPurchasePin } from "@/lib/auth/purchase-pin";
import { readConsumerIdempotencyKey, runConsumerPurchase } from "@/lib/transactions/consumer-idempotency";
import { channelFromRequest, tagTransactionChannel } from "@/lib/analytics/channel";
import { getScSummary, InsufficientScError, ScFrozenError } from "@/lib/referrals/service";
import { splitPurchase } from "@/lib/referrals/rules";
import { customerFacingReason } from "@/lib/transactions/failure-reason";

const purchaseSchema = z.object({
  transactionPin: z.string().max(6).optional(),
  serviceProductId: z.string().min(1),
  phoneNumber: z.string().min(10).max(15),
  // True if the recipient's number was ported from another network. Optional; defaults to false.
  isPortedNumber: z.boolean().optional().default(false),
  // Whole SC (1 SC = ₦1) paying part of the plan price. The rest is charged in naira.
  scAmount: z.number().int().min(0).max(50_000).optional().default(0),
});

/**
 * This is the CONSUMER-facing route (session-authenticated, browser
 * app). The B2B equivalent under /api/v1/data/purchase (spec §26)
 * authenticates via API key instead and additionally applies the
 * "api" price tier — that route is not yet built (Phase 13).
 */
export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const rate = await checkRateLimit(`data-purchase:${session.user.id}`, 10, 60);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many purchase attempts. Please slow down." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = purchaseSchema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }
  const pinBlock = await checkPurchasePin(session.user.id, parsed.data.transactionPin);
  if (pinBlock) return pinBlock;

  const idem = readConsumerIdempotencyKey(req, session.user.id);
  if (!idem.ok) return NextResponse.json({ error: "This purchase request is invalid. Please try again." }, { status: 400 });

  const product = await db.query.serviceProducts.findFirst({
    where: eq(serviceProducts.id, parsed.data.serviceProductId),
  });
  if (!product || product.serviceType !== "DATA" || !product.network) {
    return NextResponse.json({ error: "That data plan isn't available right now. Please pick another one." }, { status: 404 });
  }
  // Copied out after the check: TypeScript doesn't keep the narrowing of a property inside the callback below.
  const network = product.network;

  const wallet = await db.query.wallets.findFirst({
    where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, session.user.id)),
  });
  if (!wallet) {
    return NextResponse.json({ error: "We couldn't find your wallet. Please contact support so we can sort it out." }, { status: 500 });
  }

  try {
    const buyer = await resolveDataPriceForUser(session.user.id, product.id);
    const price = buyer.price;
    await enforceVelocityLimits(session.user.id, price.priceKobo);

    const { balanceSc } = await getScSummary(session.user.id);
    const { scSpend } = splitPurchase(price.priceKobo, parsed.data.scAmount, balanceSc);

    const result = await runConsumerPurchase(idem.key, (idempotencyKeyOverride) =>
      purchaseData({
        userId: session.user.id,
        walletId: wallet.id,
        serviceProductId: product.id,
        providerPlanId: product.providerPlanId,
        network,
        rawPhoneNumber: parsed.data.phoneNumber,
        isPortedNumber: parsed.data.isPortedNumber,
        priceTier: "consumer",
        resolvedPrice: price,
        merchantId: buyer.merchantId,
        scSpend,
        idempotencyKeyOverride,
      })
    );

    await tagTransactionChannel(result.transactionId, channelFromRequest(req));

    // Never leak raw provider errors to the customer (spec §56).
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
            "We're confirming this purchase with the network provider. We'll update you shortly — your wallet will only be affected once we know the outcome.",
        },
        { status: 202 }
      );
    }

    return NextResponse.json({
      transactionId: result.transactionId,
      status: result.status,
      message: "Purchase successful.",
    });
  } catch (err) {
    if (err instanceof InsufficientFundsError) {
      return NextResponse.json({ error: "Your wallet balance is too low for this. Fund your wallet and try again." }, { status: 402 });
    }
    if (err instanceof WalletFrozenError) {
      return NextResponse.json({ error: "Your wallet is temporarily restricted, so this can't go through. Please contact support." }, { status: 403 });
    }
    if (err instanceof VelocityLimitError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    if (err instanceof RangeError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    if (err instanceof InsufficientScError) {
      return NextResponse.json({ error: `You have ${err.available} SC, which isn't enough for this purchase.` }, { status: 402 });
    }
    if (err instanceof ScFrozenError) {
      return NextResponse.json({ error: "SC spending is paused on your account. Please contact support." }, { status: 403 });
    }
    if (err instanceof ServiceUnavailableError) {
      return NextResponse.json({ error: `${err.userMessage} You have not been charged.` }, { status: 503 });
    }
    console.error("[data-purchase] unexpected error", err);
    return NextResponse.json(
      { error: "We couldn't complete this purchase because of a temporary issue. Your wallet has not been charged." },
      { status: 500 }
    );
  }
}
