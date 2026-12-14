import { NextResponse } from "next/server";
import { z } from "zod";
import { purchaseAirtime } from "@/lib/transactions/airtime-purchase";
import { withApiAuth } from "@/lib/security/api-route-helper";
import { requireIdempotencyKey, settleApiPurchase } from "@/lib/security/api-operations";
import { BUSINESS_PERMISSIONS } from "@/lib/auth/rbac";
import { ApiAuthError } from "@/lib/security/api-auth";

const schema = z.object({
  network: z.enum(["MTN", "GLO", "AIRTEL", "9MOBILE"]),
  phoneNumber: z.string().min(10).max(15),
  /** Face value in naira, up to 2 decimal places. The customer is charged exactly this amount. */
  amountNaira: z.number().positive().max(50_000),
});

export const POST = withApiAuth("/api/v1/airtime/purchase", async (req, ctx) => {
  if (!ctx.permissions.includes(BUSINESS_PERMISSIONS.MAKE_TRANSACTION)) {
    throw new ApiAuthError(403, "This API key does not have MAKE_TRANSACTION permission");
  }

  const idempotencyKey = requireIdempotencyKey(req);

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const { network, phoneNumber, amountNaira } = parsed.data;
  const amountKobo = Math.round(amountNaira * 100);

  return settleApiPurchase({
    ctx,
    idempotencyKey,
    amountKobo,
    run: (walletId) =>
      purchaseAirtime({
        userId: ctx.businessId,
        businessId: ctx.businessId,
        walletId,
        network,
        rawPhoneNumber: phoneNumber,
        amountKobo,
        idempotencyKeyOverride: idempotencyKey,
      }),
  });
});
