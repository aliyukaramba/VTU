import { NextResponse } from "next/server";
import { desc, eq, inArray, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactionEvents } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { reconcileTransaction } from "@/lib/reconciliation/transaction";

export const dynamic = "force-dynamic";

const COOLDOWN_MS = 15_000;

/**
 * Ask the provider about one stuck purchase right now. It may refund the
 * customer if the provider says the purchase failed, so it needs the same
 * permission as issuing a refund.
 */
export const POST = withAdminAuth<{ id: string }>("ISSUE_REFUNDS", async (_req, session, { params }) => {
  const [last] = await db
    .select({ at: transactionEvents.createdAt })
    .from(transactionEvents)
    .where(and(eq(transactionEvents.transactionId, params.id), inArray(transactionEvents.eventType, ["REQUERIED", "REQUERY_ERROR"])))
    .orderBy(desc(transactionEvents.createdAt))
    .limit(1);
  if (last && Date.now() - new Date(last.at).getTime() < COOLDOWN_MS) {
    return NextResponse.json({ error: "Just checked. Give the provider a few seconds, then try again." }, { status: 429 });
  }

  const result = await reconcileTransaction(params.id, `ADMIN:${session.user.id}`);
  const status = result.outcome === "NOT_ELIGIBLE" ? 409 : 200;
  return NextResponse.json({ result }, { status });
});
