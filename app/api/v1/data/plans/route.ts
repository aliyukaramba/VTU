import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { serviceProducts } from "@/lib/db/schema";
import { resolvePrice } from "@/lib/pricing/service";
import { withApiAuth } from "@/lib/security/api-route-helper";
import { ApiAuthError } from "@/lib/security/api-auth";

const NETWORKS = ["MTN", "GLO", "AIRTEL", "9MOBILE"] as const;

/**
 * Data plans that are ACTIVE and priced for API clients. Use `id` as `serviceProductId` when buying.
 * Optional `?network=MTN` filter. Plans without a price rule are left out rather than failing the list.
 */
export const GET = withApiAuth("/api/v1/data/plans", async (req) => {
  const network = new URL(req.url).searchParams.get("network")?.toUpperCase();
  if (network && !(NETWORKS as readonly string[]).includes(network)) {
    throw new ApiAuthError(422, "network must be one of MTN, GLO, AIRTEL, 9MOBILE");
  }

  const products = await db.query.serviceProducts.findMany({
    where: and(
      eq(serviceProducts.serviceType, "DATA"),
      eq(serviceProducts.status, "ACTIVE"),
      network ? eq(serviceProducts.network, network as (typeof NETWORKS)[number]) : undefined
    ),
  });

  const plans = (
    await Promise.all(
      products.map(async (p) => {
        try {
          const price = await resolvePrice(p.id, "api");
          return {
            id: p.id,
            network: p.network,
            name: p.name,
            capacity: p.capacity,
            validity: p.validity,
            priceKobo: price.priceKobo,
          };
        } catch {
          return null;
        }
      })
    )
  ).filter((p): p is NonNullable<typeof p> => p !== null);

  return NextResponse.json({ data: plans });
});
