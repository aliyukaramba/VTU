import Link from "next/link";
import { Phone, Wifi, Zap, Tv, Wallet, BarChart3, UserPlus, Gift, type LucideIcon } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { requirePageSession } from "@/lib/auth/require-page-session";

export const dynamic = "force-dynamic";

/** Same tiles and order as the mobile Services tab. */
const TILES: { href: string; label: string; icon: LucideIcon; bg: string; fg: string }[] = [
  { href: "/airtime", label: "Airtime", icon: Phone, bg: "#E3F6F7", fg: "#0E9AA7" },
  { href: "/data", label: "Data", icon: Wifi, bg: "#E4EAF3", fg: "#123F78" },
  { href: "/electricity", label: "Electricity", icon: Zap, bg: "#FBF0DD", fg: "#C77700" },
  { href: "/cable", label: "Cable TV", icon: Tv, bg: "#EEE9FB", fg: "#6D4AD6" },
  { href: "/wallet/fund", label: "Fund wallet", icon: Wallet, bg: "#E2F4EC", fg: "#12A26F" },
  { href: "/spending", label: "Spending", icon: BarChart3, bg: "#FBF0DD", fg: "#C77700" },
  { href: "/referrals", label: "Refer & earn", icon: UserPlus, bg: "#E2F4EC", fg: "#12A26F" },
  { href: "/giveaway", label: "Send to many", icon: Gift, bg: "#FBE4E8", fg: "#C9374A" },
];

export default async function ServicesPage() {
  await requirePageSession();

  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-[34px] font-bold tracking-tight text-ink">Services</h1>
      <GlassCard className="grid grid-cols-2 gap-3 p-4">
        {TILES.map(({ href, label, icon: Icon, bg, fg }) => (
          <Link key={href} href={href} className="tap-scale flex items-center gap-3 rounded-tile p-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: bg, color: fg }}>
              <Icon size={22} strokeWidth={1.9} />
            </span>
            <span className="text-[15px] font-semibold text-ink">{label}</span>
          </Link>
        ))}
      </GlassCard>
    </div>
  );
}
