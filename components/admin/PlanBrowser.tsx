"use client";

import { useState, Fragment, type ReactNode } from "react";
import { PlanTabs } from "@/components/data/plan-tabs";
import {
  GROUP_ORDER,
  PLAN_GROUP_LABEL,
  PLAN_KIND_LABEL,
  PLAN_KIND_ORDER,
  type GroupKey,
  type PlanKind,
} from "@/lib/data/plan-groups";

export interface BrowserItem {
  id: string;
  kind: PlanKind;
  group: GroupKey;
  node: ReactNode;
}

/** Shows one plan type and one duration group at a time, so the admin never scrolls past other groups. */
export function PlanBrowser({ items }: { items: BrowserItem[] }) {
  const kinds = PLAN_KIND_ORDER.filter((k) => items.some((i) => i.kind === k));
  const [kind, setKind] = useState<PlanKind>(kinds[0] ?? "gifting");
  const activeKind = kinds.includes(kind) ? kind : (kinds[0] ?? kind);

  const inKind = items.filter((i) => i.kind === activeKind);
  const groups = GROUP_ORDER.filter((g) => inKind.some((i) => i.group === g));
  const [group, setGroup] = useState<GroupKey | null>(null);
  const activeGroup = group && groups.includes(group) ? group : groups[0];
  const shown = inKind.filter((i) => i.group === activeGroup);

  return (
    <div className="flex flex-col gap-4">
      {kinds.length > 1 && (
        <PlanTabs
          label="Plan type"
          variant="segment"
          value={activeKind}
          onChange={setKind}
          options={kinds.map((k) => ({
            value: k,
            label: PLAN_KIND_LABEL[k],
            count: items.filter((i) => i.kind === k).length,
          }))}
        />
      )}

      <PlanTabs
        label="Plan duration"
        value={activeGroup ?? "daily"}
        onChange={setGroup}
        options={groups.map((g) => ({
          value: g,
          label: PLAN_GROUP_LABEL[g],
          count: inKind.filter((i) => i.group === g).length,
        }))}
      />

      <div className="grid gap-3 md:grid-cols-2">
        {shown.map((i) => (
          <Fragment key={i.id}>{i.node}</Fragment>
        ))}
      </div>
    </div>
  );
}
