import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";

export interface AuditLogInput {
  actor: string; // "ADMIN:<userId>" | "USER:<userId>" | "SYSTEM" | "API:<apiClientId>"
  action: string;
  entity: string;
  entityId: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Fire-and-forget from the caller's perspective, but never silently
 * swallowed: a failure here is logged loudly because a missing audit
 * trail on a financial action is itself an incident. This never throws
 * back into the caller's request path — auditing must not be able to
 * block or roll back the underlying operation.
 */
export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actor: input.actor,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      metadata: input.metadata,
    });
  } catch (err) {
    console.error("[audit] failed to record audit log", { input, err });
  }
}
