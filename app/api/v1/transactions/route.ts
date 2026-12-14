import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { withApiAuth } from "@/lib/security/api-route-helper";
import { BUSINESS_PERMISSIONS } from "@/lib/auth/rbac";
import { ApiAuthError } from "@/lib/security/api-auth";

export const dynamic = "force-dynamic";

const query = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  status: z.enum(["PENDING", "PROCESSING", "SUCCESS", "FAILED", "PENDING_RECONCILIATION", "REFUNDED", "CANCELLED"]).optional(),
  type: z.enum(["DATA", "AIRTIME", "ELECTRICITY", "CABLE", "REFUND"]).optional(),
});

/** Lists this business's transactions, newest first. Simulated TEST purchases are not stored, so they never appear here. */
export const GET = withApiAuth("/api/v1/transactions", async (req, ctx) => {
  if (!ctx.permissions.includes(BUSINESS_PERMISSIONS.VIEW_TRANSACTIONS)) {
    throw new ApiAuthError(403, "This API key does not have VIEW_TRANSACTIONS permission");
  }

  const parsed = query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }
  const { limit, offset, status, type } = parsed.data;

  const conditions = [eq(transactions.businessId, ctx.businessId)];
  if (status) conditions.push(eq(transactions.status, status));
  if (type) conditions.push(eq(transactions.type, type));

  const rows = await db.query.transactions.findMany({
    where: and(...conditions),
    orderBy: [desc(transactions.createdAt)],
    limit,
    offset,
  });

  return NextResponse.json({ data: rows.map(toApiTransaction), limit, offset });
});

function toApiTransaction(txn: typeof transactions.$inferSelect) {
  return {
    id: txn.id,
    type: txn.type,
    service: txn.service,
    status: txn.status,
    amountKobo: txn.amountKobo,
    clientReference: txn.clientReference,
    providerReference: txn.providerReference,
    createdAt: txn.createdAt,
    completedAt: txn.completedAt,
  };
}
