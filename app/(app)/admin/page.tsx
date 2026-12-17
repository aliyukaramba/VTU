import Link from "next/link";
import { describeService } from "@/lib/transactions/describe";
import { and, desc, eq, gte, inArray, isNull, ne, sql } from "drizzle-orm";
import {
  ArrowDownToLine,
  CheckCircle2,
  ChevronRight,
  Clock,
  LifeBuoy,
  ReceiptText,
  ShieldAlert,
  Users,
  Wallet,
} from "lucide-react";
import { db } from "@/lib/db";
import {
  providerHealthLogs,
  riskEvents,
  supportTickets,
  transactions,
  users,
  walletWithdrawals,
  wallets,
} from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { getPlatformPermissionKeys } from "@/lib/auth/rbac";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { IconTile } from "@/components/ui/IconTile";
import { SectionTitle, StatTile as Stat } from "@/components/admin/ui";
import { formatNaira } from "@/lib/wallet/money";

export const dynamic = "force-dynamic";

// Nigeria is UTC+1 with no DST, so "today" starts at 00:00 Lagos time.
function startOfTodayLagos(): Date {
  const HOUR = 60 * 60_000;
  const DAY = 24 * HOUR;
  return new Date(Math.floor((Date.now() + HOUR) / DAY) * DAY - HOUR);
}

const num = (v: unknown) => Number(v ?? 0);

function AttentionRow({
  href,
  label,
  detail,
  count,
  tone,
  icon,
}: {
  href: string;
  label: string;
  detail?: string;
  count: number;
  tone: "danger" | "warn";
  icon: typeof Users;
}) {
  return (
    <Link href={href} className="tap-scale glass-card flex items-center gap-3 px-4 py-3">
      <IconTile icon={icon} tone={tone === "danger" ? "rose" : "amber"} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold">{label}</p>
        {detail && <p className="truncate text-[12px] text-ink-faint">{detail}</p>}
      </div>
      <span
        className={`rounded-pill px-2.5 py-1 text-[12px] font-bold ${
          tone === "danger" ? "bg-danger-soft text-danger" : "bg-warn-soft text-warn"
        }`}
      >
        {count}
      </span>
      <ChevronRight size={16} className="text-ink-faint" />
    </Link>
  );
}

export default async function AdminOverviewPage() {
  const session = await requirePageSession("/admin-login");
  const perms = new Set(await getPlatformPermissionKeys(session.user.id));
  const has = (k: string) => perms.has(k);

  const canTxns = has("VIEW_ALL_TRANSACTIONS");
  const canWithdrawals = has("MANAGE_WITHDRAWALS");
  const canRisk = has("MANAGE_RISK");
  const canProviders = canTxns || has("MANAGE_PROVIDERS");
  const canUsers = has("MANAGE_USERS");

  const since = startOfTodayLagos();

  const [
    todayRow,
    fundingRow,
    attentionTxnRow,
    newUsersRow,
    liabilityRow,
    pendingWithdrawalRow,
    ticketRow,
    riskRows,
    recentTxns,
    allProviders,
  ] = await Promise.all([
    canTxns
      ? db
          .select({
            salesKobo: sql<number>`coalesce(sum(${transactions.amountKobo}) filter (where ${transactions.status} = 'SUCCESS'), 0)::float8`,
            profitKobo: sql<number>`coalesce(sum(${transactions.profitKobo}) filter (where ${transactions.status} = 'SUCCESS'), 0)::float8`,
            total: sql<number>`count(*)::int`,
            success: sql<number>`count(*) filter (where ${transactions.status} = 'SUCCESS')::int`,
            failed: sql<number>`count(*) filter (where ${transactions.status} = 'FAILED')::int`,
          })
          .from(transactions)
          .where(and(gte(transactions.createdAt, since), ne(transactions.type, "WALLET_FUNDING")))
      : Promise.resolve([]),
    canTxns
      ? db
          .select({ totalKobo: sql<number>`coalesce(sum(${transactions.amountKobo}), 0)::float8` })
          .from(transactions)
          .where(
            and(gte(transactions.createdAt, since), eq(transactions.type, "WALLET_FUNDING"), eq(transactions.status, "SUCCESS"))
          )
      : Promise.resolve([]),
    canTxns
      ? db
          .select({ count: sql<number>`count(*)::int` })
          .from(transactions)
          .where(eq(transactions.status, "PENDING_RECONCILIATION"))
      : Promise.resolve([]),
    canUsers
      ? db.select({ count: sql<number>`count(*)::int` }).from(users).where(gte(users.createdAt, since))
      : Promise.resolve([]),
    canTxns
      ? db.select({ totalKobo: sql<number>`coalesce(sum(${wallets.balanceKobo}), 0)::float8` }).from(wallets)
      : Promise.resolve([]),
    canWithdrawals
      ? db
          .select({
            count: sql<number>`count(*)::int`,
            totalKobo: sql<number>`coalesce(sum(${walletWithdrawals.amountKobo}), 0)::float8`,
          })
          .from(walletWithdrawals)
          .where(eq(walletWithdrawals.status, "PENDING"))
      : Promise.resolve([]),
    canTxns
      ? db
          .select({ count: sql<number>`count(*)::int` })
          .from(supportTickets)
          .where(inArray(supportTickets.status, ["OPEN", "IN_PROGRESS"]))
      : Promise.resolve([]),
    canRisk
      ? db
          .select()
          .from(riskEvents)
          .where(isNull(riskEvents.resolvedAt))
          .orderBy(desc(riskEvents.createdAt))
          .limit(50)
      : Promise.resolve([]),
    canTxns ? db.select().from(transactions).orderBy(desc(transactions.createdAt)).limit(8) : Promise.resolve([]),
    canProviders ? db.query.providers.findMany() : Promise.resolve([]),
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

  const t = todayRow[0];
  const decided = num(t?.success) + num(t?.failed);
  const successRate = decided > 0 ? `${Math.round((num(t?.success) / decided) * 100)}%` : "—";

  const pendingRecon = num(attentionTxnRow[0]?.count);
  const failedToday = num(t?.failed);
  const pendingW = pendingWithdrawalRow[0];
  const openTickets = num(ticketRow[0]?.count);
  const highRisk = riskRows.filter((e) => e.severity === "HIGH" || e.severity === "CRITICAL").length;

  const attention = [
    canWithdrawals && num(pendingW?.count) > 0 && (
      <AttentionRow
        key="w"
        href="/admin/withdrawals"
        label="Pending withdrawals"
        detail={`${formatNaira(num(pendingW?.totalKobo))} awaiting payout`}
        count={num(pendingW?.count)}
        tone="warn"
        icon={ArrowDownToLine}
      />
    ),
    canTxns && pendingRecon > 0 && (
      <AttentionRow
        key="r"
        href="/admin/transactions?status=PENDING_RECONCILIATION"
        label="Transactions to reconcile"
        detail="Provider outcome not confirmed yet"
        count={pendingRecon}
        tone="danger"
        icon={Clock}
      />
    ),
    canRisk && riskRows.length > 0 && (
      <AttentionRow
        key="k"
        href="/admin/risk"
        label="Unresolved risk events"
        detail={highRisk > 0 ? `${highRisk} high or critical` : undefined}
        count={riskRows.length}
        tone={highRisk > 0 ? "danger" : "warn"}
        icon={ShieldAlert}
      />
    ),
    canTxns && openTickets > 0 && (
      <AttentionRow key="s" href="/admin/support" label="Open support tickets" count={openTickets} tone="warn" icon={LifeBuoy} />
    ),
    canTxns && failedToday > 0 && (
      <AttentionRow key="f" href="/admin/transactions" label="Failed transactions today" count={failedToday} tone="warn" icon={ReceiptText} />
    ),
  ].filter(Boolean);

  const rateNum = decided > 0 ? Math.round((num(t?.success) / decided) * 100) : 0;
  const todayLabel = new Date().toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Lagos",
  });

  return (
    <div className="flex flex-col gap-7">
      <PageHeader title="Admin" backHref="/more" />

      {canTxns && (
        <section className="relative overflow-hidden rounded-card bg-gradient-to-br from-[#123f78] to-[#16bac6] p-6 text-white shadow-float">
          <div aria-hidden="true" className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/15" />
          <div aria-hidden="true" className="absolute -bottom-16 right-10 h-40 w-40 rounded-full bg-white/10" />
          <p className="relative text-[13px] text-white/80">Sales today · {todayLabel}</p>
          <p className="font-display relative mt-1 text-[36px] font-bold tracking-tight">{formatNaira(num(t?.salesKobo))}</p>
          <div className="relative mt-4 grid grid-cols-3 gap-3">
            <div>
              <p className="text-[11px] text-white/70">Profit</p>
              <p className="font-display text-[16px] font-semibold">{formatNaira(num(t?.profitKobo))}</p>
            </div>
            <div>
              <p className="text-[11px] text-white/70">Orders</p>
              <p className="font-display text-[16px] font-semibold">{num(t?.total)}</p>
            </div>
            <div>
              <p className="text-[11px] text-white/70">Success rate</p>
              <p className="font-display text-[16px] font-semibold">{successRate}</p>
            </div>
          </div>
          <div className="relative mt-4 h-1.5 overflow-hidden rounded-pill bg-white/25" aria-hidden="true">
            <div className="h-full rounded-pill bg-white" style={{ width: `${rateNum}%` }} />
          </div>
        </section>
      )}

      {canTxns && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Stat label="Wallet funding today" value={formatNaira(num(fundingRow[0]?.totalKobo))} icon={ArrowDownToLine} tone="mint" />
<Link href="/admin/wallets" className="tap-scale block">
            <Stat
            label="Customer balances"
            value={formatNaira(num(liabilityRow[0]?.totalKobo))}
            hint="Total owed to users"
            icon={Wallet}
            tone="violet"
          />
          </Link>
          {canUsers && <Stat label="New users today" value={String(num(newUsersRow[0]?.count))} icon={Users} tone="blue" />}
        </div>
      )}

      <section>
        <SectionTitle>Needs attention</SectionTitle>
        {attention.length > 0 ? (
          <div className="flex flex-col gap-2">{attention}</div>
        ) : (
          <GlassCard className="flex items-center gap-3 !p-4">
            <IconTile icon={CheckCircle2} tone="mint" size="sm" />
            <p className="text-[13px] text-ink-muted">All clear. Nothing is waiting on you.</p>
          </GlassCard>
        )}
      </section>

      {canProviders && providerHealth.length > 0 && (
        <section>
          <SectionTitle
            action={
              <Link href="/admin/providers" className="text-[13px] font-medium text-accent">
                Manage
              </Link>
            }
          >
            Providers
          </SectionTitle>
          <GlassCard className="divide-y divide-border !p-0">
            {providerHealth.map((p) => {
              const status = p.latestHealth?.status;
              const ok = status === "HEALTHY";
              const dot = ok ? "bg-emerald" : status === "DEGRADED" ? "bg-warn" : status ? "bg-danger" : "bg-ink-faint";
              const pill = ok
                ? "bg-emerald-soft text-emerald"
                : status === "DEGRADED"
                  ? "bg-warn-soft text-warn"
                  : status
                    ? "bg-danger-soft text-danger"
                    : "bg-surface-strong text-ink-muted";
              const text = ok ? "Healthy" : status === "DEGRADED" ? "Degraded" : status ? "Down" : "No data";
              return (
                <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">{p.name}</p>
                    <p className="text-[12px] text-ink-faint">
                      {p.latestHealth?.avgResponseMs != null ? `${p.latestHealth.avgResponseMs}ms avg response` : "No health checks yet"}
                    </p>
                  </div>
                  <span className={`rounded-pill px-2.5 py-1 text-[11px] font-semibold ${pill}`}>{text}</span>
                </div>
              );
            })}
          </GlassCard>
        </section>
      )}

      {canTxns && (
        <section>
          <SectionTitle
            action={
              <Link href="/admin/transactions" className="text-[13px] font-medium text-accent">
                See all
              </Link>
            }
          >
            Recent transactions
          </SectionTitle>
          <GlassCard className="divide-y divide-border !p-0">
            {recentTxns.length === 0 && <p className="px-4 py-5 text-[13px] text-ink-muted">No transactions yet.</p>}
            {recentTxns.map((tx) => (
              <Link
                key={tx.id}
                href={`/admin/transactions/${tx.id}`}
                className="tap-scale flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-medium">{describeService(tx.type, tx.service)}</p>
                  <p className="truncate text-[11px] text-ink-faint">
                    {new Date(tx.createdAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <p className="font-display text-[14px] font-semibold">{formatNaira(tx.amountKobo)}</p>
                  <StatusBadge status={tx.status} />
                </div>
              </Link>
            ))}
          </GlassCard>
        </section>
      )}
    </div>
  );
}
