import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { serviceProducts } from "@/lib/db/schema";
import { applyMerchantPricing, findApprovedMerchant, loadMerchantPriceMap } from "@/lib/merchants/pricing";
import { resolvePrice } from "@/lib/pricing/service";
import { requireSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  let userId: string;
  try {
    userId = (await requireSession()).user.id;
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

  // Loaded once for the whole list, so merchant pricing doesn't add a query per plan.
  const merchant = await findApprovedMerchant(userId);
  const merchantPriceMap = merchant ? await loadMerchantPriceMap(merchant.id) : null;

  // A plan with no selling price yet makes resolvePrice throw. Skip those plans instead of failing the
  // whole list, so one unpriced plan doesn't hide every other plan on the page.
  const priced = await Promise.all(
    products.map(async (p) => {
      try {
        // Shows the price this customer will actually pay: merchant pricing for approved merchants.
        const base = await resolvePrice(p.id, "consumer");
        const price = merchant ? applyMerchantPricing(base, merchant, merchantPriceMap?.get(p.id)) : base;
        return {
          id: p.id,
          network: p.network,
          name: p.name,
          capacity: p.capacity,
          validity: p.validity,
          priceKobo: price.priceKobo,
          isPromotional: price.isPromotional,
          merchantPrice: merchant !== null,
        };
      } catch (err) {
        console.warn(`[data-plans] skipping unpriced plan ${p.id}`, err instanceof Error ? err.message : err);
        return null;
      }
    })
  );

  return NextResponse.json({ data: priced.filter((plan): plan is NonNullable<typeof plan> => plan !== null) });
}
