import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { serviceProducts } from "@/lib/db/schema";
import { resolvePrice } from "@/lib/pricing/service";
import { requireSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/**
 * cable packages don't have a dedicated "provider" column (network is
 * DATA-specific) — DSTV/GOTV/STARTIMES is stored in metadata.cableProvider
 * at seed/sync time. Filtered here rather than adding a column this
 * phase didn't need elsewhere.
 */
export async function GET(req: Request) {
  try {
    await requireSession();
  } catch {
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const cableProvider = new URL(req.url).searchParams.get("cableProvider");

  const products = await db.query.serviceProducts.findMany({
    where: and(eq(serviceProducts.serviceType, "CABLE"), eq(serviceProducts.status, "ACTIVE")),
  });

  const filtered = cableProvider
    ? products.filter((p) => (p.metadata as { cableProvider?: string } | null)?.cableProvider === cableProvider)
    : products;

  const packages = await Promise.all(
    filtered.map(async (p) => {
      const price = await resolvePrice(p.id, "consumer");
      return {
        id: p.id,
        name: p.name,
        cableProvider: (p.metadata as { cableProvider?: string } | null)?.cableProvider ?? null,
        priceKobo: price.priceKobo,
      };
    })
  );

  return NextResponse.json({ data: packages });
}
