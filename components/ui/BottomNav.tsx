"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { Home, LayoutGrid, ReceiptText, UserCircle } from "lucide-react";

/**
 * Floating capsule tab bar, the same as the mobile app: a centred bar that wraps its tabs.
 * The active tab shows its label on a soft pill; the others show only their icon.
 * `match` lists every route prefix that lights up a tab.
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

  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(env(safe-area-inset-bottom,0px),12px)] lg:hidden">
      <div className="flex items-center gap-1 rounded-full bg-surface p-1 shadow-float">
        {ITEMS.map(({ href, label, icon: Icon }, index) => {
          const active = index === activeIndex;
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "tap-scale flex h-12 min-w-[48px] items-center justify-center gap-1.5 rounded-full px-3 transition-colors duration-200",
                active && "bg-accent-soft"
              )}
            >
              <Icon size={22} strokeWidth={1.9} className={active ? "text-accent" : "text-ink-muted"} />
              {active ? <span className="text-[17px] font-semibold text-accent">{label}</span> : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
