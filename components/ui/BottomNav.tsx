"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { Home, Gift, Wallet, Clock, MoreHorizontal } from "lucide-react";

const ITEMS = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/giveaway", label: "Giveaway", icon: Gift },
  { href: "/wallet", label: "Wallet", icon: Wallet },
  { href: "/activity", label: "Activity", icon: Clock },
  { href: "/more", label: "More", icon: MoreHorizontal },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 z-40 mx-auto flex max-w-[420px] lg:hidden items-center justify-between gap-1 rounded-pill border border-border bg-bg-elevated/80 px-2 py-2 backdrop-blur-2xl"
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)", left: "16px", right: "16px" }}
    >
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (href !== "/dashboard" && pathname?.startsWith(href));
        return (
          <Link
            key={href}
            href={href}
            className={clsx(
              "tap-scale flex flex-1 flex-col items-center gap-1 rounded-pill py-2 text-[11px] font-medium",
              active ? "text-gold" : "text-ink-faint"
            )}
          >
            <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
