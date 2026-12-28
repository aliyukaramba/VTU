"use client";

import { useState, type ReactNode } from "react";

export type PricingTab = { key: string; label: string; count: number; content: ReactNode };

/** A dropdown to choose which service's plans to show on the admin pricing page. */
export function PricingServiceTabs({ tabs }: { tabs: PricingTab[] }) {
  const [active, setActive] = useState<string>("ALL");
  const total = tabs.reduce((n, t) => n + t.count, 0);
  const shown = active === "ALL" ? tabs : tabs.filter((t) => t.key === active);

  return (
    <div className="flex flex-col gap-6">
      <label className="flex max-w-xs flex-col gap-1.5 text-[12px] font-semibold text-ink-muted">
        Service
        <select
          value={active}
          onChange={(e) => setActive(e.target.value)}
          className="rounded-tile border border-border bg-surface px-3 py-2.5 text-[14px] font-medium text-ink"
        >
          <option value="ALL">All services · {total}</option>
          {tabs.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label} · {t.count}
            </option>
          ))}
        </select>
      </label>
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
