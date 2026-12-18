import { NextResponse } from "next/server";
import { z } from "zod";
import { getProviderForService } from "@/lib/providers/router";
import { purchaseCable } from "@/lib/transactions/cable-purchase";
import { resolvePrice } from "@/lib/pricing/service";
import { enforceVelocityLimits } from "@/lib/risk/velocity";
import { validationResponse } from "@/lib/http/validation";
import { checkPurchasePin } from "@/lib/auth/purchase-pin";
import { readConsumerIdempotencyKey, runConsumerPurchase } from "@/lib/transactions/consumer-idempotency";
import { channelFromRequest, tagTransactionChannel } from "@/lib/analytics/channel";
import {
  authenticate,
  findUserWalletId,
  purchaseErrorResponse,
  purchaseResponse,
  verifyErrorResponse,
  walletMissingResponse,
} from "@/lib/http/purchase-route";

export const dynamic = "force-dynamic";

const schema = z.object({
  transactionPin: z.string().max(6).optional(),
  cableProvider: z.enum(["DSTV", "GOTV", "STARTIMES"]),
  smartcardNumber: z.string().regex(/^\d{8,12}$/, "Enter a valid smartcard / IUC number"),
  serviceProductId: z.string().min(1),
  phoneNumber: z.string().min(10).max(15),
});

/** Re-verifies the smartcard server-side (see the electricity route for why) and prices from the DB, never the browser. */
export async function POST(req: Request) {
  const auth = await authenticate("cable-purchase");
  if ("response" in auth) return auth.response;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);
  const pinBlock = await checkPurchasePin(auth.userId, parsed.data.transactionPin);
  if (pinBlock) return pinBlock;
  const idem = readConsumerIdempotencyKey(req, auth.userId);
  if (!idem.ok) return NextResponse.json({ error: "This purchase request is invalid. Please try again." }, { status: 400 });
  const { cableProvider, smartcardNumber, serviceProductId, phoneNumber } = parsed.data;

  const walletId = await findUserWalletId(auth.userId);
  if (!walletId) return walletMissingResponse();

  let customerName: string;
  try {
    customerName = (await getProviderForService("CABLE").verifyCableCustomer({ cableProvider, smartcardNumber })).customerName;
  } catch (err) {
    return verifyErrorResponse(err, "cable-purchase");
  }

  try {
    const price = await resolvePrice(serviceProductId, "consumer");
    await enforceVelocityLimits(auth.userId, price.priceKobo);

    const result = await runConsumerPurchase(idem.key, (idempotencyKeyOverride) =>
      purchaseCable({
        userId: auth.userId,
        walletId,
        cableProvider,
        smartcardNumber,
        rawPhoneNumber: phoneNumber,
        serviceProductId,
        priceTier: "consumer",
        verifiedCustomerName: customerName,
        idempotencyKeyOverride,
      })
    );
    await tagTransactionChannel(result.transactionId, channelFromRequest(req));
    return purchaseResponse(result);
  } catch (err) {
    if (err instanceof Error) {
      if (err.message.startsWith("Invalid Nigerian phone number")) {
        return NextResponse.json({ error: "That phone number doesn't look right. Check it and try again." }, { status: 422 });
      }
      if (err.message.startsWith("Unknown or unavailable cable package") || err.message.includes("is not a ")) {
        return NextResponse.json({ error: "That package isn't available right now. Please pick another one." }, { status: 404 });
      }
    }
    return purchaseErrorResponse(err, "cable-purchase");
  }
}
