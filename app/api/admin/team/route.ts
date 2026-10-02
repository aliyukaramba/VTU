import { NextResponse } from "next/server";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { getRoleCatalog, listAdmins } from "@/lib/admin/team";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("MANAGE_ADMINS", async () => {
  const [admins, roles] = await Promise.all([listAdmins(), getRoleCatalog()]);
  return NextResponse.json({ data: { admins, roles } });
});
