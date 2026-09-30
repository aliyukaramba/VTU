import { NextResponse } from "next/server";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { syncDataPlans } from "@/lib/providers/sync";

export const maxDuration = 60;

/** Manual trigger for the plan sync — needed on first setup, before the hourly cron has ever run. */
export const POST = withAdminAuth("MANAGE_PROVIDERS", async () => {
  try {
    return NextResponse.json(await syncDataPlans());
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Sync failed" }, { status: 502 });
  }
});
