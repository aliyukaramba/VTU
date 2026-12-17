import { eq } from "drizzle-orm";
import { describeService } from "@/lib/transactions/describe";
import { notFound } from "next/navigation";
import { CheckCircle2, CircleDashed, XCircle } from "lucide-react";
import { db } from "@/lib/db";
import { transactionEvents, transactions, walletLedger, providerTransactions } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";
import { RefundButton } from "@/components/admin/RefundButton";
import { StuckTransactionPanel } from "@/components/admin/StuckTransactionPanel";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";
import { hasRefundEntry } from "@/lib/transactions/refund-wallet";
import { DetailList, Row, RowGroup, SectionTitle, formatDateTime } from "@/components/admin/ui";

export default async function AdminTransactionDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePageSession("/admin-login");
  const txn = await db.query.transactions.findFirst({ where: eq(transactions.id, params.id) });
  if (!txn) notFound();

  const [events, ledgerEntries, attempts] = await Promise.all([
    db.select().from(transactionEvents).where(eq(transactionEvents.transactionId, params.id)),
    db.select().from(walletLedger).where(eq(walletLedger.relatedTransactionId, params.id)),
    db.select().from(providerTransactions).where(eq(providerTransactions.transactionId, params.id)),
  ]);

  const [canResolve, alreadyRefunded] = await Promise.all([
    userHasPlatformPermission(session.user.id, "ISSUE_REFUNDS"),
    hasRefundEntry(txn.id),
  ]);
  const isStuck = txn.status === "PENDING_RECONCILIATION";
  const canRefund = canResolve && !alreadyRefunded && (txn.status === "FAILED" || isStuck);
  const requeries = events.filter((e) => e.eventType === "REQUERIED" && e.toStatus === "PENDING_RECONCILIATION").length;
  const escalated = events.some((e) => e.eventType === "ESCALATED");
  const ageMs = Date.now() - new Date(txn.createdAt).getTime();
  const ageLabel = ageMs >= 86_400_000 ? `${Math.floor(ageMs / 86_400_000)}d` : ageMs >= 3_600_000 ? `${Math.floor(ageMs / 3_600_000)}h` : `${Math.max(1, Math.floor(ageMs / 60_000))}m`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Transaction" backHref="/admin/transactions" />

      <GlassCard>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] text-ink-muted">{describeService(txn.type, txn.service)}</p>
            <p className="font-display mt-0.5 text-[28px] font-bold tracking-tight">{formatNaira(txn.amountKobo)}</p>
          </div>
          <StatusBadge status={txn.status} />
        </div>
        <p className="mt-1 break-all text-[11px] text-ink-faint">{txn.id}</p>
        <div className="mt-4 border-t border-border pt-4">
          <DetailList
            items={[
              { label: "User", value: txn.userId },
              { label: "Service", value: describeService(txn.type, txn.service) },
              { label: "Client ref", value: txn.clientReference },
              { label: "Provider ref", value: txn.providerReference ?? "—" },
              { label: "Provider cost", value: txn.providerCostKobo != null ? formatNaira(txn.providerCostKobo) : "—" },
              { label: "Profit", value: txn.profitKobo != null ? formatNaira(txn.profitKobo) : "—" },
            ]}
          />
        </div>
      </GlassCard>

      {isStuck && (
        <StuckTransactionPanel transactionId={txn.id} ageLabel={ageLabel} requeries={requeries} escalated={escalated} canResolve={canResolve} />
      )}

      {canRefund && <RefundButton transactionId={txn.id} />}
      {alreadyRefunded && (
        <p className="rounded-tile bg-surface-strong px-3.5 py-2.5 text-[13px] text-ink-muted">
          This transaction has already been refunded to the wallet it was charged to, so no further refund is possible.
        </p>
      )}

      <section>
        <SectionTitle>Timeline</SectionTitle>
        {events.length === 0 ? (
          <p className="text-[13px] text-ink-muted">No events recorded.</p>
        ) : (
          <GlassCard>
            <ol className="relative flex flex-col gap-4 border-l border-border-strong pl-5">
              {events.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full bg-accent ring-4 ring-white" />
                  <p className="text-[13px] font-semibold">{e.eventType}</p>
                  {e.fromStatus && e.toStatus && (
                    <p className="text-[12px] text-ink-muted">
                      {e.fromStatus} → {e.toStatus}
                    </p>
                  )}
                  {(() => {
                    const m = (e.metadata ?? {}) as Record<string, unknown>;
                    const detail = typeof m.error === "string" ? m.error : typeof m.providerMessage === "string" ? m.providerMessage : null;
                    return detail ? <p className="mt-0.5 break-words text-[12px] text-warn">{detail}</p> : null;
                  })()}
                  <p className="text-[11px] text-ink-faint">{formatDateTime(e.createdAt)}</p>
                </li>
              ))}
            </ol>
          </GlassCard>
        )}
      </section>

      <section>
        <SectionTitle>Ledger entries</SectionTitle>
        {ledgerEntries.length === 0 ? (
          <p className="text-[13px] text-ink-muted">No ledger entries.</p>
        ) : (
          <RowGroup>
            {ledgerEntries.map((l) => (
              <Row key={l.id} title={l.entryType} right={<span className="font-display font-semibold">{formatNaira(l.amountKobo)}</span>} />
            ))}
          </RowGroup>
        )}
      </section>

      <section>
        <SectionTitle>Provider attempts</SectionTitle>
        {attempts.length === 0 ? (
          <p className="text-[13px] text-ink-muted">No provider attempts.</p>
        ) : (
          <RowGroup>
            {attempts.map((a) => {
              const Icon = a.succeeded === true ? CheckCircle2 : a.succeeded === false ? XCircle : CircleDashed;
              const color = a.succeeded === true ? "text-emerald" : a.succeeded === false ? "text-danger" : "text-warn";
              return (
                <div key={a.id} className="flex items-start gap-3 px-4 py-3">
                  <Icon size={20} className={`mt-0.5 shrink-0 ${color}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">Attempt {a.attemptNumber}</p>
                    {a.errorMessage && <p className="mt-0.5 break-words text-[12px] text-ink-faint">{a.errorMessage}</p>}
                  </div>
                  <span className={`text-[12px] font-semibold ${color}`}>
                    {a.succeeded === true ? "Succeeded" : a.succeeded === false ? "Failed" : "Unresolved"}
                  </span>
                </div>
              );
            })}
          </RowGroup>
        )}
      </section>
    </div>
  );
}
