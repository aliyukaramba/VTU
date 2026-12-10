import type { DataPlan } from "@/lib/providers/types";

/**
 * Boltnet has no documented plan-list endpoint, so its data plans are listed here by hand. "Sync plans"
 * (Admin → Pricing) reads this list and refuses an empty one. Add one entry per plan you sell.
 *
 * Plan IDs from Boltnet's docs (the docs' sample table does not say which network each plan belongs to,
 * so set `network` yourself from Boltnet's dashboard before syncing):
 *
 *   id 2  110MB Daily Plan          110 MB, 1 day     ₦100
 *   id 4  500MB Daily Plan          500 MB, 1 day     ₦350
 *   id 5  1GB+1.5mins Daily Plan    1024 MB, 1 day    ₦500
 *   id 6  750MB+1hr (YT/IG/TT)      750 MB, 2 days    ₦450
 *   id 7  1.5GB 2-Day Plan          1.5 GB, 2 days    ₦600
 *
 * Example entry:
 *   { providerPlanId: "2", network: "MTN", name: "110MB Daily Plan", capacity: "110MB", validity: "1 day", providerCostKobo: 10000 },
 */
export const BOLTNET_DATA_PLANS: DataPlan[] = [];
