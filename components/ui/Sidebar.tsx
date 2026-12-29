"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import {
  Home,
  Wifi,
  Phone,
  Zap,
  Tv,
  Gift,
  Wallet,
  Clock,
  Users,
  Star,
  Bell,
  LifeBuoy,
  Settings,
  Building2,
  Code2,
  ShieldCheck,
  BarChart3,
  Contact,
  UserPlus,
  UserRound,
  FileText,
  Trash2,
  Store,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { ThemeToggle } from "@/components/settings/ThemeToggle";

// Open-stroke icons look wrong with a fill, so the active duotone effect skips them.
const LINE_ONLY: ReadonlySet<unknown> = new Set([Wifi, Code2, Users]);

// Destructive links are shown in red so they are not mistaken for ordinary navigation.
const DANGER_HREFS: ReadonlySet<string> = new Set(["/profile/delete"]);

const MAIN = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/data", label: "Buy data", icon: Wifi },
  { href: "/airtime", label: "Buy airtime", icon: Phone },
  { href: "/electricity", label: "Electricity", icon: Zap },
  { href: "/cable", label: "Cable TV", icon: Tv },
  { href: "/giveaway", label: "Send to many", icon: Gift },
  { href: "/wallet", label: "Wallet", icon: Wallet },
  { href: "/spending", label: "Spending", icon: BarChart3 },
  { href: "/activity", label: "Activity", icon: Clock },
] as const;

const MORE = [
  { href: "/profile", label: "Profile & verification", icon: UserRound },
  { href: "/saved-numbers", label: "Saved numbers", icon: Contact },
  { href: "/groups", label: "Saved groups", icon: Users },
  { href: "/favorites", label: "Favorites", icon: Star },
  { href: "/referrals", label: "Refer & earn", icon: UserPlus },
  { href: "/merchant", label: "Merchant account", icon: Store },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/business", label: "Business mode", icon: Building2 },
  { href: "/developers", label: "Developer API", icon: Code2 },
  { href: "/support", label: "Support", icon: LifeBuoy },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/privacy", label: "Privacy policy", icon: ShieldCheck },
  { href: "/terms", label: "Terms of use", icon: FileText },
  { href: "/profile/delete", label: "Delete account", icon: Trash2 },
] as const;

/** Desktop-only (lg+) navigation. Phones/tablets keep the BottomNav. */
export function Sidebar({
  isAdmin = false,
  collapsed = false,
  onToggleCollapse,
}: {
  isAdmin?: boolean;
  /** Icons-only rail. Only the homepage uses it. */
  collapsed?: boolean;
  /** When set, a toggle is shown at the top of the sidebar. */
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    pathname === href || (href !== "/dashboard" && !!pathname?.startsWith(href));

  const renderLink = ({ href, label, icon: Icon }: { href: string; label: string; icon: typeof Home }) => {
    const active = isActive(href);
    return (
      <Link
        key={href}
        href={href}
        title={collapsed ? label : undefined}
        aria-label={collapsed ? label : undefined}
        className={clsx(
          "flex items-center rounded-xl py-2.5 text-[14px] font-medium transition-colors",
          collapsed ? "justify-center px-0" : "gap-3 px-4",
          active
            ? "bg-accent-soft text-accent"
            : DANGER_HREFS.has(href)
              ? "text-danger hover:bg-danger-soft"
              : "text-ink-muted hover:bg-black/5 hover:text-ink"
        )}
      >
        <Icon size={18} strokeWidth={active ? 2.2 : 1.8} fill={active && !LINE_ONLY.has(Icon) ? "currentColor" : "none"} fillOpacity={0.16} />
        {!collapsed && label}
      </Link>
    );
  };

  return (
    <aside
      className={clsx(
        "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border bg-surface/80 py-6 backdrop-blur-xl transition-[width] duration-200 lg:flex",
        collapsed ? "w-20 px-3" : "w-64 px-4"
      )}
    >
      <div className={clsx("mb-6 flex items-center", collapsed ? "justify-center" : "justify-between gap-2")}>
        {!collapsed && (
          <Link href="/dashboard" aria-label="Home" className="flex min-h-10 items-center px-4">
            <Image src="/brand/logo.svg" alt="Your brand logo" width={120} height={34} priority className="logo-day h-auto w-[110px] max-w-full" />
            <Image src="/brand/logo-dark.svg" alt="" aria-hidden width={120} height={34} priority className="logo-night h-auto w-[110px] max-w-full" />
          </Link>
        )}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Show menu labels" : "Hide menu labels"}
            title={collapsed ? "Show menu labels" : "Hide menu labels"}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink-muted transition-colors hover:bg-black/5 hover:text-ink"
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        )}
      </div>

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto no-scrollbar">
        {MAIN.map(renderLink)}

        {collapsed ? <div className="my-3 border-t border-border" /> : <p className="mb-1 mt-6 px-4 text-[12px] font-semibold text-ink-faint">More</p>}
        {MORE.map(renderLink)}

        {isAdmin && (
          <>
            {collapsed ? <div className="my-3 border-t border-border" /> : <p className="mb-1 mt-6 px-4 text-[12px] font-semibold text-ink-faint">Admin</p>}
            {renderLink({ href: "/admin", label: "Admin panel", icon: ShieldCheck })}
          </>
        )}
      </nav>

      {!collapsed && (
      <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
        <div className="flex flex-col gap-2 px-1">
          <p className="text-[12px] font-semibold text-ink-faint">Appearance</p>
          <ThemeToggle compact />
        </div>
        <SignOutButton />
      </div>
      )}
    </aside>
  );
}
