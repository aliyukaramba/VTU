import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { walletWithdrawals } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { formatNaira } from "@/lib/wallet/money";
import { WithdrawalActions } from "@/components/admin/WithdrawalActions";

export default async function AdminWithdrawalsPage() {
  const rows = await db
    .select()
    .from(walletWithdrawals)
    .where(eq(walletWithdrawals.status, "PENDING"))
    .orderBy(desc(walletWithdrawals.createdAt))
    .limit(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Withdrawals" backHref="/admin" />

      {rows.length === 0 ? (
        <GlassCard className="text-center text-[14px] text-ink-muted">No pending withdrawals.</GlassCard>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((w) => (
            <GlassCard key={w.id}>
              <div className="flex items-center justify-between">
                <p className="font-display text-[18px] font-semibold">{formatNaira(w.amountKobo)}</p>
                <p className="text-[11px] text-ink-faint">{new Date(w.createdAt).toLocaleString("en-NG")}</p>
              </div>
              <p className="mt-1 text-[13px] text-ink-muted">
                {w.destinationBankCode} · {w.destinationAccountNumber}
              </p>
              <WithdrawalActions withdrawalId={w.id} />
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
