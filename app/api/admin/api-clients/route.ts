import { NextResponse } from "next/server";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { listApiClients } from "@/lib/admin/api-clients";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("MANAGE_API_CLIENTS", async () => {
  return NextResponse.json({ data: await listApiClients() });
});
