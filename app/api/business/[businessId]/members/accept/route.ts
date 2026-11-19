import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { businessMembers } from "@/lib/db/schema";
import { recordAuditLog } from "@/lib/security/audit";

/**
 * The invitee accepts their own pending membership. Deliberately not
 * behind requireBusinessPermission: a pending member has no
 * permissions yet (userHasBusinessPermission requires acceptedAt), and
 * the only thing this route can do is flip THEIR OWN row's acceptedAt.
 */
export async function POST(_req: Request, props: { params: Promise<{ businessId: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const [updated] = await db
    .update(businessMembers)
    .set({ acceptedAt: new Date() })
    .where(
      and(
        eq(businessMembers.businessId, params.businessId),
        eq(businessMembers.userId, session.user.id),
        isNull(businessMembers.acceptedAt)
      )
    )
    .returning({ id: businessMembers.id });

  if (!updated) {
    return NextResponse.json({ error: "There's no pending invitation for you here." }, { status: 404 });
  }

  await recordAuditLog({
    actor: `USER:${session.user.id}`,
    action: "TEAM_INVITE_ACCEPTED",
    entity: "business",
    entityId: params.businessId,
  });

  return NextResponse.json({ accepted: true });
}
