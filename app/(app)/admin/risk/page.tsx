import Link from "next/link";
import { clsx } from "clsx";
import { desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { riskEvents, users } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ResolveRiskEventButton } from "@/components/admin/ResolveRiskEventButton";
import { EmptyState, formatDateTime } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth/page-permission";

export const dynamic = "force-dynamic";

const VIEWS = [
  { key: "open", label: "Unresolved" },
  { key: "resolved", label: "Resolved" },
] as const;

const label = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

const VERDICT_LABEL: Record<string, string> = { REAL_CASE: "Real case", FALSE_ALARM: "False alarm" };

/** A plain sentence saying why an event fired, for the event types that record enough detail. */
function describeReason(eventType: string, details: Record<string, unknown> | null): string | null {
  if (!details) return null;
  if (eventType === "WELCOME_BONUS_IP_CLUSTER") {
    const n = Number(details.otherAccountsClaimedFromIp ?? 0);
    const ip = typeof details.ipAddress === "string" ? details.ipAddress : "this IP";
    return `${n} other account${n === 1 ? "" : "s"} claimed the welcome bonus from ${ip} in the last ${details.windowDays ?? 7} days. Carriers share IPs, so check before acting.`;
  }
  if (eventType === "WELCOME_BONUS_DEVICE_CLUSTER") {
    const n = Number(details.otherAccountsClaimedFromDevice ?? 0);
    return `${n} other account${n === 1 ? "" : "s"} claimed the welcome bonus from this same device in the last ${details.windowDays ?? 30} days.`;
  }
  if (eventType === "SPEND_OUTLIER" && typeof details.amountKobo === "number") {
    const typical = typeof details.typicalKobo === "number" ? details.typicalKobo : 0;
    return `Purchase of ₦${(details.amountKobo / 100).toLocaleString("en-NG")}, against a usual ₦${(typical / 100).toLocaleString("en-NG")} over ${details.historyCount ?? "?"} earlier purchases.`;
  }
  if (eventType === "NEW_ACCOUNT_LARGE_SPEND" && typeof details.amountKobo === "number") {
    return `Purchase of ₦${(details.amountKobo / 100).toLocaleString("en-NG")} on an account about ${details.accountAgeDays ?? "?"} day(s) old.`;
  }
  if (eventType === "VELOCITY_LIMIT_EXCEEDED" && typeof details.hourlyCount === "number") {
    return `${details.hourlyCount} transactions in the last hour (limit ${details.limit ?? "?"}).`;
  }
  return null;
}

export default async function AdminRiskPage(props: { searchParams: Promise<{ view?: string }> }) {
  await requirePagePermission("MANAGE_RISK");
  const searchParams = await props.searchParams;
  const view = searchParams.view === "resolved" ? "resolved" : "open";

  const events = await db
    .select({
      id: riskEvents.id,
      eventType: riskEvents.eventType,
      severity: riskEvents.severity,
      userId: riskEvents.userId,
      apiClientId: riskEvents.apiClientId,
      details: riskEvents.details,
      createdAt: riskEvents.createdAt,
      resolvedAt: riskEvents.resolvedAt,
      resolverEmail: users.email,
    })
    .from(riskEvents)
    .leftJoin(users, eq(users.id, riskEvents.resolvedByUserId))
    .where(view === "open" ? isNull(riskEvents.resolvedAt) : isNotNull(riskEvents.resolvedAt))
    .orderBy(desc(riskEvents.createdAt))
    .limit(100);

  // Verdict counts per rule, so you can see which checks create real cases and which mostly raise false alarms.
  const verdictExpr = sql<string | null>`${riskEvents.details}->>'verdict'`;
  const tallyRows =
    view === "resolved"
      ? await db
          .select({
            eventType: riskEvents.eventType,
            verdict: verdictExpr,
            count: sql<number>`count(*)::int`,
          })
          .from(riskEvents)
          .where(isNotNull(riskEvents.resolvedAt))
          .groupBy(riskEvents.eventType, verdictExpr)
      : [];
  const tally = new Map<string, { real: number; falseAlarm: number; unlabelled: number }>();
  for (const row of tallyRows) {
    const t = tally.get(row.eventType) ?? { real: 0, falseAlarm: 0, unlabelled: 0 };
    if (row.verdict === "REAL_CASE") t.real += row.count;
    else if (row.verdict === "FALSE_ALARM") t.falseAlarm += row.count;
    else t.unlabelled += row.count;
    tally.set(row.eventType, t);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Risk events" backHref="/admin" />

      <nav aria-label="Filter risk events" className="flex gap-2">
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={v.key === "open" ? "/admin/risk" : "/admin/risk?view=resolved"}
            aria-current={view === v.key ? "page" : undefined}
            className={clsx(
              "tap-scale rounded-pill px-3.5 py-2 text-[13px] font-semibold transition-colors",
              view === v.key ? "bg-accent text-white shadow-card" : "bg-surface text-ink-muted"
            )}
          >
            {v.label}
          </Link>
        ))}
      </nav>

      {view === "resolved" && tally.size > 0 && (
        <GlassCard className="flex flex-col gap-3">
          <p className="text-[14px] font-semibold">How the checks are doing</p>
          {[...tally.entries()].map(([type, t]) => {
            const labelled = t.real + t.falseAlarm;
            const falsePct = labelled > 0 ? Math.round((t.falseAlarm / labelled) * 100) : null;
            return (
              <div key={type} className="flex items-center justify-between gap-3 border-t border-border pt-3 first:border-t-0 first:pt-0">
                <p className="min-w-0 truncate text-[13px] font-medium">{label(type)}</p>
                <p className="shrink-0 text-right text-[12px] text-ink-muted">
                  {t.real} real · {t.falseAlarm} false alarm{t.falseAlarm === 1 ? "" : "s"}
                  {falsePct !== null ? ` (${falsePct}% false)` : ""}
                  {t.unlabelled > 0 ? ` · ${t.unlabelled} unlabelled` : ""}
                </p>
              </div>
            );
          })}
        </GlassCard>
      )}

      {events.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title={view === "open" ? "All clear" : "Nothing resolved yet"}
          hint={view === "open" ? "There are no unresolved risk events." : "Events you resolve will be listed here with your notes."}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="-mt-3 text-[13px] text-ink-muted">{events.length} {view === "open" ? "unresolved" : "resolved"}</p>
          {events.map((e) => {
            const hot = view === "open" && (e.severity === "HIGH" || e.severity === "CRITICAL");
            const txId = typeof e.details?.transactionId === "string" ? e.details.transactionId : null;
            const note = typeof e.details?.resolutionNote === "string" ? e.details.resolutionNote : null;
            const reason = describeReason(e.eventType, e.details);
            const verdict = typeof e.details?.verdict === "string" ? VERDICT_LABEL[e.details.verdict] : null;
            return (
              <GlassCard key={e.id} className={hot ? "border-danger/30" : ""}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold">{label(e.eventType)}</p>
                    <p className="mt-0.5 truncate text-[12px] text-ink-faint">
                      {e.userId ?? e.apiClientId ?? "System"} · {formatDateTime(e.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={e.severity} />
                </div>
                {reason && <p className="mt-2 text-[13px] text-ink-muted">{reason}</p>}
                {txId && (
                  <Link href={`/admin/transactions/${txId}`} className="mt-2 inline-block text-[13px] font-medium text-accent">
                    View the transaction
                  </Link>
                )}
                {view === "open" ? (
                  <div className="mt-3 border-t border-border pt-3">
                    <ResolveRiskEventButton riskEventId={e.id} />
                  </div>
                ) : (
                  <div className="mt-3 border-t border-border pt-3 text-[13px]">
                    {verdict && <p className="font-semibold text-ink">{verdict}</p>}
                    <p className="text-ink-muted">{note ?? "Resolved without a note."}</p>
                    <p className="mt-1 text-[11px] text-ink-faint">
                      {e.resolverEmail ?? "An admin"}
                      {e.resolvedAt ? ` · ${formatDateTime(e.resolvedAt)}` : ""}
                    </p>
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
