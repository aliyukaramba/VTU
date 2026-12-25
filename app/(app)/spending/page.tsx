import { Phone, Wifi, Zap, Tv, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { spendingSummary, type SpendType } from "@/lib/spending/summary";
import { formatNaira } from "@/lib/wallet/money";

export const dynamic = "force-dynamic";

const SERVICES: { type: SpendType; label: string; icon: LucideIcon }[] = [
  { type: "AIRTIME", label: "Airtime", icon: Phone },
  { type: "DATA", label: "Data", icon: Wifi },
  { type: "ELECTRICITY", label: "Electricity", icon: Zap },
  { type: "CABLE", label: "Cable TV", icon: Tv },
  { type: "GIVEAWAY", label: "Send to many", icon: Users },
];

function monthName(key: string): string {
  const [y = "2000", m = "1"] = key.split("-");
  return new Date(Date.UTC(Number(y), Number(m) - 1, 1)).toLocaleDateString("en-NG", { month: "short", timeZone: "UTC" });
}

export default async function SpendingPage() {
  const session = await requirePageSession();
  const summary = await spendingSummary(session.user.id);

  const current = summary.months.find((m) => m.month === summary.currentMonth);
  const thisTotal = current?.totalKobo ?? 0;
  const thisCount = current?.count ?? 0;
  const maxMonth = Math.max(1, ...summary.months.map((m) => m.totalKobo));
  const byType = summary.currentMonthByType;
  const maxType = Math.max(1, ...SERVICES.map((s) => byType[s.type] ?? 0));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Spending" backHref="/more" />

      <GlassCard className="flex flex-col gap-1 p-6">
        <p className="text-[13px] font-medium text-ink-muted">Spent this month</p>
        <p className="font-display text-[34px] font-bold tracking-tight text-ink">{formatNaira(thisTotal)}</p>
        <p className="text-[13px] text-ink-faint">
          {thisCount === 0 ? "No purchases yet this month" : `${thisCount} ${thisCount === 1 ? "purchase" : "purchases"} this month`}
        </p>
      </GlassCard>

      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[13px] font-semibold uppercase tracking-wide text-ink-muted">Last 6 months</h2>
        <GlassCard className="flex h-44 items-end gap-3 p-5">
          {summary.months.map((m) => {
            const h = Math.max(4, Math.round((m.totalKobo / maxMonth) * 100));
            const isCurrent = m.month === summary.currentMonth;
            return (
              <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <div
                  className={isCurrent ? "w-full rounded-full bg-accent" : "w-full rounded-full bg-accent-soft"}
                  style={{ height: `${h}%` }}
                  title={formatNaira(m.totalKobo)}
                />
                <span className={isCurrent ? "text-[11px] font-bold text-ink" : "text-[11px] text-ink-faint"}>{monthName(m.month)}</span>
              </div>
            );
          })}
        </GlassCard>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[13px] font-semibold uppercase tracking-wide text-ink-muted">This month by service</h2>
        <GlassCard className="flex flex-col gap-4 p-5">
          {SERVICES.map((s) => {
            const amount = byType[s.type] ?? 0;
            const Icon = s.icon;
            return (
              <div key={s.type} className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Icon size={18} />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[15px] font-semibold text-ink">{s.label}</span>
                    <span className="text-[15px] font-bold text-ink">{formatNaira(amount)}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-strong">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round((amount / maxType) * 100)}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </GlassCard>
      </section>

      <p className="px-1 text-[12px] leading-relaxed text-ink-faint">
        Totals are the full value of successful purchases. Refunds and wallet funding are not counted.
      </p>
    </div>
  );
}
