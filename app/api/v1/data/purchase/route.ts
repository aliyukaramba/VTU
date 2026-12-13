import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { serviceProducts } from "@/lib/db/schema";
import { db } from "@/lib/db";
import { purchaseData } from "@/lib/transactions/data-purchase";
import { withIdempotencyGuard } from "@/lib/transactions/idempotency-guard";
import { withApiAuth } from "@/lib/security/api-route-helper";
import { getOrCreateWallet } from "@/lib/wallet/service";
import { dispatchWebhookEvent } from "@/lib/webhooks/dispatch";
import { checkLowBalanceAndNotify } from "@/lib/webhooks/low-balance";
import { BUSINESS_PERMISSIONS } from "@/lib/auth/rbac";

const schema = z.object({
  serviceProductId: z.string().min(1),
  phoneNumber: z.string().min(10).max(15),
  // True if the recipient's number was ported from another network. Optional; defaults to false.
  isPortedNumber: z.boolean().optional().default(false),
});

export const POST = withApiAuth("/api/v1/data/purchase", async (req, ctx) => {
  if (!ctx.permissions.includes(BUSINESS_PERMISSIONS.MAKE_TRANSACTION)) {
    return NextResponse.json({ error: "This API key does not have MAKE_TRANSACTION permission" }, { status: 403 });
  }

  const idempotencyKey = req.headers.get("idempotency-key");
  if (!idempotencyKey) {
    return NextResponse.json({ error: "Idempotency-Key header is required" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const product = await db.query.serviceProducts.findFirst({ where: eq(serviceProducts.id, parsed.data.serviceProductId) });
  if (!product || product.serviceType !== "DATA" || !product.network) {
    return NextResponse.json({ error: "Unknown or unavailable data plan" }, { status: 404 });
  }

  const wallet = await getOrCreateWallet("BUSINESS", ctx.businessId);

  const result = await withIdempotencyGuard(idempotencyKey, () =>
    purchaseData({
      userId: ctx.businessId, // attributed to the business, not an individual staff user, for API-initiated purchases
      businessId: ctx.businessId,
      walletId: wallet.id,
      serviceProductId: product.id,
      providerPlanId: product.providerPlanId,
      network: product.network as "MTN" | "GLO" | "AIRTEL" | "9MOBILE",
      rawPhoneNumber: parsed.data.phoneNumber,
      isPortedNumber: parsed.data.isPortedNumber,
      priceTier: "api",
      idempotencyKeyOverride: idempotencyKey,
    })
  );

  const eventMap = { SUCCESS: "transaction.success", FAILED: "transaction.failed", PENDING_RECONCILIATION: "transaction.pending" } as const;
  await dispatchWebhookEvent(ctx.businessId, eventMap[result.status], {
    transactionId: result.transactionId,
    status: result.status,
    amountKobo: result.amountKobo,
  });

  await checkLowBalanceAndNotify(ctx.businessId, wallet.id);

  return NextResponse.json(result, { status: result.status === "SUCCESS" ? 200 : 202 });
});
