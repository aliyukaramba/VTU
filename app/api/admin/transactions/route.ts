import { NextResponse } from "next/server";
import { and, desc, eq, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

export const GET = withAdminAuth("VIEW_ALL_TRANSACTIONS", async (req) => {
  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const type = url.searchParams.get("type");
  const cursor = url.searchParams.get("cursor"); // last-seen createdAt, ISO string

  const conditions = [
    status ? eq(transactions.status, status as (typeof transactions.$inferSelect)["status"]) : undefined,
    type ? eq(transactions.type, type as (typeof transactions.$inferSelect)["type"]) : undefined,
    cursor ? lt(transactions.createdAt, new Date(cursor)) : undefined,
  ].filter(Boolean);

  const rows = await db
    .select()
    .from(transactions)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(transactions.createdAt))
    .limit(PAGE_SIZE);

  return NextResponse.json({
    data: rows,
    nextCursor: rows.length === PAGE_SIZE ? rows[rows.length - 1]?.createdAt : null,
  });
});
