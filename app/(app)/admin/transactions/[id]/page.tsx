import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { transactionEvents, transactions, walletLedger, providerTransactions } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";
import { RefundButton } from "@/components/admin/RefundButton";

export default async function AdminTransactionDetailPage({ params }: { params: { id: string } }) {
  const txn = await db.query.transactions.findFirst({ where: eq(transactions.id, params.id) });
  if (!txn) notFound();

  const [events, ledgerEntries, attempts] = await Promise.all([
    db.select().from(transactionEvents).where(eq(transactionEvents.transactionId, params.id)),
    db.select().from(walletLedger).where(eq(walletLedger.relatedTransactionId, params.id)),
    db.select().from(providerTransactions).where(eq(providerTransactions.transactionId, params.id)),
  ]);

  const canRefund = txn.status === "FAILED" || txn.status === "PENDING_RECONCILIATION";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Transaction" backHref="/admin/transactions" />

      <GlassCard>
        <div className="flex items-center justify-between">
          <p className="font-display text-[20px] font-semibold">{formatNaira(txn.amountKobo)}</p>
          <StatusBadge status={txn.status} />
        </div>
        <p className="mt-1 text-[12px] text-ink-faint">{txn.id}</p>
        <div className="mt-3 flex flex-col gap-1 border-t border-border pt-3 text-[13px]">
          <div className="flex justify-between"><span className="text-ink-muted">User</span><span>{txn.userId}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">Service</span><span>{txn.service}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">Client ref</span><span>{txn.clientReference}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">Provider ref</span><span>{txn.providerReference ?? "—"}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">Provider cost</span><span>{txn.providerCostKobo != null ? formatNaira(txn.providerCostKobo) : "—"}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">Profit</span><span>{txn.profitKobo != null ? formatNaira(txn.profitKobo) : "—"}</span></div>
        </div>
      </GlassCard>

      {canRefund && <RefundButton transactionId={txn.id} />}

      <section>
        <h2 className="font-display mb-2 text-[14px] font-semibold">Timeline</h2>
        <div className="flex flex-col gap-2">
          {events.map((e) => (
            <GlassCard key={e.id} className="text-[12.5px]">
              <span className="text-ink-muted">{new Date(e.createdAt).toLocaleString("en-NG")}</span> — {e.eventType}
              {e.fromStatus && e.toStatus && ` (${e.fromStatus} → ${e.toStatus})`}
            </GlassCard>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display mb-2 text-[14px] font-semibold">Ledger entries</h2>
        <div className="flex flex-col gap-2">
          {ledgerEntries.map((l) => (
            <GlassCard key={l.id} className="flex justify-between text-[12.5px]">
              <span>{l.entryType}</span>
              <span>{formatNaira(l.amountKobo)}</span>
            </GlassCard>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display mb-2 text-[14px] font-semibold">Provider attempts</h2>
        <div className="flex flex-col gap-2">
          {attempts.map((a) => (
            <GlassCard key={a.id} className="text-[12.5px]">
              <div className="flex justify-between">
                <span>Attempt {a.attemptNumber}</span>
                <span className={a.succeeded ? "text-emerald" : a.succeeded === false ? "text-danger" : "text-gold"}>
                  {a.succeeded === true ? "Succeeded" : a.succeeded === false ? "Failed" : "Unresolved"}
                </span>
              </div>
              {a.errorMessage && <p className="mt-1 text-ink-faint">{a.errorMessage}</p>}
            </GlassCard>
          ))}
        </div>
      </section>
    </div>
  );
}
