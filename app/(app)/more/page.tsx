import Link from "next/link";
import { ChevronRight, Settings, LifeBuoy, Building2, Code2, Users, Bell, Star, UserRound, ShieldCheck, Wallet, Phone } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { IconTile, type TileTone } from "@/components/ui/IconTile";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { getPlatformPermissionKeys } from "@/lib/auth/rbac";

const ITEMS: { href: string; label: string; icon: typeof Bell; tone: TileTone }[] = [
  { href: "/profile", label: "Profile & verification", tone: "mint", icon: UserRound },
  { href: "/notifications", label: "Notifications", tone: "rose", icon: Bell },
  { href: "/groups", label: "Saved groups", tone: "violet", icon: Users },
  { href: "/spending", label: "Spending", tone: "amber", icon: Wallet },
  { href: "/saved-numbers", label: "Saved numbers", tone: "sky", icon: Phone },
  { href: "/favorites", label: "Favorites", tone: "amber", icon: Star },
  { href: "/settings", label: "Settings", tone: "blue", icon: Settings },
  { href: "/business", label: "Business mode", tone: "mint", icon: Building2 },
  { href: "/developers", label: "Developer API", tone: "sky", icon: Code2 },
  { href: "/support", label: "Support", tone: "blue", icon: LifeBuoy },
];

export default async function MorePage() {
  const session = await requirePageSession();

  // Phones have no sidebar, so admins reach the admin panel from here. The admin pages enforce access themselves.
  let isAdmin = false;
  try {
    isAdmin = (await getPlatformPermissionKeys(session.user.id)).length > 0;
  } catch {
    isAdmin = false;
  }
  const rows = isAdmin ? [{ href: "/admin", label: "Admin panel", tone: "violet" as TileTone, icon: ShieldCheck }, ...ITEMS] : ITEMS;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="More" />

      <div className="glass-card divide-y divide-border overflow-hidden">
        {rows.map(({ href, label, icon, tone }) => (
          <Link key={href} href={href} className="tap-scale flex items-center gap-3 px-4 py-3 active:bg-black/5">
            <IconTile icon={icon} tone={tone} size="sm" />
            <span className="flex-1 text-[15px] font-medium">{label}</span>
            <ChevronRight size={18} className="text-ink-faint" />
          </Link>
        ))}
      </div>

      <SignOutButton />
    </div>
  );
}
