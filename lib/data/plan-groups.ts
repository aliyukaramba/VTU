export const PLAN_GROUPS = ["daily", "weekly", "monthly"] as const;
export type PlanGroup = (typeof PLAN_GROUPS)[number];

export const PLAN_GROUP_LABEL: Record<PlanGroup, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly" };

/**
 * Groups a plan by its validity text ("1 Day", "7 Days", "30 Days"...).
 * Up to 3 days is daily, up to 14 days is weekly, anything longer is monthly.
 * Returns null when no number of days can be read, so the plan stays visible under "all".
 */
export function planGroup(validity: string): PlanGroup | null {
  const match = /(\d+)/.exec(validity);
  if (!match) return null;
  const days = Number(match[1]);
  if (days <= 3) return "daily";
  if (days <= 14) return "weekly";
  return "monthly";
}
