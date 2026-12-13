import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricingRules, serviceProducts } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { invalidatePriceCache } from "@/lib/pricing/service";
import { validationResponse } from "@/lib/http/validation";

const schema = z.object({
  serviceProductId: z.string().min(1),
  enabled: z.boolean(),
});

/**
 * Turns a plan on or off for sale. A plan switched off by hand has no pausedReason, so Sync plans leaves it
 * alone (see lib/providers/sync.ts). Enabling needs an active price at or above the provider cost, so a plan
 * can't be switched on in a state that would fail or lose money.
 */
export const POST = withAdminAuth("MANAGE_PRICING", async (req, session) => {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);

  const product = await db.query.serviceProducts.findFirst({ where: eq(serviceProducts.id, parsed.data.serviceProductId) });
  if (!product) return NextResponse.json({ error: "Unknown service product" }, { status: 404 });

  if (parsed.data.enabled) {
    const rule = await db.query.pricingRules.findFirst({
      where: and(eq(pricingRules.serviceProductId, product.id), eq(pricingRules.isActive, true)),
    });
    if (!rule) {
      return NextResponse.json({ error: "Set a selling price before enabling this plan." }, { status: 422 });
    }
    if (rule.consumerPriceKobo < product.providerCostKobo) {
      return NextResponse.json({ error: "The selling price is below the provider cost. Raise the price first." }, { status: 422 });
    }
  }

  const nextStatus = parsed.data.enabled ? "ACTIVE" : "PAUSED";
  // Clearing pausedReason marks this as a manual decision, so sync won't turn the plan back on by itself.
  const metadata = Object.fromEntries(Object.entries(product.metadata ?? {}).filter(([k]) => k !== "pausedReason"));

  await db
    .update(serviceProducts)
    .set({ status: nextStatus, metadata })
    .where(eq(serviceProducts.id, product.id));

  invalidatePriceCache(product.id);

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: parsed.data.enabled ? "PLAN_ENABLED" : "PLAN_DISABLED",
    entity: "service_product",
    entityId: product.id,
    metadata: { name: product.name, network: product.network },
  });

  return NextResponse.json({ id: product.id, status: nextStatus });
});
