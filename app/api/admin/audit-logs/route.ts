import { NextResponse } from "next/server";
import { and, desc, eq, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

export const GET = withAdminAuth("VIEW_AUDIT_LOGS", async (req) => {
  const url = new URL(req.url);
  const entity = url.searchParams.get("entity");
  const entityId = url.searchParams.get("entityId");
  const cursor = url.searchParams.get("cursor");

  const conditions = [
    entity ? eq(auditLogs.entity, entity) : undefined,
    entityId ? eq(auditLogs.entityId, entityId) : undefined,
    cursor ? lt(auditLogs.createdAt, new Date(cursor)) : undefined,
  ].filter(Boolean);

  const rows = await db
    .select()
    .from(auditLogs)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(auditLogs.createdAt))
    .limit(PAGE_SIZE);

  return NextResponse.json({ data: rows, nextCursor: rows.length === PAGE_SIZE ? rows[rows.length - 1]?.createdAt : null });
});
