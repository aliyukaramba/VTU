import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { refunds, transactions, wallets } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { creditWalletRefund } from "@/lib/wallet/service";
import { ledgerReferenceForTransaction } from "@/lib/transactions/reference";
import { DuplicateReferenceError } from "@/lib/wallet/errors";
import { getDebitedWalletId, hasRefundEntry } from "@/lib/transactions/refund-wallet";
import { recordAuditLog } from "@/lib/security/audit";
import { validationResponse } from "@/lib/http/validation";
import { refundScForTransaction } from "@/lib/referrals/service";
import { KOBO_PER_SC, scSpendFromMetadata } from "@/lib/referrals/rules";
import { notifyBusinessOfTransaction } from "@/lib/webhooks/transaction-events";

const schema = z.object({
  transactionId: z.string().min(1),
  reason: z.string().min(5),
});

/**
 * Spec §7 / §72: never refund merely because something timed out or
 * looks stuck — this endpoint exists for the admin who has ALREADY
 * done that reconciliation (manually or via the automated job) and
 * confirmed the provider did not deliver. It deliberately refuses to
 * run on a transaction that's still ambiguous.
 */
export const POST = withAdminAuth("ISSUE_REFUNDS", async (req, session) => {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }

  const txn = await db.query.transactions.findFirst({ where: eq(transactions.id, parsed.data.transactionId) });
  if (!txn) return NextResponse.json({ error: "Transaction not found" }, { status: 404 });

  // Only a confirmed failure can be refunded here. An unknown outcome (PENDING_RECONCILIATION) may
  // already have delivered the purchase, so it must be requeried and resolved first.
  if (txn.status !== "FAILED") {
    return NextResponse.json(
      { error: `Cannot refund a transaction in status ${txn.status}. Reconcile it first if it's still ambiguous.` },
      { status: 409 }
    );
  }

  // Automatic failure refunds, reconciliation refunds and admin refunds each use a
  // different ledger reference, so only this check stops a customer being paid twice.
  if (await hasRefundEntry(txn.id)) {
    return NextResponse.json({ error: "This transaction has already been refunded" }, { status: 409 });
  }

  const ownerType = txn.businessId ? "BUSINESS" : "USER";
  const ownerId = txn.businessId ?? txn.userId;
  const matchingWallet = await db.query.wallets.findFirst({
    where: and(eq(wallets.ownerType, ownerType), eq(wallets.ownerId, ownerId)),
  });
  // Refund the wallet the purchase was actually debited from when we can tell.
  const debitedWalletId = await getDebitedWalletId(txn.id);
  const refundWalletId = debitedWalletId ?? matchingWallet?.id;
  if (!refundWalletId) return NextResponse.json({ error: "Wallet not found for this transaction's owner" }, { status: 500 });

  // Part of the price may have been paid in SC. The naira part goes to the wallet
  // and the SC part goes back to the SC balance.
  const scSpend = scSpendFromMetadata(txn.metadata);
  const nairaRefundKobo = txn.amountKobo - scSpend * KOBO_PER_SC;

  const [refundRow] = await db
    .insert(refunds)
    .values({
      transactionId: txn.id,
      userId: txn.userId,
      amountKobo: nairaRefundKobo,
      reason: parsed.data.reason,
      status: "PENDING",
      approvedByUserId: session.user.id,
    })
    .returning();
  if (!refundRow) return NextResponse.json({ error: "Failed to create refund record" }, { status: 500 });

  // Atomic claim: only one request can move from "not refunded" to "refund in progress". A simultaneous
  // second request fails here, before any money moves.
  const claimed = await db
    .update(transactions)
    .set({ metadata: sql`coalesce(${transactions.metadata}, '{}'::jsonb) || jsonb_build_object('refundClaimedAt', now()::text)` })
    .where(and(eq(transactions.id, txn.id), sql`(${transactions.metadata}->>'refundClaimedAt') IS NULL`))
    .returning({ id: transactions.id });
  if (claimed.length === 0) {
    await db.update(refunds).set({ status: "REJECTED" }).where(eq(refunds.id, refundRow.id));
    return NextResponse.json({ error: "A refund for this transaction is already being processed." }, { status: 409 });
  }

  try {
    const ledgerResult = nairaRefundKobo > 0
      ? await creditWalletRefund({
          walletId: refundWalletId,
          amountKobo: nairaRefundKobo,
          reference: ledgerReferenceForTransaction(txn.id, "admin-refund"),
          description: `Manual admin refund: ${parsed.data.reason}`,
          relatedTransactionId: txn.id,
        })
      : null;
    if (scSpend > 0) {
      await refundScForTransaction(txn.id, txn.userId, scSpend);
    }

    await db
      .update(refunds)
      .set({ status: "PROCESSED", ledgerEntryId: ledgerResult?.id ?? null })
      .where(eq(refunds.id, refundRow.id));

    await db.update(transactions).set({ status: "REFUNDED" }).where(eq(transactions.id, txn.id));
    await notifyBusinessOfTransaction(txn, "transaction.refunded", "REFUNDED", { refundedKobo: nairaRefundKobo, scRefunded: scSpend });

    await recordAuditLog({
      actor: `ADMIN:${session.user.id}`,
      action: "REFUND_ISSUED",
      entity: "transaction",
      entityId: txn.id,
      metadata: { reason: parsed.data.reason, amountKobo: nairaRefundKobo, scRefunded: scSpend },
    });

    return NextResponse.json({ refundId: refundRow.id, status: "PROCESSED" });
  } catch (err) {
    if (err instanceof DuplicateReferenceError) {
      await db.update(refunds).set({ status: "REJECTED" }).where(eq(refunds.id, refundRow.id));
      return NextResponse.json({ error: "This transaction was already refunded" }, { status: 409 });
    }
    // Something failed before the refund completed: release the claim so the refund can be retried.
    await db
      .update(transactions)
      .set({ metadata: sql`coalesce(${transactions.metadata}, '{}'::jsonb) - 'refundClaimedAt'` })
      .where(eq(transactions.id, txn.id));
    throw err;
  }
});
