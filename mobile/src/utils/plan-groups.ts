// Copy of lib/data/plan-groups.ts (the mobile app cannot import from the web project). Keep the two in sync.
export const PLAN_GROUPS = ["daily", "two-days", "weekly", "two-weeks", "monthly"] as const;
export type PlanGroup = (typeof PLAN_GROUPS)[number];
export type GroupKey = PlanGroup | "other";

export const GROUP_ORDER: GroupKey[] = [...PLAN_GROUPS, "other"];

export const PLAN_GROUP_LABEL: Record<GroupKey, string> = {
  daily: "Daily",
  "two-days": "2 Days",
  weekly: "Weekly",
  "two-weeks": "2 Weeks",
  monthly: "Monthly",
  other: "Other",
};

/**
 * Groups a plan by its validity text ("1 Day", "7 Days", "30 Days"...).
 * 1 day is Daily, 2 to 3 days is 2 Days, 4 to 7 days is Weekly, 8 to 14 days is 2 Weeks,
 * and 15 days or more is Monthly. Returns null when no number of days can be read.
 */
export function planGroup(validity: string | null | undefined): PlanGroup | null {
  const match = /(\d+)/.exec(validity ?? "");
  if (!match) return null;
  const days = Number(match[1]);
  if (days <= 1) return "daily";
  if (days <= 3) return "two-days";
  if (days <= 7) return "weekly";
  if (days <= 14) return "two-weeks";
  return "monthly";
}

/** Plans that cannot be read by duration go under "Other" so they are never hidden. */
export function groupOf(validity: string | null | undefined): GroupKey {
  return planGroup(validity) ?? "other";
}

export type PlanKind = "gifting" | "share";
export const PLAN_KIND_ORDER: PlanKind[] = ["gifting", "share"];
export const PLAN_KIND_LABEL: Record<PlanKind, string> = { gifting: "Direct Gifting", share: "Data Share" };

// Data Share plans are named "Data Share …" by the Boltnet catalogue (lib/providers/boltnet/plans.ts).
export function planKind(name: string): PlanKind {
  return name.startsWith("Data Share") ? "share" : "gifting";
}
