export const PLAN_GROUPS = ["daily", "two-days", "weekly", "two-weeks", "monthly"] as const;
export type PlanGroup = (typeof PLAN_GROUPS)[number];

export const PLAN_GROUP_LABEL: Record<PlanGroup, string> = {
  daily: "Daily",
  "two-days": "2 Days",
  weekly: "Weekly",
  "two-weeks": "2 Weeks",
  monthly: "Monthly",
};

/**
 * Groups a plan by its validity text ("1 Day", "7 Days", "30 Days"...).
 * 1 day is Daily, 2 to 3 days is 2 Days, 4 to 7 days is Weekly, 8 to 14 days is 2 Weeks,
 * and 15 days or more is Monthly. Returns null when no number of days can be read,
 * so the plan stays visible under "All".
 */
export function planGroup(validity: string): PlanGroup | null {
  const match = /(\d+)/.exec(validity);
  if (!match) return null;
  const days = Number(match[1]);
  if (days <= 1) return "daily";
  if (days <= 3) return "two-days";
  if (days <= 7) return "weekly";
  if (days <= 14) return "two-weeks";
  return "monthly";
}
