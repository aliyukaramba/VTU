"use client";

import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { Activity, ArrowDownToLine, Apple, Gift, Globe, Percent, RotateCcw, Smartphone, Users } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { SectionTitle, StatTile } from "./ui";
import { formatNaira } from "@/lib/wallet/money";
import { safeFetch, friendlyError } from "@/lib/errors/client";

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
  devices: {
    audience: { buyers: number; appBuyers: number; webBuyers: number; iphoneBuyers: number };
    byChannel: { channel: string; buyers: number; orders: number }[];
    byServiceNetwork: {
      type: string;
      network: string;
      amountKobo: number;
      orders: number;
      appOrders: number;
      appBuyers: number;
      webOrders: number;
      webBuyers: number;
      otherOrders: number;
    }[];
  };
}

const SERVICE_TABS = [
  ["AIRTIME", "Airtime"],
  ["DATA", "Data"],
  ["CABLE", "Cable TV"],
  ["ELECTRICITY", "Electricity"],
] as const;

const CHANNEL_LABELS: Record<string, string> = {
  ANDROID_APP: "Android app",
  IOS_APP: "iPhone app",
  ANDROID_WEB: "Android web",
  IPHONE_WEB: "iPhone web",
  DESKTOP_WEB: "Desktop / laptop",
  API: "API (resellers)",
  OTHER: "Other browsers",
  UNKNOWN: "Unknown (before tracking)",
};

export function AnalyticsDashboard() {
  const [range, setRange] = useState<(typeof RANGES)[number][0]>("7d");
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [service, setService] = useState<(typeof SERVICE_TABS)[number][0]>("AIRTIME");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    (async () => {
      const r = await safeFetch(`/api/admin/analytics?range=${range}`);
      const body = await r.json().catch(() => ({}));
      if (!alive) return;
      if (!r.ok) {
        setData(null);
        setError(friendlyError(r.status, body, "Couldn't load analytics"));
      } else {
        setData(body as Analytics);
      }
    })()
      .catch(() => {
        if (alive) setError("Couldn't load analytics. Please try again.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [range, attempt]);

  const maxStatus = Math.max(1, ...(data?.transactionsByStatus.map((x) => x.count) ?? [1]));
  const maxType = Math.max(1, ...(data?.transactionsByType.map((x) => x.count) ?? [1]));
  const statusBar = (status: string) =>
    status === "SUCCESS" ? "bg-emerald" : status === "FAILED" || status === "CANCELLED" ? "bg-danger" : status === "REFUNDED" ? "bg-ink-faint" : "bg-warn";

  return (
    <div className="flex flex-col gap-6">
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
        {RANGES.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setRange(key)}
            aria-pressed={range === key}
            className={clsx(
              "tap-scale shrink-0 rounded-pill px-4 py-2 text-[13px] font-semibold transition-colors",
              range === key ? "bg-accent text-white shadow-card" : "bg-surface text-ink-muted"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-card bg-danger-soft p-5 text-danger">
          <p className="text-[14px] font-semibold">{error}</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="tap-scale rounded-pill bg-accent px-4 py-2 text-[13px] font-semibold text-white">
            Try again
          </button>
        </div>
      ) : loading || !data ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-card bg-surface/70" />
            ))}
          </div>
          <div className="h-40 animate-pulse rounded-card bg-surface/70" />
        </div>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-card bg-gradient-to-br from-[#123f78] to-[#16bac6] p-6 text-white shadow-float">
            <div aria-hidden="true" className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/15" />
            <div aria-hidden="true" className="absolute -bottom-16 right-10 h-40 w-40 rounded-full bg-white/10" />
            <p className="relative text-[13px] text-white/80">Revenue</p>
            <p className="font-display relative mt-1 text-[34px] font-bold tracking-tight">{formatNaira(data.revenueKobo)}</p>
            <div className="relative mt-4 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] text-white/70">Gross profit</p>
                <p className="font-display text-[16px] font-semibold">{formatNaira(data.grossProfitKobo)}</p>
              </div>
              <div>
                <p className="text-[11px] text-white/70">Provider cost</p>
                <p className="font-display text-[16px] font-semibold">{formatNaira(data.providerCostKobo)}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <StatTile label="Active users" value={String(data.activeUsers)} icon={Users} tone="blue" />
            <StatTile
              label="Wallet funding"
              value={formatNaira(data.walletFunding.totalKobo)}
              hint={`${data.walletFunding.count} top-ups`}
              icon={ArrowDownToLine}
              tone="mint"
            />
            <StatTile label="Refunds" value={formatNaira(data.refunds.totalKobo)} hint={`${data.refunds.count} processed`} icon={RotateCcw} tone="amber" />
            <StatTile
              label="Giveaways"
              value={String(data.giveaways.count)}
              hint={`${data.giveaways.recipients} recipients`}
              icon={Gift}
              tone="rose"
            />
            <StatTile label="API requests" value={String(data.apiRequests)} icon={Activity} tone="violet" />
            <StatTile
              label="Margin"
              value={data.revenueKobo > 0 ? `${((data.grossProfitKobo / data.revenueKobo) * 100).toFixed(1)}%` : "—"}
              hint="Profit ÷ revenue"
              icon={Percent}
              tone="sky"
            />
          </div>

          <section>
            <SectionTitle>Devices: app vs web</SectionTitle>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatTile label="Buyers" value={String(data.devices.audience.buyers)} hint="Distinct customers" icon={Users} tone="blue" />
              <StatTile label="On the apps" value={String(data.devices.audience.appBuyers)} hint="Android or iPhone app" icon={Smartphone} tone="mint" />
              <StatTile label="On the website" value={String(data.devices.audience.webBuyers)} hint="Any browser" icon={Globe} tone="sky" />
              <StatTile label="iPhone users" value={String(data.devices.audience.iphoneBuyers)} hint="iPhone app + web" icon={Apple} tone="violet" />
            </div>
            <GlassCard className="mt-3 flex flex-col gap-3.5">
              {data.devices.byChannel.length === 0 && <p className="text-[13px] text-ink-muted">No successful purchases in this period.</p>}
              {data.devices.byChannel.map((c) => {
                const maxOrders = Math.max(1, ...data.devices.byChannel.map((x) => x.orders));
                return (
                  <div key={c.channel}>
                    <div className="flex justify-between gap-3 text-[13px]">
                      <span className="font-medium">{CHANNEL_LABELS[c.channel] ?? c.channel}</span>
                      <span className="font-display font-semibold">
                        {c.buyers} buyers · {c.orders} orders
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-pill bg-surface-strong">
                      <div className="h-full rounded-pill bg-accent" style={{ width: `${(c.orders / maxOrders) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
              <p className="text-[12px] text-ink-faint">
                Device tracking started with this update, so older purchases show as unknown. App builds from before the platform header are recognised from their network signature, which is less exact.
              </p>
            </GlassCard>
          </section>

          <section>
            <SectionTitle>Service and network: app vs web</SectionTitle>
            <div className="no-scrollbar -mx-5 mb-3 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
              {SERVICE_TABS.map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setService(key)}
                  aria-pressed={service === key}
                  className={clsx(
                    "tap-scale shrink-0 rounded-pill px-4 py-2 text-[13px] font-semibold transition-colors",
                    service === key ? "bg-accent text-white shadow-card" : "bg-surface text-ink-muted"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <GlassCard className="overflow-x-auto p-0">
              <table className="w-full min-w-[520px] text-left text-[13px]">
                <thead className="text-[11px] uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Network</th>
                    <th className="px-4 py-3 text-right font-semibold">App</th>
                    <th className="px-4 py-3 text-right font-semibold">Web</th>
                    <th className="px-4 py-3 text-right font-semibold">Other</th>
                    <th className="px-4 py-3 text-right font-semibold">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.devices.byServiceNetwork
                    .filter((r) => r.type === service)
                    .map((r) => (
                      <tr key={r.network} className="border-t border-black/5">
                        <td className="px-4 py-3 font-medium">{r.network === "UNKNOWN" ? "Unknown" : r.network}</td>
                        <td className="px-4 py-3 text-right font-display">
                          {r.appBuyers} buyers · {r.appOrders} orders
                        </td>
                        <td className="px-4 py-3 text-right font-display">
                          {r.webBuyers} buyers · {r.webOrders} orders
                        </td>
                        <td className="px-4 py-3 text-right font-display">{r.otherOrders} orders</td>
                        <td className="px-4 py-3 text-right font-display">{formatNaira(r.amountKobo)}</td>
                      </tr>
                    ))}
                  {data.devices.byServiceNetwork.filter((r) => r.type === service).length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-ink-muted">
                        No successful purchases in this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </GlassCard>
          </section>

          <section>
            <SectionTitle>By status</SectionTitle>
            <GlassCard className="flex flex-col gap-3.5">
              {data.transactionsByStatus.length === 0 && <p className="text-[13px] text-ink-muted">No transactions in this period.</p>}
              {data.transactionsByStatus.map((s) => (
                <div key={s.status}>
                  <div className="flex justify-between text-[13px]">
                    <span className="font-medium">{s.status.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase())}</span>
                    <span className="font-display font-semibold">{s.count}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-pill bg-surface-strong">
                    <div className={clsx("h-full rounded-pill", statusBar(s.status))} style={{ width: `${(s.count / maxStatus) * 100}%` }} />
                  </div>
                </div>
              ))}
            </GlassCard>
          </section>

          <section>
            <SectionTitle>By type</SectionTitle>
            <GlassCard className="flex flex-col gap-3.5">
              {data.transactionsByType.length === 0 && <p className="text-[13px] text-ink-muted">No transactions in this period.</p>}
              {data.transactionsByType.map((t) => (
                <div key={t.type}>
                  <div className="flex justify-between gap-3 text-[13px]">
                    <span className="font-medium">{t.type.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase())}</span>
                    <span className="font-display font-semibold">
                      {t.count} · {formatNaira(t.amountKobo)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-pill bg-surface-strong">
                    <div className="h-full rounded-pill bg-accent" style={{ width: `${(t.count / maxType) * 100}%` }} />
                  </div>
                </div>
              ))}
            </GlassCard>
          </section>
        </>
      )}
    </div>
  );
}
