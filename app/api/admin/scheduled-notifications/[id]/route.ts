import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { db } from "@/lib/db";
import { scheduledNotifications } from "@/lib/db/schema";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

const patchSchema = z.object({ enabled: z.boolean() });

/** Turns a scheduled announcement on or off. */
export const PATCH = withAdminAuth<{ id: string }>("SEND_ANNOUNCEMENTS", async (req, session, { params }) => {
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose on or off." }, { status: 422 });

  const [row] = await db
    .update(scheduledNotifications)
    .set({ enabled: parsed.data.enabled })
    .where(eq(scheduledNotifications.id, params.id))
    .returning();
  if (!row) return NextResponse.json({ error: "Not found." }, { status: 404 });

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: parsed.data.enabled ? "SCHEDULED_ANNOUNCEMENT_ENABLED" : "SCHEDULED_ANNOUNCEMENT_DISABLED",
    entity: "scheduled_notification",
    entityId: params.id,
    metadata: { title: row.title },
  });
  return NextResponse.json({ item: row });
});

/** Deletes a scheduled announcement. */
export const DELETE = withAdminAuth<{ id: string }>("SEND_ANNOUNCEMENTS", async (_req, session, { params }) => {
  const [row] = await db.delete(scheduledNotifications).where(eq(scheduledNotifications.id, params.id)).returning({ title: scheduledNotifications.title });
  if (!row) return NextResponse.json({ error: "Not found." }, { status: 404 });

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "SCHEDULED_ANNOUNCEMENT_DELETED",
    entity: "scheduled_notification",
    entityId: params.id,
    metadata: { title: row.title },
  });
  return NextResponse.json({ ok: true });
});
