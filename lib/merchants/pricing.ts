import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { merchantPrices, merchants, type Merchant } from "@/lib/db/schema";
import { resolvePrice, type ResolvedPrice } from "@/lib/pricing/service";

/** The approved merchant account for a user, or null. */
export async function findApprovedMerchant(userId: string): Promise<Merchant | null> {
  const merchant = await db.query.merchants.findFirst({
    where: and(eq(merchants.userId, userId), eq(merchants.status, "APPROVED")),
  });
  return merchant ?? null;
}

/** Every fixed merchant price for one merchant, keyed by service product id. One query. */
export async function loadMerchantPriceMap(merchantId: string): Promise<Map<string, number>> {
  const rows = await db.query.merchantPrices.findMany({
    where: eq(merchantPrices.merchantId, merchantId),
  });
  return new Map(rows.map((r) => [r.serviceProductId, r.priceKobo]));
}

/**
 * A data plan's price for an approved merchant: the fixed price if set,
 * otherwise the consumer price less the merchant's percentage discount.
 * Never below the provider cost, so a merchant sale can't lose money.
 */
export function applyMerchantPricing(
  base: ResolvedPrice,
  merchant: Pick<Merchant, "dataDiscountPercent">,
  fixedPriceKobo: number | undefined
): ResolvedPrice {
  const computed =
    fixedPriceKobo !== undefined
      ? fixedPriceKobo
      : Math.round((base.priceKobo * (100 - merchant.dataDiscountPercent)) / 100);
  return {
    ...base,
    priceKobo: Math.max(computed, base.providerCostKobo),
    tier: "consumer",
    isPromotional: false,
  };
}

export type DataBuyer = {
  price: ResolvedPrice;
  /** Set only when the buyer is an approved merchant and got merchant pricing. */
  merchantId: string | null;
};

/** The price a signed-in customer pays for one data plan. Used when buying. */
export async function resolveDataPriceForUser(userId: string, serviceProductId: string): Promise<DataBuyer> {
  const base = await resolvePrice(serviceProductId, "consumer");
  const merchant = await findApprovedMerchant(userId);
  if (!merchant) return { price: base, merchantId: null };

  const prices = await loadMerchantPriceMap(merchant.id);
  return {
    price: applyMerchantPricing(base, merchant, prices.get(serviceProductId)),
    merchantId: merchant.id,
  };
}
