import Link from "next/link";
import { Phone, Wifi, Zap, Tv, Wallet, TrendingUp, Gift, Users, Store, type LucideIcon } from "lucide-react";
import { requirePageSession } from "@/lib/auth/require-page-session";

export const dynamic = "force-dynamic";

type Tint = "blue" | "sky" | "amber" | "violet" | "rose" | "mint";

/** Same colours and copy as the mobile Services tab. */
const TINT: Record<Tint, string> = {
  blue: "#123F78",
  sky: "#0D8F9A",
  amber: "#C97800",
  violet: "#6D44F0",
  rose: "#D93A46",
  mint: "#0C8F61",
};

const TILES: { href: string; label: string; description: string; icon: LucideIcon; tint: Tint }[] = [
  { href: "/airtime", label: "Airtime", description: "Top up any network", icon: Phone, tint: "sky" },
  { href: "/data", label: "Data", description: "Plans with validity", icon: Wifi, tint: "blue" },
  { href: "/electricity", label: "Electricity", description: "Prepaid and postpaid meters", icon: Zap, tint: "amber" },
  { href: "/cable", label: "Cable TV", description: "DSTV, GOTV, Startimes", icon: Tv, tint: "violet" },
  { href: "/wallet/fund", label: "Fund wallet", description: "Add money with card or transfer", icon: Wallet, tint: "mint" },
  { href: "/spending", label: "Spending", description: "Where your money went", icon: TrendingUp, tint: "sky" },
  { href: "/referrals", label: "Refer & earn", description: "Invite friends, earn SC", icon: Gift, tint: "mint" },
  { href: "/giveaway", label: "Send to many", description: "Send data to many people", icon: Users, tint: "rose" },
  { href: "/merchant", label: "Merchant account", description: "Buy data at merchant prices", icon: Store, tint: "violet" },
];

export default async function ServicesPage() {
  await requirePageSession();

  return (
    <div className="flex flex-col">
      <h1 className="font-display text-[28px] font-bold tracking-tight text-ink">Services</h1>
      <p className="mb-6 mt-1 text-[17px] leading-snug text-ink-muted">
        Pay for everyday services from your wallet. Prices come from our live price list.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {TILES.map(({ href, label, description, icon: Icon, tint }) => (
          <Link key={href} href={href} className="tap-scale flex min-h-[100px] flex-col gap-2 rounded-tile bg-surface p-4 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px]" style={{ backgroundColor: `${TINT[tint]}24`, color: TINT[tint] }}>
              <Icon size={22} strokeWidth={1.9} />
            </span>
            <span className="mt-1 text-[17px] font-semibold text-ink">{label}</span>
            <span className="text-[13px] leading-4 text-ink-muted">{description}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
