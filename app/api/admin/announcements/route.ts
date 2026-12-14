import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { broadcastAnnouncement } from "@/lib/notifications/broadcast";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(80, "Keep the title under 80 characters."),
  body: z.string().trim().min(1, "Write a message.").max(500, "Keep the message under 500 characters."),
});

/** Super admins only (SEND_ANNOUNCEMENTS). Every send is written to the audit log. */
export const POST = withAdminAuth("SEND_ANNOUNCEMENTS", async (req, session) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the announcement.", details: parsed.error.flatten() }, { status: 422 });
  }

  const result = await broadcastAnnouncement(parsed.data);

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "ANNOUNCEMENT_SENT",
    entity: "announcement",
    entityId: randomUUID(),
    metadata: { title: parsed.data.title, recipients: result.recipients, devices: result.devices },
  });

  return NextResponse.json(result);
});
