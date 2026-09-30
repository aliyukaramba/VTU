import Link from "next/link";
import { desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { providers, providerHealthLogs, riskEvents, transactions } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";

export default async function AdminOverviewPage() {
  const [allProviders, recentTxns, openRiskEvents] = await Promise.all([
    db.query.providers.findMany(),
    db.select().from(transactions).orderBy(desc(transactions.createdAt)).limit(10),
    db.select().from(riskEvents).where(isNull(riskEvents.resolvedAt)).orderBy(desc(riskEvents.createdAt)).limit(5),
  ]);

  const providerHealth = await Promise.all(
    allProviders.map(async (p) => {
      const [latest] = await db
        .select()
        .from(providerHealthLogs)
        .where(eq(providerHealthLogs.providerId, p.id))
        .orderBy(desc(providerHealthLogs.checkedAt))
        .limit(1);
      return { ...p, latestHealth: latest ?? null };
    })
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Admin" backHref="/more" />

      <nav className="flex flex-wrap gap-2 text-[13px]">
        {[
          ["/admin/transactions", "Transactions"],
          ["/admin/withdrawals", "Withdrawals"],
          ["/admin/pricing", "Pricing"],
          ["/admin/risk", "Risk"],
          ["/admin/analytics", "Analytics"],
          ["/admin/users", "Users"],
          ["/admin/businesses", "Businesses"],
          ["/admin/audit-logs", "Audit log"],
          ["/admin/support", "Support"],
          ["/admin/settings", "Settings"],
        ].map(([href, label]) => (
          <Link key={href} href={href!} className="tap-scale rounded-pill border border-border-strong px-3.5 py-1.5 text-ink-muted hover:text-ink">
            {label}
          </Link>
        ))}
      </nav>

      <section>
        <h2 className="font-display mb-3 text-[16px] font-semibold">Providers</h2>
        <div className="grid grid-cols-2 gap-3">
          {providerHealth.map((p) => (
            <GlassCard key={p.id}>
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-medium">{p.name}</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    p.latestHealth?.status === "HEALTHY" ? "bg-emerald" : p.latestHealth?.status === "DEGRADED" ? "bg-gold" : "bg-danger"
                  }`}
                />
              </div>
              <p className="mt-1 text-[12px] text-ink-faint">
                {p.latestHealth ? `${p.latestHealth.avgResponseMs ?? "—"}ms avg` : "No health data yet"}
              </p>
            </GlassCard>
          ))}
        </div>
      </section>

      {openRiskEvents.length > 0 && (
        <section>
          <h2 className="font-display mb-3 text-[16px] font-semibold">Unresolved risk events</h2>
          <div className="flex flex-col gap-2">
            {openRiskEvents.map((e) => (
              <GlassCard key={e.id} className="flex items-center justify-between">
                <div>
                  <p className="text-[13px] font-medium">{e.eventType}</p>
                  <p className="text-[11px] text-ink-faint">{new Date(e.createdAt).toLocaleString("en-NG")}</p>
                </div>
                <StatusBadge status={e.severity} />
              </GlassCard>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[16px] font-semibold">Recent transactions</h2>
          <Link href="/admin/transactions" className="text-[13px] text-ink-muted">
            See all
          </Link>
        </div>
        <div className="flex flex-col gap-2">
          {recentTxns.map((t) => (
            <Link key={t.id} href={`/admin/transactions/${t.id}`} className="tap-scale glass-card flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-[13px] font-medium">{t.service ?? t.type}</p>
                <p className="text-[11px] text-ink-faint">{t.userId}</p>
              </div>
              <div className="text-right">
                <p className="text-[13px]">{formatNaira(t.amountKobo)}</p>
                <StatusBadge status={t.status} />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
