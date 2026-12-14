import { NextResponse } from "next/server";
import { z } from "zod";
import { getProviderForService } from "@/lib/providers/router";
import { isKnownDisco } from "@/lib/providers/vtpass/mapping";
import { purchaseElectricity } from "@/lib/transactions/electricity-purchase";
import { withApiAuth } from "@/lib/security/api-route-helper";
import { requireIdempotencyKey, runVerification, settleApiPurchase } from "@/lib/security/api-operations";
import { BUSINESS_PERMISSIONS } from "@/lib/auth/rbac";
import { ApiAuthError } from "@/lib/security/api-auth";

const schema = z.object({
  discoCode: z.string().refine(isKnownDisco, "discoCode is not a supported electricity company"),
  meterNumber: z.string().regex(/^\d{6,13}$/, "meterNumber must be 6 to 13 digits"),
  meterType: z.enum(["PREPAID", "POSTPAID"]),
  amountNaira: z.number().int().min(500).max(500_000),
  phoneNumber: z.string().min(10).max(15),
});

/**
 * The meter is verified server-side before any money moves (LIVE keys only), so a mistyped meter
 * number is caught instead of buying a token for someone else's meter. TEST keys skip the lookup.
 */
export const POST = withApiAuth("/api/v1/electricity/purchase", async (req, ctx) => {
  if (!ctx.permissions.includes(BUSINESS_PERMISSIONS.MAKE_TRANSACTION)) {
    throw new ApiAuthError(403, "This API key does not have MAKE_TRANSACTION permission");
  }
  const idempotencyKey = requireIdempotencyKey(req);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }
  const { discoCode, meterNumber, meterType, amountNaira, phoneNumber } = parsed.data;

  let customerName: string | undefined;
  if (ctx.environment === "LIVE") {
    const verified = await runVerification(() =>
      getProviderForService("ELECTRICITY").verifyElectricityCustomer({ discoCode, meterNumber, meterType })
    );
    customerName = verified.customerName;
    const min = Number((verified.raw as { Min_Purchase_Amount?: string | number }).Min_Purchase_Amount);
    if (min > 0 && amountNaira < min) {
      throw new ApiAuthError(422, `The minimum purchase for this meter is ₦${min.toLocaleString("en-NG")}`);
    }
  }

  const amountKobo = amountNaira * 100;
  return settleApiPurchase({
    ctx,
    idempotencyKey,
    amountKobo,
    run: (walletId) =>
      purchaseElectricity({
        userId: ctx.businessId,
        businessId: ctx.businessId,
        walletId,
        discoCode,
        meterNumber,
        meterType,
        amountKobo,
        rawPhoneNumber: phoneNumber,
        verifiedCustomerName: customerName,
        idempotencyKeyOverride: idempotencyKey,
      }),
  });
});
