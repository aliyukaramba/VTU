"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { Home, Gift, Wallet, Clock, LayoutGrid } from "lucide-react";
import type { CSSProperties } from "react";

/**
 * Curved bottom bar. The white bar has a circular notch cut out of its top edge
 * under the active tab, and a navy bubble holding the active icon sits in that
 * notch. When the route changes, the notch and bubble slide to the new tab
 * (see the .curvenav-* rules in globals.css for the geometry).
 *
 * `match` lists every route prefix that should light up a tab, so pages that
 * live under "More" (settings, groups, ...) or "Home" (buy data) still show a
 * sensible active tab. Routes that match nothing (e.g. /admin) show a plain bar.
 */
const ITEMS = [
  { href: "/dashboard", label: "Home", icon: Home, match: ["/dashboard", "/data", "/airtime", "/electricity", "/cable"] },
  { href: "/giveaway", label: "Giveaway", icon: Gift, match: ["/giveaway"] },
  { href: "/wallet", label: "Wallet", icon: Wallet, match: ["/wallet"] },
  { href: "/activity", label: "Activity", icon: Clock, match: ["/activity"] },
  {
    href: "/more",
    label: "More",
    icon: LayoutGrid,
    match: ["/more", "/groups", "/favorites", "/notifications", "/business", "/developers", "/support", "/settings"],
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
    <nav aria-label="Main" className="curvenav fixed inset-x-0 bottom-0 z-40 lg:hidden" data-idle={idle ? "true" : undefined}>
      <div className="curvenav-bar mx-auto max-w-[480px]" style={{ "--i": Math.max(activeIndex, 0) } as CSSProperties}>
        {/* Background: three white pieces so the notch can slide; one shadow for the whole shape. */}
        <div className="curvenav-shadow" aria-hidden="true">
          <div className="curvenav-clip">
            <span className="curvenav-fill-l" />
            <span className="curvenav-notch">
              <svg viewBox="0 0 76 26" preserveAspectRatio="none" focusable="false">
                <path d="M0,0 H1.6 A9,9 0 0 1 10,5.77 A30,30 0 0 0 66,5.77 A9,9 0 0 1 74.4,0 H76 V26 H0 Z" fill="currentColor" />
              </svg>
              <i />
            </span>
            <span className="curvenav-fill-r" />
          </div>
        </div>

        <span className="curvenav-bubble" aria-hidden="true" />

        <div className="curvenav-items">
          {ITEMS.map(({ href, label, icon: Icon }, index) => {
            const active = index === activeIndex;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className="curvenav-link tap-scale flex flex-1 flex-col items-center pt-[10px]"
              >
                <span className={clsx("curvenav-icon flex h-6 w-6 items-center justify-center", active ? "text-white" : "text-ink-faint")}>
                  <Icon
                    size={22}
                    strokeWidth={active ? 2.1 : 1.8}
                    fill={active ? "currentColor" : "none"}
                    fillOpacity={active ? 0.22 : 0}
                  />
                </span>
                <span className={clsx("mt-[6px] text-[10.5px] leading-none", active ? "font-bold text-accent" : "font-medium text-ink-muted")}>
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
