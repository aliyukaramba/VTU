import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { serviceProducts } from "@/lib/db/schema";
import { resolvePrice } from "@/lib/pricing/service";
import { authenticateApiRequest, recordApiUsage, ApiAuthError } from "@/lib/security/api-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const start = Date.now();
  let statusCode = 200;
  let ctx;

  try {
    ctx = await authenticateApiRequest(req);

    const products = await db.query.serviceProducts.findMany({
      where: and(eq(serviceProducts.serviceType, "DATA"), eq(serviceProducts.status, "ACTIVE")),
    });

    const plans = await Promise.all(
      products.map(async (p) => {
        const price = await resolvePrice(p.id, "api");
        return {
          id: p.id,
          network: p.network,
          name: p.name,
          capacity: p.capacity,
          validity: p.validity,
          priceKobo: price.priceKobo,
        };
      })
    );

    return NextResponse.json({ data: plans });
  } catch (err) {
    if (err instanceof ApiAuthError) {
      statusCode = err.status;
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    statusCode = 500;
    console.error("[v1/data/plans] unexpected error", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  } finally {
    if (ctx) {
      await recordApiUsage({
        apiKeyId: ctx.apiKeyId,
        endpoint: "/api/v1/data/plans",
        method: "GET",
        statusCode,
        latencyMs: Date.now() - start,
      });
    }
  }
}
