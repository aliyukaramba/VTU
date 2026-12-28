"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import {
  ArrowDownToLine,
  BarChart3,
  Building2,
  Gift,
  Megaphone,
  Sparkles,
  Scale,
  KeyRound,
  LayoutDashboard,
  Plug,
  LifeBuoy,
  ReceiptText,
  ScrollText,
  Settings,
  ShieldAlert,
  Tag,
  UserCog,
  Wallet,
  Users,
  Store,
} from "lucide-react";

export const ADMIN_SECTIONS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, perm: null },
  { href: "/admin/transactions", label: "Transactions", icon: ReceiptText, perm: "VIEW_ALL_TRANSACTIONS" },
  { href: "/admin/wallets", label: "Wallets", icon: Wallet, perm: "VIEW_ALL_TRANSACTIONS" },
  { href: "/admin/withdrawals", label: "Withdrawals", icon: ArrowDownToLine, perm: "MANAGE_WITHDRAWALS" },
  { href: "/admin/adjustments", label: "Adjustments", icon: Scale, perm: "ADJUST_WALLETS" },
  { href: "/admin/users", label: "Users", icon: Users, perm: "MANAGE_USERS" },
  { href: "/admin/businesses", label: "Businesses", icon: Building2, perm: "MANAGE_USERS" },
  { href: "/admin/providers", label: "Providers", icon: Plug, perm: "MANAGE_PROVIDERS" },
  { href: "/admin/api-clients", label: "API clients", icon: KeyRound, perm: "MANAGE_API_CLIENTS" },
  { href: "/admin/support", label: "Support", icon: LifeBuoy, perm: "VIEW_ALL_TRANSACTIONS" },
  { href: "/admin/risk", label: "Risk", icon: ShieldAlert, perm: "MANAGE_RISK" },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3, perm: "VIEW_ALL_TRANSACTIONS" },
  { href: "/admin/pricing", label: "Pricing", icon: Tag, perm: "MANAGE_PRICING" },
  { href: "/admin/referrals", label: "Referrals", icon: Gift, perm: "MANAGE_SETTINGS" },
  { href: "/admin/announcements", label: "Announcements", icon: Megaphone, perm: "SEND_ANNOUNCEMENTS" },
  { href: "/admin/promotions", label: "Promotions", icon: Sparkles, perm: "SEND_ANNOUNCEMENTS" },
  { href: "/admin/merchants", label: "Merchants", icon: Store, perm: "MANAGE_PRICING" },
  { href: "/admin/team", label: "Team", icon: UserCog, perm: "MANAGE_ADMINS" },
  { href: "/admin/audit-logs", label: "Audit log", icon: ScrollText, perm: "VIEW_AUDIT_LOGS" },
  { href: "/admin/settings", label: "Settings", icon: Settings, perm: "MANAGE_SETTINGS" },
] as const;

/** Scrollable section switcher shown at the top of every admin page. */
export function AdminTabs({ permissions }: { permissions: string[] }) {
  const pathname = usePathname();
  const allowed = new Set(permissions);
  const items = ADMIN_SECTIONS.filter((s) => s.perm === null || allowed.has(s.perm));

  return (
    <nav aria-label="Admin sections" className="-mx-5 mb-5 md:-mx-8 lg:-mx-10">
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-1 md:flex-wrap md:overflow-visible md:px-8 lg:px-10">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/admin" ? pathname === "/admin" : pathname === href || !!pathname?.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "tap-scale inline-flex shrink-0 items-center gap-1.5 rounded-pill px-3.5 py-2 text-[13px] font-semibold transition-colors",
                active ? "bg-accent text-white shadow-card" : "bg-surface text-ink-muted hover:text-ink"
              )}
            >
              <Icon size={15} strokeWidth={active ? 2.4 : 1.9} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
