import Link from "next/link";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { wallets, transactions } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { formatNaira } from "@/lib/wallet/money";
import { getSettings } from "@/lib/settings/service";
import { GlassCard } from "@/components/ui/GlassCard";
import { HideableBalance } from "@/components/ui/HideableBalance";
import { PageHeader } from "@/components/ui/PageHeader";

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

      <section className="relative overflow-hidden rounded-[24px] bg-[linear-gradient(150deg,#1d5ca3_0%,#123f78_60%,#16bac6_140%)] p-6 text-white shadow-[0_18px_40px_-16px_rgba(18,63,120,0.55)]">
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full border border-white/10" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-16 right-4 select-none font-display text-[240px] font-bold leading-none text-white/[0.08]">₦</span>
        <p className="text-[13px] text-white/75">Available balance</p>
        <div className="mt-1">
          <HideableBalance kobo={wallet?.balanceKobo ?? 0} className="font-display text-[34px] font-semibold tracking-tight" />
        </div>
        <div className="mt-5 flex gap-3">
          <Link
            href="/wallet/fund"
            className="tap-scale inline-flex flex-1 items-center justify-center rounded-pill bg-white px-5 py-3 text-[14px] font-semibold text-accent"
          >
            Fund wallet
          </Link>
          {settings.limits.withdrawalsEnabled && (
            <Link
              href="/wallet/withdraw"
              className="tap-scale inline-flex flex-1 items-center justify-center rounded-pill border border-white/30 px-5 py-3 text-[14px] font-semibold text-white"
            >
              Withdraw
            </Link>
          )}
        </div>
      </section>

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
