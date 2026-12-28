"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { Sidebar } from "@/components/ui/Sidebar";
import { BottomNav } from "@/components/ui/BottomNav";
import { WelcomePopup } from "@/components/ui/WelcomePopup";

const COLLAPSE_KEY = "sidebar-collapsed";

/** Signed-in app frame. Owns the homepage's icons-only sidebar state, remembered on this browser. */
export function AppShell({ isAdmin, children }: { isAdmin: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const onHome = pathname === "/dashboard";
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      // Storage blocked: the sidebar just stays expanded.
    }
  }, []);

  function toggle() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        // Nothing else depends on it.
      }
      return next;
    });
  }

  const iconRail = onHome && collapsed;

  return (
    <div className={clsx("min-h-screen transition-[padding] duration-200", iconRail ? "lg:pl-20" : "lg:pl-64")}>
      <Sidebar isAdmin={isAdmin} collapsed={iconRail} onToggleCollapse={onHome ? toggle : undefined} />
      <div className="mx-auto min-h-screen w-full max-w-[480px] md:max-w-[680px] lg:max-w-[960px]">
        <main className="px-5 pb-32 pt-4 md:px-8 lg:px-10 lg:pb-16 lg:pt-10">{children}</main>
      </div>
      <BottomNav />
      <WelcomePopup />
    </div>
  );
}
