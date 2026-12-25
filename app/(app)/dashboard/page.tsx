import Link from "next/link";
import { SocialBanner } from "@/components/ui/SocialBanner";
import { PromoSlider } from "@/components/ui/PromoSlider";
import { describeService } from "@/lib/transactions/describe";
import { and, desc, eq } from "drizzle-orm";
import { Wifi, Gift, Users, Star, Plus, Phone, Zap, Tv, ArrowDownLeft, Undo2, ArrowUpRight, ShieldCheck, ChevronRight, UserPlus, type LucideIcon } from "lucide-react";
import { db } from "@/lib/db";
import { transactions, wallets, profiles, users } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { formatNaira } from "@/lib/wallet/money";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { IconTile, type TileTone } from "@/components/ui/IconTile";
import { getUnavailableServices } from "@/lib/settings/service";
import { Avatar } from "@/components/ui/Avatar";

const QUICK_ACTIONS: { href: string; label: string; icon: typeof Wifi; tone: TileTone }[] = [
  { href: "/data", label: "Data", icon: Wifi, tone: "blue" },
  { href: "/airtime", label: "Airtime", icon: Phone, tone: "sky" },
  { href: "/electricity", label: "Electricity", icon: Zap, tone: "amber" },
  { href: "/cable", label: "Cable TV", icon: Tv, tone: "violet" },
  { href: "/giveaway", label: "Send to many", icon: Gift, tone: "rose" },
  { href: "/groups", label: "Groups", icon: Users, tone: "violet" },
  { href: "/favorites", label: "Favorites", icon: Star, tone: "amber" },
  { href: "/referrals", label: "Refer & earn", icon: UserPlus, tone: "mint" },
];

// Icon + tint per transaction type, so the activity list is scannable at a glance.
type TxnStyle = { icon: LucideIcon; tone: TileTone; credit?: boolean };
const TXN_STYLE: Record<string, TxnStyle> = {
  DATA: { icon: Wifi, tone: "blue" },
  AIRTIME: { icon: Phone, tone: "sky" },
  ELECTRICITY: { icon: Zap, tone: "amber" },
  CABLE: { icon: Tv, tone: "violet" },
  GIVEAWAY: { icon: Gift, tone: "rose" },
  WALLET_FUNDING: { icon: ArrowDownLeft, tone: "mint", credit: true },
  REFUND: { icon: Undo2, tone: "mint", credit: true },
};

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const session = await requirePageSession();

  const [unavailable, profile, wallet, recentTxns, account] = await Promise.all([
    getUnavailableServices(),
    db.query.profiles.findFirst({ where: eq(profiles.userId, session.user.id) }),
    db.query.wallets.findFirst({ where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, session.user.id)) }),
    db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, session.user.id))
      .orderBy(desc(transactions.createdAt))
      .limit(5),
    db.query.users.findFirst({ where: eq(users.id, session.user.id) }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <p className="font-body text-[15px] text-ink-muted">
          {greeting()}{profile?.firstName ? `, ${profile.firstName}` : ""}
        </p>
        <Link href="/profile" aria-label="Your profile" className="tap-scale">
          <Avatar name={`${profile?.firstName ?? ""} ${profile?.lastName ?? ""}`.trim() || session.user.email || "?"} className="!h-10 !w-10 !text-[13px]" />
        </Link>
      </div>

      {account && !account.emailVerifiedAt && (
        <Link href="/profile?verify=1#verify" className="tap-scale glass-card flex items-center gap-3 px-4 py-3">
          <IconTile icon={ShieldCheck} tone="amber" size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold">Verify your email</p>
            <p className="text-[12px] text-ink-faint">It takes a minute and keeps your account secure.</p>
          </div>
          <ChevronRight size={16} className="text-ink-faint" />
        </Link>
      )}

      {unavailable.length > 0 && (
        <GlassCard className="border-warn/40 py-3">
          <p className="text-[13px] text-warn">
            {unavailable.length === 5
              ? unavailable[0]?.message
              : `Temporarily unavailable: ${unavailable.map((u) => u.service.charAt(0) + u.service.slice(1).toLowerCase()).join(", ")}.`}
          </p>
        </GlassCard>
      )}

      <div className="grid gap-5 lg:grid-cols-5">
        <SocialBanner />
        <div className="relative overflow-hidden rounded-card bg-gradient-to-br from-[#123f78] to-[#16bac6] p-6 text-white shadow-float lg:col-span-3">
          <div aria-hidden="true" className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/15" />
          <div aria-hidden="true" className="absolute -bottom-16 right-10 h-40 w-40 rounded-full bg-white/10" />
          <p className="relative text-[13px] text-white/80">Wallet balance</p>
          <p className="font-display relative mt-1 text-[36px] font-bold tracking-tight">
            {formatNaira(wallet?.balanceKobo ?? 0)}
          </p>
          {(wallet?.reservedKobo ?? 0) > 0 && (
            <p className="relative mt-1 text-[13px] text-white/75">
              {formatNaira(wallet?.reservedKobo ?? 0)} reserved for an active send to many
            </p>
          )}
          <Link
            href="/wallet/fund"
            className="tap-scale relative mt-5 inline-flex items-center gap-1.5 rounded-pill bg-white px-4 py-2.5 text-[14px] font-semibold text-accent"
          >
            <Plus size={16} strokeWidth={2.4} />
            Fund wallet
          </Link>
        </div>

        <GlassCard className="lg:col-span-2 lg:flex lg:flex-col lg:justify-center">
          <div className="grid grid-cols-2 gap-3">
            {QUICK_ACTIONS.map(({ href, label, icon, tone }) => (
              <Link key={href} href={href} className="tap-scale flex items-center gap-3 rounded-tile bg-surface-strong/60 p-3">
                <IconTile icon={icon} tone={tone} size="md" />
                <span className="text-[14px] font-semibold text-ink">{label}</span>
              </Link>
            ))}
          </div>
        </GlassCard>
      </div>

      <PromoSlider />

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[18px] font-bold">Recent activity</h2>
          <Link href="/activity" className="text-[14px] font-medium text-accent">
            See all
          </Link>
        </div>

        {recentTxns.length === 0 ? (
          <GlassCard className="text-center text-[14px] text-ink-muted">
            Nothing here yet — your purchases will show up as soon as you make one.
          </GlassCard>
        ) : (
          <div className="glass-card divide-y divide-border overflow-hidden">
            {recentTxns.map((txn) => {
              const style: TxnStyle = TXN_STYLE[txn.type] ?? { icon: ArrowUpRight, tone: "sky" };
              return (
              <Link
                key={txn.id}
                href={`/activity/${txn.id}`}
                className="tap-scale flex items-center gap-3 px-4 py-3.5 active:bg-black/5"
              >
                <IconTile icon={style.icon} tone={style.tone} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{describeService(txn.type, txn.service)}</p>
                  <p className="text-[12px] text-ink-faint">{new Date(txn.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <p className={style.credit ? "text-[14px] font-semibold text-emerald" : "text-[14px] font-semibold"}>
                    {style.credit ? "+" : "-"}{formatNaira(txn.amountKobo)}
                  </p>
                  <StatusBadge status={txn.status} />
                </div>
              </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
