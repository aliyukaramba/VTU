"use client";

import { useState, Fragment, type ReactNode } from "react";
import { PlanTabs } from "@/components/data/plan-tabs";

export interface CableBrowserGroup {
  key: string;
  label: string;
  items: { id: string; node: ReactNode }[];
}

/** Shows one cable provider (DStv, GOtv, StarTimes) at a time, each on its own tab. */
export function CableBrowser({ groups }: { groups: CableBrowserGroup[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const active = groups.find((g) => g.key === picked) ?? groups[0];
  if (!active) return null;

  return (
    <div className="flex flex-col gap-4">
      <PlanTabs
        label="Cable provider"
        variant="segment"
        value={active.key}
        onChange={setPicked}
        options={groups.map((g) => ({ value: g.key, label: g.label, count: g.items.length }))}
      />
      <div className="grid gap-3 md:grid-cols-2">
        {active.items.map((i) => (
          <Fragment key={i.id}>{i.node}</Fragment>
        ))}
      </div>
    </div>
  );
}
