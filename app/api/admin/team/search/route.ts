import { NextResponse } from "next/server";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { searchUsersForTeam } from "@/lib/admin/team";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("MANAGE_ADMINS", async (req) => {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return NextResponse.json({ data: await searchUsersForTeam(q) });
});
