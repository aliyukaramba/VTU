import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { db } from "@/lib/db";
import { scheduledNotifications } from "@/lib/db/schema";
import { lagosNow, parseSendAt } from "@/lib/notifications/scheduled";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(80, "Keep the title under 80 characters."),
  body: z.string().trim().min(1, "Write a message.").max(500, "Keep the message under 500 characters."),
  sendAt: z.string().trim().min(1, "Choose a time."),
});

/** Lists scheduled announcements. Super admins only (SEND_ANNOUNCEMENTS). */
export const GET = withAdminAuth("SEND_ANNOUNCEMENTS", async () => {
  const rows = await db.select().from(scheduledNotifications).orderBy(desc(scheduledNotifications.createdAt));
  return NextResponse.json({ items: rows });
});

/** Creates a daily announcement. Times are Lagos time. */
export const POST = withAdminAuth("SEND_ANNOUNCEMENTS", async (req, session) => {
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the details.", details: parsed.error.flatten() }, { status: 422 });
  }
  const sendAt = parseSendAt(parsed.data.sendAt);
  if (!sendAt) return NextResponse.json({ error: "Use a 24-hour time such as 08:30." }, { status: 422 });

  // If today's time has already passed, start tomorrow so it does not fire immediately.
  const today = lagosNow();
  const [row] = await db
    .insert(scheduledNotifications)
    .values({
      title: parsed.data.title,
      body: parsed.data.body,
      sendAt,
      enabled: true,
      lastSentOn: today.time >= sendAt ? today.date : null,
      createdByUserId: session.user.id,
    })
    .returning();

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "SCHEDULED_ANNOUNCEMENT_CREATED",
    entity: "scheduled_notification",
    entityId: row?.id ?? randomUUID(),
    metadata: { title: parsed.data.title, sendAt },
  });

  return NextResponse.json({ item: row }, { status: 201 });
});
