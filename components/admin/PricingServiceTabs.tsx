"use client";

import { useState, type ReactNode } from "react";
import { clsx } from "clsx";

export type PricingTab = { key: string; label: string; count: number; content: ReactNode };

/** Switch the admin pricing page between All, Data, Airtime, Electricity and Cable TV. */
export function PricingServiceTabs({ tabs }: { tabs: PricingTab[] }) {
  const [active, setActive] = useState<string>("ALL");
  const shown = active === "ALL" ? tabs : tabs.filter((t) => t.key === active);

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="Services" className="flex flex-wrap gap-2">
        {[{ key: "ALL", label: "All", count: tabs.reduce((n, t) => n + t.count, 0) }, ...tabs.map(({ key, label, count }) => ({ key, label, count }))].map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active === t.key}
            onClick={() => setActive(t.key)}
            className={clsx(
              "tap-scale rounded-pill px-4 py-2 text-[13px] font-semibold transition-colors",
              active === t.key ? "bg-accent text-white shadow-card" : "bg-surface text-ink-muted hover:text-ink"
            )}
          >
            {t.label} <span className="opacity-70">· {t.count}</span>
          </button>
        ))}
      </div>
      {shown.map((t) => (
        <section key={t.key} className="flex flex-col gap-3">
          {active === "ALL" ? (
            <h2 className="font-display text-[16px] font-semibold">
              {t.label} <span className="text-[13px] font-normal text-ink-muted">· {t.count}</span>
            </h2>
          ) : null}
          {t.content}
        </section>
      ))}
    </div>
  );
}
