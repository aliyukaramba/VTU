import { notFound } from "next/navigation";
import { AlertTriangle, Plug } from "lucide-react";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";
import { getProviderOverview } from "@/lib/admin/providers";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { formatNaira } from "@/lib/wallet/money";
import { RunHealthCheckButton } from "@/components/admin/RunHealthCheckButton";
import { ProviderToggle } from "@/components/admin/ProviderToggle";
import { EmptyState, Pill, formatDateTime } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const STATUS = {
  HEALTHY: { label: "Healthy", tone: "ok" as const, dot: "bg-emerald" },
  DEGRADED: { label: "Degraded", tone: "warn" as const, dot: "bg-warn" },
  DOWN: { label: "Down", tone: "danger" as const, dot: "bg-danger" },
};

export default async function AdminProvidersPage() {
  const session = await requirePageSession("/admin-login");
  if (!(await userHasPlatformPermission(session.user.id, "MANAGE_PROVIDERS"))) notFound();

  const providers = await getProviderOverview();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Providers" backHref="/admin" action={<RunHealthCheckButton />} />

      {providers.length === 0 ? (
        <EmptyState icon={Plug} title="No providers registered" hint="Run the database seed to register your provider." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {providers.map((p) => {
            const st = p.health ? STATUS[p.health.status] : null;
            const a = p.attempts24h;
            const rate = a.total > 0 ? `${Math.round((a.succeeded / a.total) * 100)}%` : "—";
            return (
              <GlassCard key={p.id} className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-[18px] font-bold tracking-tight">{p.name}</p>
                    <p className="text-[12px] text-ink-faint">{p.supportedServices.length ? p.supportedServices.join(", ") : "No services listed"}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <Pill tone={p.isEnabled ? "ok" : "danger"}>{p.isEnabled ? "Enabled" : "Disabled"}</Pill>
                    {st ? (
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-muted">
                        <span className={`h-2 w-2 rounded-full ${st.dot}`} />
                        {st.label}
                      </span>
                    ) : (
                      <span className="text-[12px] text-ink-faint">No health data</span>
                    )}
                  </div>
                </div>

                {!p.isEnabled && (
                  <p className="rounded-tile bg-danger-soft px-3 py-2 text-[13px] text-danger">
                    New purchases through this provider are being refused.
                  </p>
                )}

                <div className="rounded-tile bg-surface-strong/70 px-4 py-3">
                  <p className="text-[12px] text-ink-faint">Provider wallet balance</p>
                  <p className="font-display text-[24px] font-bold tracking-tight">
                    {p.health?.walletBalanceKobo != null ? formatNaira(p.health.walletBalanceKobo) : "Unknown"}
                  </p>
                  {p.lowBalance && (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] font-medium text-warn">
                      <AlertTriangle size={13} />
                      Below your {formatNaira(p.lowBalanceThresholdKobo)} alert level. Top up before sales fail.
                    </p>
                  )}
                  {p.health?.walletBalanceKobo == null && p.health && (
                    <p className="mt-1 text-[12px] text-ink-faint">The provider didn&apos;t report a balance on the last check.</p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3 text-[12px]">
                  <div>
                    <p className="text-ink-faint">Last 24h</p>
                    <p className="font-display text-[16px] font-semibold">{a.total}</p>
                    <p className="text-ink-faint">attempts</p>
                  </div>
                  <div>
                    <p className="text-ink-faint">Success</p>
                    <p className="font-display text-[16px] font-semibold">{rate}</p>
                    <p className="text-ink-faint">
                      {a.failed} failed{a.unresolved > 0 ? `, ${a.unresolved} unresolved` : ""}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-faint">Response</p>
                    <p className="font-display text-[16px] font-semibold">{p.health?.avgResponseMs != null ? `${p.health.avgResponseMs}ms` : "—"}</p>
                    <p className="text-ink-faint">last probe</p>
                  </div>
                </div>

                {p.health && <p className="text-[11px] text-ink-faint">Last checked {formatDateTime(p.health.checkedAt)}</p>}

                <div className="border-t border-border pt-4">
                  <ProviderToggle providerId={p.id} name={p.name} isEnabled={p.isEnabled} />
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
