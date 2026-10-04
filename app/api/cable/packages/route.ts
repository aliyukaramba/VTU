import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { serviceProducts } from "@/lib/db/schema";
import { resolvePrice } from "@/lib/pricing/service";
import { requireSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const PROVIDERS = ["DSTV", "GOTV", "STARTIMES"] as const;

/** Bouquets the customer can buy right now: ACTIVE and priced. Unpriced ones are simply not offered. */
export async function GET(req: Request) {
  try {
    await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const provider = new URL(req.url).searchParams.get("provider")?.toUpperCase();
  if (!provider || !(PROVIDERS as readonly string[]).includes(provider)) {
    return NextResponse.json({ error: "Choose DSTV, GOTV or Startimes." }, { status: 422 });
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
            const price = await resolvePrice(p.id, "consumer");
            return { id: p.id, name: p.name, priceKobo: price.priceKobo, isPromotional: price.isPromotional };
          } catch {
            return null; // no active pricing rule yet — not for sale
          }
        })
    )
  )
    .filter((p): p is NonNullable<typeof p> => p !== null)
    .sort((a, b) => a.priceKobo - b.priceKobo);

  return NextResponse.json({ data: packages });
}
