import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { promotions } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { promotionInput } from "@/lib/promotions/schema";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

type Params = { id: string };

/** Replaces a promo card's fields. The form always sends the whole card. */
export const PATCH = withAdminAuth<Params>("SEND_ANNOUNCEMENTS", async (req, session, { params }) => {
  const parsed = promotionInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the promotion." }, { status: 422 });
  }

  const [row] = await db
    .update(promotions)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(promotions.id, params.id))
    .returning();
  if (!row) return NextResponse.json({ error: "That promotion no longer exists." }, { status: 404 });

  await recordAuditLog({ actor: `ADMIN:${session.user.id}`, action: "PROMOTION_UPDATED", entity: "promotion", entityId: row.id, metadata: { title: row.title, enabled: row.enabled } });
  return NextResponse.json(row);
});

export const DELETE = withAdminAuth<Params>("SEND_ANNOUNCEMENTS", async (_req, session, { params }) => {
  const [row] = await db.delete(promotions).where(eq(promotions.id, params.id)).returning();
  if (!row) return NextResponse.json({ error: "That promotion no longer exists." }, { status: 404 });

  await recordAuditLog({ actor: `ADMIN:${session.user.id}`, action: "PROMOTION_DELETED", entity: "promotion", entityId: row.id, metadata: { title: row.title } });
  return NextResponse.json({ ok: true });
});
