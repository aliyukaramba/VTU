import Link from "next/link";
import { clsx } from "clsx";
import { desc, eq } from "drizzle-orm";
import { ArrowDownToLine, Landmark } from "lucide-react";
import { db } from "@/lib/db";
import { users, walletWithdrawals } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { IconTile } from "@/components/ui/IconTile";
import { formatNaira } from "@/lib/wallet/money";
import { WithdrawalActions } from "@/components/admin/WithdrawalActions";
import { requirePagePermission } from "@/lib/auth/page-permission";
import { EmptyState, Pill, formatDateTime } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const VIEWS = [
  { key: "PENDING", label: "Pending" },
  { key: "SUCCESS", label: "Paid" },
  { key: "REJECTED", label: "Rejected" },
] as const;

export default async function AdminWithdrawalsPage(props: { searchParams: Promise<{ status?: string }> }) {
  await requirePagePermission("MANAGE_WITHDRAWALS");
  const searchParams = await props.searchParams;
  const view = VIEWS.find((v) => v.key === searchParams.status)?.key ?? "PENDING";

  const rows = await db
    .select({
      id: walletWithdrawals.id,
      amountKobo: walletWithdrawals.amountKobo,
      createdAt: walletWithdrawals.createdAt,
      bankCode: walletWithdrawals.destinationBankCode,
      accountNumber: walletWithdrawals.destinationAccountNumber,
      payoutReference: walletWithdrawals.payoutReference,
      rejectionReason: walletWithdrawals.rejectionReason,
      processedAt: walletWithdrawals.processedAt,
      processedByEmail: users.email,
    })
    .from(walletWithdrawals)
    .leftJoin(users, eq(users.id, walletWithdrawals.processedByUserId))
    .where(eq(walletWithdrawals.status, view))
    .orderBy(desc(view === "PENDING" ? walletWithdrawals.createdAt : walletWithdrawals.processedAt))
    .limit(100);

  const totalKobo = rows.reduce((sum, w) => sum + w.amountKobo, 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Withdrawals" backHref="/admin" />

      <nav aria-label="Filter withdrawals" className="flex gap-2">
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={v.key === "PENDING" ? "/admin/withdrawals" : `/admin/withdrawals?status=${v.key}`}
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

      {rows.length === 0 ? (
        <EmptyState
          icon={ArrowDownToLine}
          title={view === "PENDING" ? "No pending withdrawals" : view === "SUCCESS" ? "Nothing paid out yet" : "Nothing rejected"}
          hint={view === "PENDING" ? "Payout requests waiting for you will show here." : "Withdrawals you process will be listed here."}
        />
      ) : (
        <>
          <div className="rounded-card bg-gradient-to-br from-[#123f78] to-[#16bac6] p-5 text-white shadow-float">
            <p className="text-[13px] text-white/80">{view === "PENDING" ? "Awaiting payout" : view === "SUCCESS" ? "Paid out (latest 100)" : "Rejected and refunded (latest 100)"}</p>
            <p className="font-display mt-1 text-[30px] font-bold tracking-tight">{formatNaira(totalKobo)}</p>
            <p className="mt-0.5 text-[13px] text-white/75">
              {rows.length} request{rows.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {rows.map((w) => (
              <GlassCard key={w.id}>
                <div className="flex items-center gap-3">
                  <IconTile icon={Landmark} tone={view === "REJECTED" ? "rose" : "mint"} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[18px] font-bold tracking-tight">{formatNaira(w.amountKobo)}</p>
                    <p className="text-[12px] text-ink-faint">Requested {formatDateTime(w.createdAt)}</p>
                  </div>
                  {view !== "PENDING" && <Pill tone={view === "SUCCESS" ? "ok" : "danger"}>{view === "SUCCESS" ? "Paid" : "Rejected"}</Pill>}
                </div>
                <div className="mt-3 rounded-tile bg-surface-strong/70 px-3.5 py-2.5 text-[13px]">
                  <span className="text-ink-muted">Bank code </span>
                  <span className="font-medium">{w.bankCode ?? "—"}</span>
                  <span className="mx-2 text-ink-faint">·</span>
                  <span className="text-ink-muted">Account </span>
                  <span className="font-medium">{w.accountNumber ?? "—"}</span>
                </div>

                {view === "PENDING" ? (
                  <WithdrawalActions withdrawalId={w.id} />
                ) : (
                  <div className="mt-3 text-[13px]">
                    {view === "SUCCESS" ? (
                      <p>
                        <span className="text-ink-muted">Transfer reference </span>
                        <span className="break-all font-medium">{w.payoutReference ?? "—"}</span>
                      </p>
                    ) : (
                      <p>
                        <span className="text-ink-muted">Reason </span>
                        <span className="font-medium">{w.rejectionReason ?? "—"}</span>
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-ink-faint">
                      {w.processedByEmail ?? "An admin"}
                      {w.processedAt ? ` · ${formatDateTime(w.processedAt)}` : ""}
                    </p>
                  </div>
                )}
              </GlassCard>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
