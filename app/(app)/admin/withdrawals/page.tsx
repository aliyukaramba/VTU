import { desc, eq } from "drizzle-orm";
import { ArrowDownToLine, Landmark } from "lucide-react";
import { db } from "@/lib/db";
import { walletWithdrawals } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { IconTile } from "@/components/ui/IconTile";
import { formatNaira } from "@/lib/wallet/money";
import { WithdrawalActions } from "@/components/admin/WithdrawalActions";
import { EmptyState, formatDateTime } from "@/components/admin/ui";

export default async function AdminWithdrawalsPage() {
  const rows = await db
    .select()
    .from(walletWithdrawals)
    .where(eq(walletWithdrawals.status, "PENDING"))
    .orderBy(desc(walletWithdrawals.createdAt))
    .limit(100);

  const totalKobo = rows.reduce((sum, w) => sum + w.amountKobo, 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Withdrawals" backHref="/admin" />

      {rows.length === 0 ? (
        <EmptyState icon={ArrowDownToLine} title="No pending withdrawals" hint="Payout requests waiting for you will show here." />
      ) : (
        <>
          <div className="rounded-card bg-gradient-to-br from-[#123f78] to-[#16bac6] p-5 text-white shadow-float">
            <p className="text-[13px] text-white/80">Awaiting payout</p>
            <p className="font-display mt-1 text-[30px] font-bold tracking-tight">{formatNaira(totalKobo)}</p>
            <p className="mt-0.5 text-[13px] text-white/75">
              {rows.length} request{rows.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {rows.map((w) => (
              <GlassCard key={w.id}>
                <div className="flex items-center gap-3">
                  <IconTile icon={Landmark} tone="mint" size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[18px] font-bold tracking-tight">{formatNaira(w.amountKobo)}</p>
                    <p className="text-[12px] text-ink-faint">{formatDateTime(w.createdAt)}</p>
                  </div>
                </div>
                <div className="mt-3 rounded-tile bg-surface-strong/70 px-3.5 py-2.5 text-[13px]">
                  <span className="text-ink-muted">Bank code </span>
                  <span className="font-medium">{w.destinationBankCode ?? "—"}</span>
                  <span className="mx-2 text-ink-faint">·</span>
                  <span className="text-ink-muted">Account </span>
                  <span className="font-medium">{w.destinationAccountNumber ?? "—"}</span>
                </div>
                <WithdrawalActions withdrawalId={w.id} />
              </GlassCard>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
