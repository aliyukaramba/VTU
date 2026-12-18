import { NextResponse } from "next/server";
import { z } from "zod";
import { purchaseAirtime } from "@/lib/transactions/airtime-purchase";
import { enforceVelocityLimits } from "@/lib/risk/velocity";
import { validationResponse } from "@/lib/http/validation";
import { checkPurchasePin } from "@/lib/auth/purchase-pin";
import { readConsumerIdempotencyKey, runConsumerPurchase } from "@/lib/transactions/consumer-idempotency";
import { channelFromRequest, tagTransactionChannel } from "@/lib/analytics/channel";
import { authenticate, findUserWalletId, purchaseErrorResponse, purchaseResponse, walletMissingResponse } from "@/lib/http/purchase-route";
import { getScSummary, InsufficientScError, ScFrozenError } from "@/lib/referrals/service";
import { splitPurchase } from "@/lib/referrals/rules";

export const dynamic = "force-dynamic";

const schema = z.object({
  transactionPin: z.string().max(6).optional(),
  network: z.enum(["MTN", "GLO", "AIRTEL", "9MOBILE"]),
  phoneNumber: z.string().min(10).max(15),
  amountNaira: z.number().int().min(50).max(50_000),
  // Whole SC (1 SC = ₦1) paying part of the face value. The rest is charged in naira.
  scAmount: z.number().int().min(0).max(50_000).optional().default(0),
});

/** Consumer (session) airtime purchase. Airtime has no plan/margin: the customer pays face value. */
export async function POST(req: Request) {
  const auth = await authenticate("airtime-purchase");
  if ("response" in auth) return auth.response;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);
  const pinBlock = await checkPurchasePin(auth.userId, parsed.data.transactionPin);
  if (pinBlock) return pinBlock;

  const idem = readConsumerIdempotencyKey(req, auth.userId);
  if (!idem.ok) return NextResponse.json({ error: "This purchase request is invalid. Please try again." }, { status: 400 });

  const walletId = await findUserWalletId(auth.userId);
  if (!walletId) return walletMissingResponse();

  try {
    const amountKobo = parsed.data.amountNaira * 100;
    await enforceVelocityLimits(auth.userId, amountKobo);

    const { balanceSc } = await getScSummary(auth.userId);
    const { scSpend } = splitPurchase(amountKobo, parsed.data.scAmount, balanceSc);

    const result = await runConsumerPurchase(idem.key, (idempotencyKeyOverride) =>
      purchaseAirtime({
        userId: auth.userId,
        walletId,
        network: parsed.data.network,
        rawPhoneNumber: parsed.data.phoneNumber,
        amountKobo,
        scSpend,
        idempotencyKeyOverride,
      })
    );
    await tagTransactionChannel(result.transactionId, channelFromRequest(req));
    return purchaseResponse(result);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Invalid Nigerian phone number")) {
      return NextResponse.json({ error: "That phone number doesn't look right. Check it and try again." }, { status: 422 });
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
    return purchaseErrorResponse(err, "airtime-purchase");
  }
}
