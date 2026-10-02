import { NextResponse } from "next/server";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { getProviderOverview } from "@/lib/admin/providers";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("MANAGE_PROVIDERS", async () => {
  return NextResponse.json({ data: await getProviderOverview() });
});
