import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiLiveApplications, businesses } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { notifyUser } from "@/lib/notifications/service";

export const dynamic = "force-dynamic";

const schema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  note: z.string().trim().min(3, "Add a short note for the business").max(500),
});

/** Approves or rejects a live-access application. Only a PENDING application can be decided. */
export const POST = withAdminAuth<{ id: string }>("MANAGE_API_CLIENTS", async (req, session, { params }) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 422 });

  const application = await db.query.apiLiveApplications.findFirst({ where: eq(apiLiveApplications.id, params.id) });
  if (!application) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  if (application.status !== "PENDING") {
    return NextResponse.json({ error: `This application is already ${application.status.toLowerCase()}.` }, { status: 409 });
  }

  const approved = parsed.data.decision === "APPROVE";
  const nextStatus = approved ? "APPROVED" : "REJECTED";

  const [moved] = await db
    .update(apiLiveApplications)
    .set({
      status: nextStatus,
      reviewedByUserId: session.user.id,
      reviewNote: parsed.data.note,
      reviewedAt: new Date(),
    })
    .where(and(eq(apiLiveApplications.id, params.id), eq(apiLiveApplications.status, "PENDING")))
    .returning({ id: apiLiveApplications.id });
  if (!moved) return NextResponse.json({ error: "Another admin decided this application first. Refresh the page." }, { status: 409 });

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: approved ? "API_LIVE_ACCESS_APPROVED" : "API_LIVE_ACCESS_REJECTED",
    entity: "business",
    entityId: application.businessId,
    metadata: { applicationId: application.id, note: parsed.data.note },
  });

  const business = await db.query.businesses.findFirst({ where: eq(businesses.id, application.businessId) });
  if (business) {
    await notifyUser(
      business.ownerUserId,
      approved ? "Live API access approved" : "Live API access not approved",
      approved
        ? `${business.name} can now create live API keys on the Developer API page.`
        : `${business.name}'s live API application was not approved. ${parsed.data.note}`,
      { businessId: business.id }
    ).catch(() => {});
  }

  return NextResponse.json({ status: nextStatus });
});
