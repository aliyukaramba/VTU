"use client";

import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { GlassCard } from "@/components/ui/GlassCard";
import { formatNaira } from "@/lib/wallet/money";

const RANGES = [
  ["today", "Today"],
  ["7d", "7 days"],
  ["30d", "30 days"],
  ["90d", "90 days"],
  ["all", "All time"],
] as const;

interface Analytics {
  transactionsByStatus: { status: string; count: number }[];
  transactionsByType: { type: string; count: number; amountKobo: number }[];
  revenueKobo: number;
  providerCostKobo: number;
  grossProfitKobo: number;
  activeUsers: number;
  walletFunding: { totalKobo: number; count: number };
  refunds: { totalKobo: number; count: number };
  giveaways: { count: number; recipients: number };
  apiRequests: number;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <GlassCard>
      <p className="text-[12px] text-ink-muted">{label}</p>
      <p className="font-display mt-1 text-[20px] font-semibold">{value}</p>
    </GlassCard>
  );
}

export function AnalyticsDashboard() {
  const [range, setRange] = useState<(typeof RANGES)[number][0]>("7d");
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/analytics?range=${range}`)
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, [range]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {RANGES.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setRange(key)}
            className={clsx(
              "tap-scale shrink-0 rounded-pill border px-3.5 py-1.5 text-[13px]",
              range === key ? "border-accent bg-accent-soft text-accent" : "border-border-strong text-ink-muted"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {loading || !data ? (
        <p className="text-[13px] text-ink-muted">Loading…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Revenue" value={formatNaira(data.revenueKobo)} />
            <Stat label="Gross profit" value={formatNaira(data.grossProfitKobo)} />
            <Stat label="Provider cost" value={formatNaira(data.providerCostKobo)} />
            <Stat label="Active users" value={String(data.activeUsers)} />
            <Stat label="Wallet funding" value={`${formatNaira(data.walletFunding.totalKobo)} · ${data.walletFunding.count}`} />
            <Stat label="Refunds" value={`${formatNaira(data.refunds.totalKobo)} · ${data.refunds.count}`} />
            <Stat label="Giveaway volume" value={`${data.giveaways.count} sent · ${data.giveaways.recipients} recipients`} />
            <Stat label="API requests" value={String(data.apiRequests)} />
          </div>

          <section>
            <h2 className="font-display mb-2 text-[14px] font-semibold">By status</h2>
            <GlassCard className="flex flex-col gap-2 text-[13px]">
              {data.transactionsByStatus.map((s) => (
                <div key={s.status} className="flex justify-between">
                  <span className="text-ink-muted">{s.status}</span>
                  <span>{s.count}</span>
                </div>
              ))}
            </GlassCard>
          </section>

          <section>
            <h2 className="font-display mb-2 text-[14px] font-semibold">By type</h2>
            <GlassCard className="flex flex-col gap-2 text-[13px]">
              {data.transactionsByType.map((t) => (
                <div key={t.type} className="flex justify-between">
                  <span className="text-ink-muted">{t.type}</span>
                  <span>
                    {t.count} · {formatNaira(t.amountKobo)}
                  </span>
                </div>
              ))}
            </GlassCard>
          </section>
        </>
      )}
    </div>
  );
}
