import { NextResponse } from "next/server";
import { and, eq, asc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { merchants, merchantPrices, serviceProducts, users, MERCHANT_STATUSES } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { validationResponse } from "@/lib/http/validation";

/** One merchant with their fixed prices, and every active data plan with its provider cost (admin only). */
export const GET = withAdminAuth<{ id: string }>("MANAGE_PRICING", async (_req, _session, ctx) => {
  const [row] = await db
    .select({ merchant: merchants, email: users.email })
    .from(merchants)
    .innerJoin(users, eq(users.id, merchants.userId))
    .where(eq(merchants.id, ctx.params.id))
    .limit(1);
  if (!row) return NextResponse.json({ error: "Merchant not found" }, { status: 404 });

  const [prices, plans] = await Promise.all([
    db.query.merchantPrices.findMany({ where: eq(merchantPrices.merchantId, row.merchant.id) }),
    db.query.serviceProducts.findMany({
      where: eq(serviceProducts.serviceType, "DATA"),
      orderBy: [asc(serviceProducts.network), asc(serviceProducts.name)],
    }),
  ]);

  return NextResponse.json({
    data: {
      merchant: { ...row.merchant, email: row.email },
      dataPrices: prices.map((p) => ({ serviceProductId: p.serviceProductId, priceKobo: p.priceKobo })),
      plans: plans
        .filter((p) => p.status === "ACTIVE")
        .map((p) => ({
          id: p.id,
          name: p.name,
          network: p.network,
          providerCostKobo: p.providerCostKobo,
        })),
    },
  });
});

const schema = z
  .object({
    status: z.enum(MERCHANT_STATUSES).optional(),
    dataDiscountPercent: z.number().int().min(0).max(100).optional(),
    adminNote: z.string().max(500).nullable().optional(),
    /** Fixed data prices in naira. `null` removes the override and falls back to the discount. */
    dataPrices: z
      .array(z.object({ serviceProductId: z.string().min(1), priceNaira: z.number().nonnegative().nullable() }))
      .max(200)
      .optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });

/**
 * Approve, suspend, or reject a merchant, and set their data prices.
 * Prices are checked against provider cost, so a merchant sale can't lose money.
 */
export const PATCH = withAdminAuth<{ id: string }>("MANAGE_PRICING", async (req, session, ctx) => {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);

  const merchant = await db.query.merchants.findFirst({ where: eq(merchants.id, ctx.params.id) });
  if (!merchant) return NextResponse.json({ error: "Merchant not found" }, { status: 404 });

  const { dataPrices = [], ...fields } = parsed.data;

  // Check every fixed price against provider cost before writing anything.
  for (const row of dataPrices) {
    if (row.priceNaira === null) continue;
    const product = await db.query.serviceProducts.findFirst({ where: eq(serviceProducts.id, row.serviceProductId) });
    if (!product || product.serviceType !== "DATA") {
      return NextResponse.json({ error: `Unknown data plan: ${row.serviceProductId}` }, { status: 404 });
    }
    if (Math.round(row.priceNaira * 100) < product.providerCostKobo) {
      return NextResponse.json(
        { error: `A merchant price can't be below the provider cost for ${product.name}.` },
        { status: 422 }
      );
    }
  }

  await db.transaction(async (tx) => {
    await tx
      .update(merchants)
      .set({
        ...(fields.status !== undefined ? { status: fields.status } : {}),
        ...(fields.status === "APPROVED" && !merchant.approvedAt ? { approvedAt: new Date() } : {}),
        ...(fields.dataDiscountPercent !== undefined ? { dataDiscountPercent: fields.dataDiscountPercent } : {}),
        ...(fields.adminNote !== undefined ? { adminNote: fields.adminNote } : {}),
      })
      .where(eq(merchants.id, merchant.id));

    for (const row of dataPrices) {
      if (row.priceNaira === null) {
        await tx
          .delete(merchantPrices)
          .where(and(eq(merchantPrices.merchantId, merchant.id), eq(merchantPrices.serviceProductId, row.serviceProductId)));
      } else {
        await tx
          .insert(merchantPrices)
          .values({
            merchantId: merchant.id,
            serviceProductId: row.serviceProductId,
            priceKobo: Math.round(row.priceNaira * 100),
          })
          .onConflictDoUpdate({
            target: [merchantPrices.merchantId, merchantPrices.serviceProductId],
            set: { priceKobo: Math.round(row.priceNaira * 100) },
          });
      }
    }
  });

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "MERCHANT_UPDATED",
    entity: "merchant",
    entityId: merchant.id,
    metadata: { ...fields, dataPriceCount: dataPrices.length },
  });

  return NextResponse.json({ data: { id: merchant.id } });
});
