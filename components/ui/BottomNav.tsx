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
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/80 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto flex max-w-[480px] items-stretch justify-between px-2 pt-1.5 pb-1.5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== "/dashboard" && pathname?.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className="tap-scale flex flex-1 flex-col items-center gap-0.5 py-1 text-[10.5px] font-medium"
            >
              <span
                className={clsx(
                  "flex h-8 w-14 items-center justify-center rounded-pill transition-colors",
                  active ? "bg-accent-soft text-accent" : "text-ink-faint"
                )}
              >
                <Icon size={21} strokeWidth={active ? 2.2 : 1.8} />
              </span>
              <span className={active ? "text-accent" : "text-ink-faint"}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
