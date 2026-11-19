import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { requireBusinessPermission, BUSINESS_PERMISSIONS, ForbiddenError } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { businessMembers, users } from "@/lib/db/schema";
import { recordAuditLog } from "@/lib/security/audit";
import { notifyUser } from "@/lib/notifications/service";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, props: { params: Promise<{ businessId: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
    await requireBusinessPermission(session.user.id, params.businessId, BUSINESS_PERMISSIONS.MANAGE_TEAM);
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const rows = await db
    .select({
      id: businessMembers.id,
      role: businessMembers.role,
      acceptedAt: businessMembers.acceptedAt,
      email: users.email,
    })
    .from(businessMembers)
    .innerJoin(users, eq(users.id, businessMembers.userId))
    .where(eq(businessMembers.businessId, params.businessId));

  return NextResponse.json({ data: rows });
}

const inviteSchema = z.object({
  email: z.string().email(),
  // OWNER is deliberately excluded: ownership is set at business creation, not by invite.
  role: z.enum(["ADMIN", "FINANCE", "DEVELOPER", "STAFF", "VIEWER"]),
});

export async function POST(req: Request, props: { params: Promise<{ businessId: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
    await requireBusinessPermission(session.user.id, params.businessId, BUSINESS_PERMISSIONS.MANAGE_TEAM);
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }

  const invitee = await db.query.users.findFirst({ where: eq(users.email, parsed.data.email.trim().toLowerCase()) });
  if (!invitee) {
    return NextResponse.json({ error: "We couldn't find an account with that email. They need to sign up first." }, { status: 404 });
  }

  const existing = await db.query.businessMembers.findFirst({
    where: and(eq(businessMembers.businessId, params.businessId), eq(businessMembers.userId, invitee.id)),
  });
  if (existing) {
    return NextResponse.json({ error: "That person is already on the team or has a pending invite." }, { status: 409 });
  }

  const [member] = await db
    .insert(businessMembers)
    .values({
      businessId: params.businessId,
      userId: invitee.id,
      role: parsed.data.role,
      invitedByUserId: session.user.id,
    })
    .returning();

  await notifyUser(invitee.id, "Team invitation", "You've been invited to join a business team. Accept it from Business mode.", {
    businessId: params.businessId,
  });

  await recordAuditLog({
    actor: `USER:${session.user.id}`,
    action: "TEAM_MEMBER_INVITED",
    entity: "business",
    entityId: params.businessId,
    metadata: { role: parsed.data.role, inviteeUserId: invitee.id },
  });

  return NextResponse.json(member, { status: 201 });
}
