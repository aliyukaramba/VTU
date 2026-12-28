"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { ADMIN_SECTIONS } from "./AdminTabs";

/** Sections grouped the way staff look for them. Anything not listed here shows under "Other". */
const GROUPS: { title: string; hrefs: string[] }[] = [
  { title: "Overview", hrefs: ["/admin"] },
  { title: "Money", hrefs: ["/admin/transactions", "/admin/wallets", "/admin/withdrawals", "/admin/adjustments", "/admin/pricing", "/admin/merchants"] },
  { title: "Customers", hrefs: ["/admin/users", "/admin/businesses", "/admin/support", "/admin/risk"] },
  { title: "Growth", hrefs: ["/admin/referrals", "/admin/announcements", "/admin/promotions", "/admin/analytics"] },
  { title: "Platform", hrefs: ["/admin/providers", "/admin/api-clients", "/admin/settings", "/admin/team", "/admin/audit-logs"] },
];

/** Left-hand admin menu for desktop. Shows only the sections this staff member can open. */
export function AdminSideNav({ permissions, collapsed = false }: { permissions: string[]; collapsed?: boolean }) {
  const pathname = usePathname();
  const allowed = new Set(permissions);
  const items = ADMIN_SECTIONS.filter((s) => s.perm === null || allowed.has(s.perm));
  const byHref = new Map(items.map((s) => [s.href as string, s]));
  const used = new Set<string>();

  const groups = GROUPS.map((g) => ({
    title: g.title,
    items: g.hrefs.map((h) => byHref.get(h)).filter((s): s is (typeof items)[number] => !!s),
  }));
  groups.forEach((g) => g.items.forEach((s) => used.add(s.href)));
  const other = items.filter((s) => !used.has(s.href));
  if (other.length) groups.push({ title: "Other", items: other });

  return (
    <nav aria-label="Admin sections" className={clsx("flex flex-col", collapsed ? "gap-3" : "gap-5")}>
      {groups
        .filter((g) => g.items.length > 0)
        .map((g) => (
          <div key={g.title} className="flex flex-col gap-1">
            {collapsed ? (
              <span className="mx-auto h-px w-6 bg-border" aria-hidden />
            ) : (
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">{g.title}</p>
            )}
            {g.items.map(({ href, label, icon: Icon }) => {
              const active = href === "/admin" ? pathname === "/admin" : pathname === href || !!pathname?.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  aria-label={collapsed ? label : undefined}
                  title={collapsed ? label : undefined}
                  className={clsx(
                    "flex items-center rounded-tile text-[14px] font-medium transition-colors",
                    collapsed ? "mx-auto h-10 w-10 justify-center" : "gap-2.5 px-3 py-2",
                    active ? "bg-accent text-white shadow-card" : "text-ink-muted hover:bg-surface hover:text-ink"
                  )}
                >
                  <Icon size={16} strokeWidth={active ? 2.4 : 1.9} />
                  {!collapsed && label}
                </Link>
              );
            })}
          </div>
        ))}
    </nav>
  );
}
