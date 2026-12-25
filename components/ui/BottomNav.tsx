"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { Home, LayoutGrid, ReceiptText, UserCircle } from "lucide-react";
import type { CSSProperties } from "react";

/**
 * Floating pill bottom bar with the same four tabs as the mobile app. A navy pill highlight sits behind the active tab and slides
 * to the new tab when the route changes (see the .pillnav-* rules in globals.css).
 *
 * `match` lists every route prefix that should light up a tab, so pages that
 * live under "More" (settings, groups, ...) or "Home" (buy data) still show a
 * sensible active tab. Routes that match nothing (e.g. /admin) show a plain bar.
 */
const ITEMS = [
  { href: "/dashboard", label: "Home", icon: Home, match: ["/dashboard", "/data", "/airtime", "/electricity", "/cable"] },
  { href: "/app-services", label: "Services", icon: LayoutGrid, match: ["/app-services", "/giveaway", "/wallet", "/spending", "/referrals", "/saved-numbers"] },
  { href: "/activity", label: "History", icon: ReceiptText, match: ["/activity"] },
  {
    href: "/profile",
    label: "Profile",
    icon: UserCircle,
    match: ["/profile", "/more", "/groups", "/favorites", "/notifications", "/business", "/developers", "/support", "/settings"],
  },
] as const;

function matches(pathname: string | null, prefix: string) {
  return !!pathname && (pathname === prefix || pathname.startsWith(prefix + "/"));
}

export function BottomNav() {
  const pathname = usePathname();
  const activeIndex = ITEMS.findIndex((item) => item.match.some((p) => matches(pathname, p)));
  const idle = activeIndex === -1;

  return (
    <nav
      aria-label="Main"
      className="pillnav fixed inset-x-0 bottom-0 z-40 px-4 pb-[env(safe-area-inset-bottom,0px)] lg:hidden"
      data-idle={idle ? "true" : undefined}
    >
      <div className="pillnav-bar mx-auto max-w-[480px]" style={{ "--i": Math.max(activeIndex, 0), "--n": ITEMS.length } as CSSProperties}>
        <span className="pillnav-highlight" aria-hidden="true" />

        <div className="pillnav-items">
          {ITEMS.map(({ href, label, icon: Icon }, index) => {
            const active = index === activeIndex;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className="pillnav-link tap-scale flex flex-1 flex-col items-center justify-center gap-[5px]"
              >
                <span className={clsx("pillnav-icon flex h-6 w-6 items-center justify-center", active ? "text-white" : "text-ink-faint")}>
                  <Icon
                    size={24}
                    strokeWidth={active ? 2.1 : 1.8}
                    fill={active ? "currentColor" : "none"}
                    fillOpacity={active ? 0.22 : 0}
                  />
                </span>
                <span className={clsx("text-[12px] leading-none", active ? "font-bold text-white" : "font-medium text-ink-muted")}>
                  {label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
