import Link from "next/link";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { wallets, transactions } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { formatNaira } from "@/lib/wallet/money";
import { getSettings } from "@/lib/settings/service";
import { GlassCard } from "@/components/ui/GlassCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";

export default async function WalletPage() {
  const session = await requirePageSession();

  const [settings, wallet, spentRow] = await Promise.all([
    getSettings(),
    db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, session.user.id)) }),
    db
      .select({ total: sql<number>`coalesce(sum(${transactions.amountKobo}), 0)::int` })
      .from(transactions)
      .where(and(eq(transactions.userId, session.user.id), eq(transactions.status, "SUCCESS"))),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Wallet" />

      <GlassCard className="bg-gradient-to-br from-white/10 to-transparent">
        <p className="text-[13px] text-ink-muted">Available balance</p>
        <p className="font-display mt-1 text-[32px] font-semibold tracking-tight">{formatNaira(wallet?.balanceKobo ?? 0)}</p>
        <div className="mt-4 flex gap-3">
          <Link href="/wallet/fund" className="flex-1">
            <Button fullWidth>Fund wallet</Button>
          </Link>
          {settings.limits.withdrawalsEnabled && (
            <Link href="/wallet/withdraw" className="flex-1">
              <Button variant="secondary" fullWidth>Withdraw</Button>
            </Link>
          )}
        </div>
      </GlassCard>

      <div className="grid grid-cols-2 gap-3">
        <GlassCard>
          <p className="text-[12px] text-ink-muted">Pending / reserved</p>
          <p className="font-display mt-1 text-[20px] font-semibold">{formatNaira(wallet?.reservedKobo ?? 0)}</p>
        </GlassCard>
        <GlassCard>
          <p className="text-[12px] text-ink-muted">Total spent</p>
          <p className="font-display mt-1 text-[20px] font-semibold">{formatNaira(spentRow[0]?.total ?? 0)}</p>
        </GlassCard>
      </div>

      <Link href="/activity" className="tap-scale glass-card flex items-center justify-between px-4 py-3.5 text-[14px]">
        Transaction history
        <span className="text-ink-faint">→</span>
      </Link>
    </div>
  );
}
