import { NextResponse } from "next/server";
import { z } from "zod";
import { getProviderForService } from "@/lib/providers/router";
import { isKnownDisco } from "@/lib/providers/vtpass/mapping";
import { purchaseElectricity } from "@/lib/transactions/electricity-purchase";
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
  discoCode: z.string().refine(isKnownDisco, "Choose your electricity company"),
  meterNumber: z.string().regex(/^\d{6,13}$/, "Enter a valid meter number"),
  meterType: z.enum(["PREPAID", "POSTPAID"]),
  amountNaira: z.number().int().min(500).max(500_000),
  phoneNumber: z.string().min(10).max(15),
});

/**
 * The meter is re-verified HERE, server-side, and the verified name is what gets stored on the
 * receipt — never a name the browser sends. A wrong meter number would otherwise buy a token for
 * somebody else's meter, which cannot be refunded.
 */
export async function POST(req: Request) {
  const auth = await authenticate("electricity-purchase");
  if ("response" in auth) return auth.response;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);
  const pinBlock = await checkPurchasePin(auth.userId, parsed.data.transactionPin);
  if (pinBlock) return pinBlock;
  const idem = readConsumerIdempotencyKey(req, auth.userId);
  if (!idem.ok) return NextResponse.json({ error: "This purchase request is invalid. Please try again." }, { status: 400 });
  const { discoCode, meterNumber, meterType, amountNaira, phoneNumber } = parsed.data;

  const walletId = await findUserWalletId(auth.userId);
  if (!walletId) return walletMissingResponse();

  let customerName: string;
  try {
    const verified = await getProviderForService("ELECTRICITY").verifyElectricityCustomer({ discoCode, meterNumber, meterType });
    customerName = verified.customerName;
    const min = Number((verified.raw as { Min_Purchase_Amount?: string | number }).Min_Purchase_Amount);
    if (min > 0 && amountNaira < min) {
      return NextResponse.json({ error: `The minimum purchase for this meter is ₦${min.toLocaleString("en-NG")}.` }, { status: 422 });
    }
  } catch (err) {
    return verifyErrorResponse(err, "electricity-purchase");
  }

  try {
    const amountKobo = amountNaira * 100;
    await enforceVelocityLimits(auth.userId, amountKobo);

    const result = await runConsumerPurchase(idem.key, (idempotencyKeyOverride) =>
      purchaseElectricity({
        userId: auth.userId,
        walletId,
        discoCode,
        meterNumber,
        meterType,
        amountKobo,
        rawPhoneNumber: phoneNumber,
        verifiedCustomerName: customerName,
        idempotencyKeyOverride,
      })
    );
    await tagTransactionChannel(result.transactionId, channelFromRequest(req));
    return purchaseResponse(result);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Invalid Nigerian phone number")) {
      return NextResponse.json({ error: "That phone number doesn't look right. Check it and try again." }, { status: 422 });
    }
    return purchaseErrorResponse(err, "electricity-purchase");
  }
}
