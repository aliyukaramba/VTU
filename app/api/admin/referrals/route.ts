import { NextResponse } from "next/server";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { adminListReferrals } from "@/lib/referrals/service";

export const dynamic = "force-dynamic";

/** Recent referrals, newest first, with both parties' emails. */
export const GET = withAdminAuth("MANAGE_USERS", async () => {
  return NextResponse.json({ data: await adminListReferrals() });
});
