import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { serviceProducts } from "@/lib/db/schema";
import { getProviderForService } from "@/lib/providers/router";
import { purchaseCable } from "@/lib/transactions/cable-purchase";
import { resolvePrice } from "@/lib/pricing/service";
import { withApiAuth } from "@/lib/security/api-route-helper";
import { requireIdempotencyKey, runVerification, settleApiPurchase } from "@/lib/security/api-operations";
import { BUSINESS_PERMISSIONS } from "@/lib/auth/rbac";
import { ApiAuthError } from "@/lib/security/api-auth";

const schema = z.object({
  cableProvider: z.enum(["DSTV", "GOTV", "STARTIMES"]),
  smartcardNumber: z.string().regex(/^\d{8,12}$/, "smartcardNumber must be 8 to 12 digits"),
  /** An `id` from GET /api/v1/cable/packages. */
  packageId: z.string().min(1),
  phoneNumber: z.string().min(10).max(15),
});

export const POST = withApiAuth("/api/v1/cable/purchase", async (req, ctx) => {
  if (!ctx.permissions.includes(BUSINESS_PERMISSIONS.MAKE_TRANSACTION)) {
    throw new ApiAuthError(403, "This API key does not have MAKE_TRANSACTION permission");
  }
  const idempotencyKey = requireIdempotencyKey(req);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }
  const { cableProvider, smartcardNumber, packageId, phoneNumber } = parsed.data;

  const product = await db.query.serviceProducts.findFirst({
    where: and(eq(serviceProducts.id, packageId), eq(serviceProducts.serviceType, "CABLE"), eq(serviceProducts.status, "ACTIVE")),
  });
  if (!product) throw new ApiAuthError(404, "The requested cable package is not available");
  const packageProvider = (product.metadata as { cableProvider?: string } | null)?.cableProvider;
  if (packageProvider && packageProvider !== cableProvider) {
    throw new ApiAuthError(422, `The package does not belong to ${cableProvider}`);
  }

  const price = await resolvePrice(product.id, "api").catch(() => null);
  if (!price) throw new ApiAuthError(404, "The requested cable package is not available");

  let customerName: string | undefined;
  if (ctx.environment === "LIVE") {
    const verified = await runVerification(() =>
      getProviderForService("CABLE").verifyCableCustomer({ cableProvider, smartcardNumber })
    );
    customerName = verified.customerName;
  }

  return settleApiPurchase({
    ctx,
    idempotencyKey,
    amountKobo: price.priceKobo,
    run: (walletId) =>
      purchaseCable({
        userId: ctx.businessId,
        businessId: ctx.businessId,
        walletId,
        cableProvider,
        smartcardNumber,
        rawPhoneNumber: phoneNumber,
        serviceProductId: product.id,
        priceTier: "api",
        verifiedCustomerName: customerName,
        idempotencyKeyOverride: idempotencyKey,
      }),
  });
});
