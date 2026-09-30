import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricingRules, serviceProducts } from "@/lib/db/schema";
import { TtlCache } from "@/lib/cache/ttl-cache";

export type PriceTier = "consumer" | "business" | "reseller" | "api";

export interface ResolvedPrice {
  serviceProductId: string;
  priceKobo: number;
  providerCostKobo: number;
  tier: PriceTier;
  isPromotional: boolean;
}

/**
 * The single place that turns "product X, tier Y" into a kobo amount to
 * charge. Never reads pricingRules.consumerPriceKobo etc. directly from
 * anywhere else — that would make it easy to accidentally expose
 * providerCostKobo to a customer somewhere (spec §10).
 */
const priceCache = new TtlCache<ResolvedPrice>(30_000); // 30s — see TtlCache's header comment for the tradeoff

/** Call after any admin pricing update so callers don't see a stale price for up to 30s. */
export function invalidatePriceCache(serviceProductId: string): void {
  for (const tier of ["consumer", "business", "reseller", "api"] as PriceTier[]) {
    priceCache.delete(`${serviceProductId}:${tier}`);
  }
}

export async function resolvePrice(
  serviceProductId: string,
  tier: PriceTier
): Promise<ResolvedPrice> {
  return priceCache.getOrLoad(`${serviceProductId}:${tier}`, () => resolvePriceUncached(serviceProductId, tier));
}

async function resolvePriceUncached(
  serviceProductId: string,
  tier: PriceTier
): Promise<ResolvedPrice> {
  const product = await db.query.serviceProducts.findFirst({
    where: eq(serviceProducts.id, serviceProductId),
  });
  if (!product) {
    throw new Error(`Unknown service product: ${serviceProductId}`);
  }
  if (product.status !== "ACTIVE") {
    throw new Error(`Service product ${serviceProductId} is not currently available`);
  }

  const rule = await db.query.pricingRules.findFirst({
    where: and(eq(pricingRules.serviceProductId, serviceProductId), eq(pricingRules.isActive, true)),
    orderBy: desc(pricingRules.createdAt),
  });
  if (!rule) {
    throw new Error(`No active pricing rule for service product ${serviceProductId}`);
  }

  const now = new Date();
  const promoActive =
    rule.promotionalPriceKobo != null &&
    (!rule.promotionalUntil || rule.promotionalUntil > now) &&
    tier === "consumer"; // promotions apply to consumer pricing only, by design

  if (promoActive && rule.promotionalPriceKobo != null) {
    return {
      serviceProductId,
      priceKobo: rule.promotionalPriceKobo,
      providerCostKobo: product.providerCostKobo,
      tier,
      isPromotional: true,
    };
  }

  const priceByTier: Record<PriceTier, number> = {
    consumer: rule.consumerPriceKobo,
    business: rule.businessPriceKobo,
    reseller: rule.resellerPriceKobo,
    api: rule.apiPriceKobo,
  };

  return {
    serviceProductId,
    priceKobo: priceByTier[tier],
    providerCostKobo: product.providerCostKobo,
    tier,
    isPromotional: false,
  };
}
