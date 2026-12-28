"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { AdminSideNav } from "./AdminSideNav";

/**
 * Desktop frame for the admin area: the section menu on the left and the page on the right.
 * On the admin home page only, a button folds the menu to icons to give the page more room.
 * Other admin pages always show the full menu.
 */
export function AdminDesktopShell({ permissions, children }: { permissions: string[]; children: ReactNode }) {
  const pathname = usePathname();
  const [iconsOnly, setIconsOnly] = useState(false);
  const isHome = pathname === "/admin";
  const collapsed = isHome && iconsOnly;

  return (
    <div
      className={clsx(
        "lg:grid lg:items-start lg:gap-8",
        collapsed ? "lg:grid-cols-[64px_minmax(0,1fr)]" : "lg:grid-cols-[220px_minmax(0,1fr)]"
      )}
    >
      <aside className="hidden lg:sticky lg:top-6 lg:block lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-2">
        {isHome && (
          <button
            type="button"
            onClick={() => setIconsOnly((v) => !v)}
            aria-label={collapsed ? "Show menu labels" : "Show icons only"}
            title={collapsed ? "Show menu labels" : "Show icons only"}
            className={clsx(
              "mb-4 flex items-center rounded-tile border border-border bg-surface text-[13px] font-medium text-ink-muted transition-colors hover:text-ink",
              collapsed ? "mx-auto h-10 w-10 justify-center" : "w-full gap-2 px-3 py-2"
            )}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            {!collapsed && "Icons only"}
          </button>
        )}
        <AdminSideNav permissions={permissions} collapsed={collapsed} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
