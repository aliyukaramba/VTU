import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricingRules, serviceProducts } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { invalidatePriceCache } from "@/lib/pricing/service";

const schema = z.object({
  serviceProductId: z.string().min(1),
  consumerPriceNaira: z.number().positive(),
  businessPriceNaira: z.number().positive(),
  resellerPriceNaira: z.number().positive(),
  apiPriceNaira: z.number().positive(),
  promotionalPriceNaira: z.number().positive().optional(),
  promotionalUntil: z.string().datetime().optional(),
});

/**
 * Spec §50: admins set pricing server-side; clients never modify their
 * own price. Writing a NEW active pricingRules row rather than
 * updating in place preserves history — old rows just get
 * isActive=false, so "what was the price on the day this historical
 * transaction happened" stays answerable even though
 * resolvePrice()(pricing/service.ts) only ever looks at the current one.
 */
export const POST = withAdminAuth("MANAGE_PRICING", async (req, session) => {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const product = await db.query.serviceProducts.findFirst({ where: eq(serviceProducts.id, parsed.data.serviceProductId) });
  if (!product) return NextResponse.json({ error: "Unknown service product" }, { status: 404 });

  if (parsed.data.consumerPriceNaira * 100 < product.providerCostKobo) {
    return NextResponse.json(
      { error: "Consumer price cannot be below provider cost — that's a guaranteed loss on every sale" },
      { status: 422 }
    );
  }

  const result = await db.transaction(async (tx) => {
    await tx
      .update(pricingRules)
      .set({ isActive: false })
      .where(and(eq(pricingRules.serviceProductId, parsed.data.serviceProductId), eq(pricingRules.isActive, true)));

    const [created] = await tx
      .insert(pricingRules)
      .values({
        serviceProductId: parsed.data.serviceProductId,
        consumerPriceKobo: Math.round(parsed.data.consumerPriceNaira * 100),
        businessPriceKobo: Math.round(parsed.data.businessPriceNaira * 100),
        resellerPriceKobo: Math.round(parsed.data.resellerPriceNaira * 100),
        apiPriceKobo: Math.round(parsed.data.apiPriceNaira * 100),
        promotionalPriceKobo: parsed.data.promotionalPriceNaira ? Math.round(parsed.data.promotionalPriceNaira * 100) : undefined,
        promotionalUntil: parsed.data.promotionalUntil ? new Date(parsed.data.promotionalUntil) : undefined,
        isActive: true,
        updatedByUserId: session.user.id,
      })
      .returning();

    return created;
  });

  invalidatePriceCache(parsed.data.serviceProductId);

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "PRICING_RULE_UPDATED",
    entity: "service_product",
    entityId: parsed.data.serviceProductId,
    metadata: parsed.data,
  });

  return NextResponse.json(result, { status: 201 });
});
