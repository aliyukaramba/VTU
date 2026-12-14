import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { serviceProducts } from "@/lib/db/schema";
import { resolvePrice } from "@/lib/pricing/service";
import { withApiAuth } from "@/lib/security/api-route-helper";
import { ApiAuthError } from "@/lib/security/api-auth";

const PROVIDERS = ["DSTV", "GOTV", "STARTIMES"] as const;

/** Cable bouquets that are ACTIVE and priced for API clients. Unpriced bouquets are not offered. */
export const GET = withApiAuth("/api/v1/cable/packages", async (req) => {
  const provider = new URL(req.url).searchParams.get("provider")?.toUpperCase();
  if (!provider || !(PROVIDERS as readonly string[]).includes(provider)) {
    throw new ApiAuthError(422, "provider must be one of DSTV, GOTV, STARTIMES");
  }

  const products = await db.query.serviceProducts.findMany({
    where: and(eq(serviceProducts.serviceType, "CABLE"), eq(serviceProducts.status, "ACTIVE")),
  });

  const packages = (
    await Promise.all(
      products
        .filter((p) => (p.metadata as { cableProvider?: string } | null)?.cableProvider === provider)
        .map(async (p) => {
          try {
            const price = await resolvePrice(p.id, "api");
            return { id: p.id, name: p.name, priceKobo: price.priceKobo };
          } catch {
            return null;
          }
        })
    )
  )
    .filter((p): p is NonNullable<typeof p> => p !== null)
    .sort((a, b) => a.priceKobo - b.priceKobo);

  return NextResponse.json({ provider, data: packages });
});
