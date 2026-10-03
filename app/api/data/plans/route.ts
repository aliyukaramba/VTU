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

  const plans = await Promise.all(
    products.map(async (p) => {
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
    })
  );

  return NextResponse.json({ data: plans });
}
