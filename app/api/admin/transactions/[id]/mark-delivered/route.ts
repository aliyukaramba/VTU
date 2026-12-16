import { NextResponse } from "next/server";
import { purchaseFailedBody, purchaseSucceededBody } from "@/lib/transactions/describe";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactionEvents, transactions } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { hasRefundEntry } from "@/lib/transactions/refund-wallet";
import { notifyUser } from "@/lib/notifications/service";
import { notifyBusinessOfTransaction } from "@/lib/webhooks/transaction-events";

export const dynamic = "force-dynamic";

const schema = z.object({ reason: z.string().trim().min(5).max(280) });

/**
 * For a stuck purchase an admin has confirmed OUTSIDE the app (for
 * example on the provider's own dashboard) was delivered. Marks it
 * successful with no refund. The reason is mandatory and audited because
 * this closes the transaction on the admin's word alone.
 */
export const POST = withAdminAuth<{ id: string }>("ISSUE_REFUNDS", async (req, session, { params }) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a reason (at least 5 characters)" }, { status: 422 });

  const txn = await db.query.transactions.findFirst({ where: eq(transactions.id, params.id) });
  if (!txn) return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
  if (txn.status !== "PENDING_RECONCILIATION") {
    return NextResponse.json({ error: `Only transactions awaiting reconciliation can be marked delivered (this one is ${txn.status}).` }, { status: 409 });
  }
  if (await hasRefundEntry(txn.id)) {
    return NextResponse.json({ error: "This transaction has already been refunded, so it can't be marked delivered." }, { status: 409 });
  }

  const [moved] = await db
    .update(transactions)
    .set({ status: "SUCCESS", completedAt: new Date().toISOString() })
    .where(and(eq(transactions.id, txn.id), eq(transactions.status, "PENDING_RECONCILIATION")))
    .returning({ id: transactions.id });
  if (!moved) return NextResponse.json({ error: "Another process resolved this transaction first. Refresh the page." }, { status: 409 });

  const actor = `ADMIN:${session.user.id}`;
  await db.insert(transactionEvents).values({
    transactionId: txn.id,
    eventType: "MARKED_DELIVERED",
    fromStatus: "PENDING_RECONCILIATION",
    toStatus: "SUCCESS",
    actor,
    metadata: { reason: parsed.data.reason },
  });
  await recordAuditLog({
    actor,
    action: "TRANSACTION_MARKED_DELIVERED",
    entity: "transaction",
    entityId: txn.id,
    metadata: { reason: parsed.data.reason, amountKobo: txn.amountKobo },
  });
  await notifyUser(txn.userId, "Transaction successful", purchaseSucceededBody(txn, txn.amountKobo), { transactionId: txn.id });
  await notifyBusinessOfTransaction(txn, "transaction.success", "SUCCESS", { resolvedAfterPending: true, markedDeliveredByAdmin: true });

  return NextResponse.json({ ok: true });
});
