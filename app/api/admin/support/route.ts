import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { supportTickets } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("VIEW_ALL_TRANSACTIONS", async (req) => {
  const status = new URL(req.url).searchParams.get("status");
  const rows = await db
    .select()
    .from(supportTickets)
    .where(status ? eq(supportTickets.status, status as (typeof supportTickets.$inferSelect)["status"]) : undefined)
    .orderBy(desc(supportTickets.createdAt))
    .limit(100);
  return NextResponse.json({ data: rows });
});
