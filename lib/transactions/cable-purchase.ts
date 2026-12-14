import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { serviceProducts } from "@/lib/db/schema";
import { normalizeNigerianPhone, toLocalFormat } from "@/lib/security/phone";
import { resolvePrice, type PriceTier } from "@/lib/pricing/service";
import { executeGenericPurchase } from "./purchase-engine";
import type { PurchaseResult } from "./finalize";

export interface PurchaseCableInput {
  userId: string;
  walletId: string;
  businessId?: string;
  cableProvider: "DSTV" | "GOTV" | "STARTIMES";
  smartcardNumber: string;
  /** Customer phone — VTpass requires one on every cable purchase. */
  rawPhoneNumber: string;
  serviceProductId: string; // the chosen package, priced via pricing_rules like data plans
  priceTier: PriceTier;
  verifiedCustomerName?: string;
  /** The API Idempotency-Key; without it a retried request would create a second purchase. */
  idempotencyKeyOverride?: string;
}

export async function purchaseCable(input: PurchaseCableInput): Promise<PurchaseResult> {
  if (!/^\d{8,12}$/.test(input.smartcardNumber)) {
    throw new Error(`Invalid smartcard/IUC number: ${input.smartcardNumber}`);
  }

  const product = await db.query.serviceProducts.findFirst({ where: eq(serviceProducts.id, input.serviceProductId) });
  if (!product || product.serviceType !== "CABLE") {
    throw new Error(`Unknown or unavailable cable package: ${input.serviceProductId}`);
  }

  // Checked BEFORE any money moves: a stale/paused bouquet, or a package that belongs to a different
  // TV provider than the one chosen, must be rejected up front rather than debited and then refunded.
  if (product.status !== "ACTIVE") {
    throw new Error(`Unknown or unavailable cable package: ${input.serviceProductId}`);
  }
  const packageProvider = (product.metadata as { cableProvider?: string } | null)?.cableProvider;
  if (packageProvider && packageProvider !== input.cableProvider) {
    throw new Error(`Package ${input.serviceProductId} is not a ${input.cableProvider} package`);
  }

  const normalized = normalizeNigerianPhone(input.rawPhoneNumber);
  if (!normalized) throw new Error(`Invalid Nigerian phone number: ${input.rawPhoneNumber}`);
  const localPhone = toLocalFormat(normalized);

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
    idempotencyKeyOverride: input.idempotencyKeyOverride,
    callProvider: (provider, clientReference, idempotencyKey) =>
      provider.purchaseCable({
        localPhoneNumber: localPhone,
        // The bouquet's provider price, never our selling price (the customer-facing amount lives in amountKobo above).
        amountKobo: product.providerCostKobo,
        cableProvider: input.cableProvider,
        smartcardNumber: input.smartcardNumber,
        packageCode: product.providerPlanId,
        clientReference,
        idempotencyKey,
      }),
  });
}
