import Link from "next/link";
import { ChevronRight, Settings, LifeBuoy, Building2, Code2, Users, Bell, Star } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { SignOutButton } from "@/components/auth/SignOutButton";

const ITEMS = [
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/groups", label: "Saved groups", icon: Users },
  { href: "/favorites", label: "Favorites", icon: Star },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/business", label: "Business mode", icon: Building2 },
  { href: "/developers", label: "Developer API", icon: Code2 },
  { href: "/support", label: "Support", icon: LifeBuoy },
] as const;

export default function MorePage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="More" />

      <div className="flex flex-col gap-2">
        {ITEMS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="tap-scale glass-card flex items-center justify-between px-4 py-3.5">
            <span className="flex items-center gap-3 text-[14px] font-medium">
              <Icon size={18} className="text-ink-muted" />
              {label}
            </span>
            <ChevronRight size={18} className="text-ink-faint" />
          </Link>
        ))}
      </div>

      <SignOutButton />
    </div>
  );
}
