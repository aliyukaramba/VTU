import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactionEvents, transactions, walletLedger, providerTransactions } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth<{ id: string }>("VIEW_ALL_TRANSACTIONS", async (_req, _session, { params }) => {
  const txn = await db.query.transactions.findFirst({ where: eq(transactions.id, params.id) });
  if (!txn) return NextResponse.json({ error: "Transaction not found" }, { status: 404 });

  const [events, ledgerEntries, providerAttempts] = await Promise.all([
    db.select().from(transactionEvents).where(eq(transactionEvents.transactionId, params.id)),
    db.select().from(walletLedger).where(eq(walletLedger.relatedTransactionId, params.id)),
    db.select().from(providerTransactions).where(eq(providerTransactions.transactionId, params.id)),
  ]);

  // Sensitive provider credentials are never in these tables (they live
  // encrypted in provider_credentials, which nothing here queries) —
  // safe to return providerAttempts.responsePayload/requestPayload
  // verbatim for admin debugging (spec §72's explicit exception).
  return NextResponse.json({
    transaction: txn,
    timeline: events,
    ledgerEntries,
    providerAttempts,
  });
});
