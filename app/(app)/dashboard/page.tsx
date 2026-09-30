import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { Wifi, Smartphone, Zap, Tv, Gift } from "lucide-react";
import { db } from "@/lib/db";
import { transactions, wallets, profiles } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { formatNaira } from "@/lib/wallet/money";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getUnavailableServices } from "@/lib/settings/service";

const QUICK_ACTIONS = [
  { href: "/data", label: "Data", icon: Wifi },
  { href: "/airtime", label: "Airtime", icon: Smartphone },
  { href: "/electricity", label: "Electricity", icon: Zap },
  { href: "/cable", label: "Cable", icon: Tv },
  { href: "/giveaway", label: "Giveaway", icon: Gift },
] as const;

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const session = await requirePageSession();

  const [unavailable, profile, wallet, recentTxns] = await Promise.all([
    getUnavailableServices(),
    db.query.profiles.findFirst({ where: eq(profiles.userId, session.user.id) }),
    db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, session.user.id)) }),
    db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, session.user.id))
      .orderBy(desc(transactions.createdAt))
      .limit(5),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <p className="font-body text-[15px] text-ink-muted">
        {greeting()}{profile?.firstName ? `, ${profile.firstName}` : ""}
      </p>

      {unavailable.length > 0 && (
        <GlassCard className="border-gold/40 py-3">
          <p className="text-[13px] text-gold">
            {unavailable.length === 5
              ? unavailable[0]?.message
              : `Temporarily unavailable: ${unavailable.map((u) => u.service.charAt(0) + u.service.slice(1).toLowerCase()).join(", ")}.`}
          </p>
        </GlassCard>
      )}

      <GlassCard className="relative overflow-hidden bg-gradient-to-br from-white/10 to-transparent">
        <p className="text-[13px] text-ink-muted">Wallet balance</p>
        <p className="font-display mt-1 text-[34px] font-semibold tracking-tight">
          {formatNaira(wallet?.balanceKobo ?? 0)}
        </p>
        {(wallet?.reservedKobo ?? 0) > 0 && (
          <p className="mt-1 text-[13px] text-ink-faint">
            {formatNaira(wallet?.reservedKobo ?? 0)} reserved for an active Giveaway
          </p>
        )}
        <Link href="/wallet/fund" className="tap-scale mt-4 inline-block rounded-pill bg-gold px-5 py-2.5 text-[14px] font-semibold text-bg">
          Fund wallet
        </Link>
      </GlassCard>

      <div className="grid grid-cols-5 gap-2">
        {QUICK_ACTIONS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="tap-scale flex flex-col items-center gap-2">
            <span className="glass-card flex h-14 w-14 items-center justify-center rounded-full">
              <Icon size={20} className="text-ink" />
            </span>
            <span className="text-[11px] text-ink-muted">{label}</span>
          </Link>
        ))}
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[17px] font-semibold">Recent activity</h2>
          <Link href="/activity" className="text-[13px] text-ink-muted">
            See all
          </Link>
        </div>

        {recentTxns.length === 0 ? (
          <GlassCard className="text-center text-[14px] text-ink-muted">
            Nothing here yet — your purchases will show up as soon as you make one.
          </GlassCard>
        ) : (
          <div className="flex flex-col gap-2">
            {recentTxns.map((txn) => (
              <Link
                key={txn.id}
                href={`/activity/${txn.id}`}
                className="tap-scale glass-card flex items-center justify-between px-4 py-3.5"
              >
                <div>
                  <p className="text-[14px] font-medium">{txn.service ?? txn.type}</p>
                  <p className="text-[12px] text-ink-faint">{new Date(txn.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p>
                </div>
                <div className="text-right">
                  <p className="text-[14px] font-medium">-{formatNaira(txn.amountKobo)}</p>
                  <StatusBadge status={txn.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
