import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { authenticateApiRequest, recordApiUsage, ApiAuthError } from "@/lib/security/api-auth";
import { BUSINESS_PERMISSIONS } from "@/lib/auth/rbac";

export const dynamic = "force-dynamic";

/**
 * Deliberately NOT built on withApiAuth (which assumes no path params) —
 * kept as a standalone handler so the ownership check (spec §65: a
 * client must never read another business's transaction) is impossible
 * to accidentally skip by being buried in a shared wrapper.
 */
export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const start = Date.now();
  let statusCode = 500;
  let apiKeyId: string | undefined;

  try {
    const ctx = await authenticateApiRequest(req);
    apiKeyId = ctx.apiKeyId;

    if (!ctx.permissions.includes(BUSINESS_PERMISSIONS.VIEW_TRANSACTIONS)) {
      statusCode = 403;
      return NextResponse.json({ error: "This API key does not have VIEW_TRANSACTIONS permission" }, { status: 403 });
    }

    const txn = await db.query.transactions.findFirst({ where: eq(transactions.id, params.id) });

    // 404 (not 403) whether it doesn't exist OR belongs to someone
    // else — never confirm another business's transaction exists.
    if (!txn || txn.businessId !== ctx.businessId) {
      statusCode = 404;
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    statusCode = 200;
    return NextResponse.json({
      id: txn.id,
      type: txn.type,
      service: txn.service,
      status: txn.status,
      amountKobo: txn.amountKobo,
      clientReference: txn.clientReference,
      providerReference: txn.providerReference,
      createdAt: txn.createdAt,
      completedAt: txn.completedAt,
    });
  } catch (err) {
    if (err instanceof ApiAuthError) {
      statusCode = err.status;
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    statusCode = 500;
    console.error("[v1/transactions/:id] unexpected error", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  } finally {
    if (apiKeyId) {
      await recordApiUsage({
        apiKeyId,
        endpoint: "/api/v1/transactions/:id",
        method: "GET",
        statusCode,
        latencyMs: Date.now() - start,
      });
    }
  }
}
