import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { serviceProducts } from "@/lib/db/schema";
import { resolvePrice } from "@/lib/pricing/service";
import { requireSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const network = new URL(req.url).searchParams.get("network");

  const products = await db.query.serviceProducts.findMany({
    where: and(
      eq(serviceProducts.serviceType, "DATA"),
      eq(serviceProducts.status, "ACTIVE"),
      ...(network ? [eq(serviceProducts.network, network as "MTN" | "GLO" | "AIRTEL" | "9MOBILE")] : [])
    ),
  });

  // A plan with no selling price yet makes resolvePrice throw. Skip those plans instead of failing the
  // whole list, so one unpriced plan doesn't hide every other plan on the page.
  const priced = await Promise.all(
    products.map(async (p) => {
      try {
        const price = await resolvePrice(p.id, "consumer");
        return {
          id: p.id,
          network: p.network,
          name: p.name,
          capacity: p.capacity,
          validity: p.validity,
          priceKobo: price.priceKobo,
          isPromotional: price.isPromotional,
        };
      } catch (err) {
        console.warn(`[data-plans] skipping unpriced plan ${p.id}`, err instanceof Error ? err.message : err);
        return null;
      }
    })
  );

  return NextResponse.json({ data: priced.filter((plan): plan is NonNullable<typeof plan> => plan !== null) });
}
