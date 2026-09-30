import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { serviceProducts } from "@/lib/db/schema";
import { resolvePrice, type PriceTier } from "@/lib/pricing/service";
import { executeGenericPurchase } from "./purchase-engine";
import type { PurchaseResult } from "./finalize";

export interface PurchaseCableInput {
  userId: string;
  walletId: string;
  businessId?: string;
  cableProvider: "DSTV" | "GOTV" | "STARTIMES";
  smartcardNumber: string;
  serviceProductId: string; // the chosen package, priced via pricing_rules like data plans
  priceTier: PriceTier;
  verifiedCustomerName?: string;
}

export async function purchaseCable(input: PurchaseCableInput): Promise<PurchaseResult> {
  if (!/^\d{8,12}$/.test(input.smartcardNumber)) {
    throw new Error(`Invalid smartcard/IUC number: ${input.smartcardNumber}`);
  }

  const product = await db.query.serviceProducts.findFirst({ where: eq(serviceProducts.id, input.serviceProductId) });
  if (!product || product.serviceType !== "CABLE") {
    throw new Error(`Unknown or unavailable cable package: ${input.serviceProductId}`);
  }

  const price = await resolvePrice(input.serviceProductId, input.priceTier);

  return executeGenericPurchase({
    userId: input.userId,
    walletId: input.walletId,
    businessId: input.businessId,
    type: "CABLE",
    serviceType: "CABLE",
    service: `${input.cableProvider}_${product.name}`,
    amountKobo: price.priceKobo,
    metadata: {
      cableProvider: input.cableProvider,
      smartcardNumber: input.smartcardNumber,
      serviceProductId: input.serviceProductId,
      verifiedCustomerName: input.verifiedCustomerName,
    },
    callProvider: (provider, clientReference, idempotencyKey) =>
      provider.purchaseCable({
        cableProvider: input.cableProvider,
        smartcardNumber: input.smartcardNumber,
        packageCode: product.providerPlanId,
        clientReference,
        idempotencyKey,
      }),
  });
}
