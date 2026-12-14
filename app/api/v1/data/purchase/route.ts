import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { serviceProducts } from "@/lib/db/schema";
import { db } from "@/lib/db";
import { purchaseData } from "@/lib/transactions/data-purchase";
import { withApiAuth } from "@/lib/security/api-route-helper";
import { requireIdempotencyKey, settleApiPurchase } from "@/lib/security/api-operations";
import { resolvePrice } from "@/lib/pricing/service";
import { BUSINESS_PERMISSIONS } from "@/lib/auth/rbac";
import { ApiAuthError } from "@/lib/security/api-auth";

const schema = z.object({
  serviceProductId: z.string().min(1),
  phoneNumber: z.string().min(10).max(15),
  // True if the recipient's number was ported from another network. Optional; defaults to false.
  isPortedNumber: z.boolean().optional().default(false),
});

export const POST = withApiAuth("/api/v1/data/purchase", async (req, ctx) => {
  if (!ctx.permissions.includes(BUSINESS_PERMISSIONS.MAKE_TRANSACTION)) {
    throw new ApiAuthError(403, "This API key does not have MAKE_TRANSACTION permission");
  }

  const idempotencyKey = requireIdempotencyKey(req);

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const product = await db.query.serviceProducts.findFirst({ where: eq(serviceProducts.id, parsed.data.serviceProductId) });
  if (!product || product.serviceType !== "DATA" || !product.network || product.status !== "ACTIVE") {
    throw new ApiAuthError(404, "The requested data plan is not available");
  }

  const price = await resolvePrice(product.id, "api");

  return settleApiPurchase({
    ctx,
    idempotencyKey,
    amountKobo: price.priceKobo,
    run: (walletId) =>
      purchaseData({
        userId: ctx.businessId, // attributed to the business, not an individual staff user
        businessId: ctx.businessId,
        walletId,
        serviceProductId: product.id,
        providerPlanId: product.providerPlanId,
        network: product.network as "MTN" | "GLO" | "AIRTEL" | "9MOBILE",
        rawPhoneNumber: parsed.data.phoneNumber,
        isPortedNumber: parsed.data.isPortedNumber,
        priceTier: "api",
        idempotencyKeyOverride: idempotencyKey,
      }),
  });
});
