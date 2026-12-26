import Link from "next/link";
import { SocialBanner } from "@/components/ui/SocialBanner";
import { HideableBalance } from "@/components/ui/HideableBalance";
import { PromoSlider } from "@/components/ui/PromoSlider";
import { describeService } from "@/lib/transactions/describe";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { Wifi, Gift, Users, Star, Plus, Phone, Zap, Tv, ArrowDownLeft, Undo2, ArrowUpRight, ShieldCheck, ChevronRight, UserPlus, type LucideIcon } from "lucide-react";
import { db } from "@/lib/db";
import { transactions, wallets, profiles, users, notifications } from "@/lib/db/schema";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { formatNaira } from "@/lib/wallet/money";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { IconTile, type TileTone } from "@/components/ui/IconTile";
import { getUnavailableServices } from "@/lib/settings/service";

const QUICK_SERVICES: { href: string; label: string; icon: LucideIcon; bg: string; fg: string }[] = [
  { href: "/airtime", label: "Airtime", icon: Phone, bg: "#E3F6F7", fg: "#0E9AA7" },
  { href: "/data", label: "Data", icon: Wifi, bg: "#E4EAF3", fg: "#123F78" },
  { href: "/electricity", label: "Electricity", icon: Zap, bg: "#FBF0DD", fg: "#C77700" },
  { href: "/cable", label: "Cable TV", icon: Tv, bg: "#EEE9FB", fg: "#6D4AD6" },
  { href: "/giveaway", label: "Send to many", icon: Gift, bg: "#FBE4E8", fg: "#C9374A" },
  { href: "/referrals", label: "Refer & earn", icon: UserPlus, bg: "#E2F4EC", fg: "#12A26F" },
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

  // Unread count for the bell; a failure here must never break the page.
  let unread = 0;
  try {
    const [row] = await db
      .select({ n: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, session.user.id), isNull(notifications.readAt)));
    unread = Number(row?.n ?? 0);
  } catch {
    unread = 0;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <p className="text-[17px] text-ink-muted">{greeting()}</p>
          <p className="font-display text-[34px] font-bold tracking-tight text-ink">{profile?.firstName ?? "Welcome"}</p>
        </div>
        <div className="lg:hidden">
          <NotificationBell initial={unread} />
        </div>
      </div>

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
        <div className="lg:col-span-5">
          <SocialBanner />
        </div>
        <div className="flex flex-col lg:col-span-3">
          <h2 className="mb-3 hidden font-display text-[22px] font-bold tracking-tight text-ink lg:block">Your wallet</h2>
          <div className="relative flex flex-1 flex-col justify-between gap-6 overflow-hidden rounded-card bg-gradient-to-br from-[#123f78] to-[#1d5ca3] p-5 text-white shadow-float lg:p-7">
            <div aria-hidden="true" className="absolute -right-10 -top-14 h-44 w-44 rounded-full bg-white/10" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-14 right-2 select-none font-display text-[150px] font-bold leading-none text-white/[0.08]">₦</span>
            <p className="relative text-[12px] font-semibold uppercase tracking-[0.12em] text-white/70">Available balance</p>
            <div className="relative flex items-end justify-between gap-4">
              <div className="min-w-0">
                <HideableBalance kobo={wallet?.balanceKobo ?? 0} className="font-display text-[32px] font-bold tracking-tight tabular-nums" />
                {(wallet?.reservedKobo ?? 0) > 0 && (
                  <p className="mt-1 text-[13px] text-white/75">{formatNaira(wallet?.reservedKobo ?? 0)} reserved for an active send to many</p>
                )}
              </div>
              <Link href="/wallet/fund" className="tap-scale inline-flex shrink-0 items-center gap-1.5 rounded-pill bg-white px-4 py-2.5 text-[14px] font-semibold text-accent">
                <Plus size={16} strokeWidth={2.4} />
                Fund wallet
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:col-span-2">
          <h2 className="mb-3 font-display text-[22px] font-bold tracking-tight text-ink">Quick services</h2>
          <GlassCard className="grid flex-1 grid-cols-3 content-center gap-x-3 gap-y-5 p-5">
            {QUICK_SERVICES.map(({ href, label, icon: Icon, bg, fg }) => (
              <Link key={href} href={href} className="tap-scale flex flex-col items-center gap-2">
                <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ backgroundColor: bg, color: fg }}>
                  <Icon size={24} strokeWidth={1.9} />
                </span>
                <span className="text-center text-[13px] font-medium text-ink">{label}</span>
              </Link>
            ))}
          </GlassCard>
        </div>
      </div>

      <PromoSlider showVerify={!!account && !account.emailVerifiedAt} />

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
