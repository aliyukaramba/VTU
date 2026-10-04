import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";

/**
 * How many times has `action` been logged against `entityId` since `since`?
 * The audit log is shared by every server instance, so it makes a reliable
 * counter for lockouts ("5 wrong codes in 15 minutes") without a new table.
 */
export async function countRecentAudit(params: { action: string; entityId: string; since: Date }): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(auditLogs)
    .where(and(eq(auditLogs.action, params.action), eq(auditLogs.entityId, params.entityId), gte(auditLogs.createdAt, params.since)));
  return row?.n ?? 0;
}
