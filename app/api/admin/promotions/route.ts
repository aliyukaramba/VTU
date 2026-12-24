import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { promotions } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { promotionInput } from "@/lib/promotions/schema";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

/** Every promo card, enabled or not. */
export const GET = withAdminAuth("SEND_ANNOUNCEMENTS", async () => {
  const rows = await db.query.promotions.findMany({ orderBy: [asc(promotions.sortOrder), asc(promotions.createdAt)] });
  return NextResponse.json({ data: rows });
});

export const POST = withAdminAuth("SEND_ANNOUNCEMENTS", async (req, session) => {
  const parsed = promotionInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the promotion." }, { status: 422 });
  }

  const [row] = await db.insert(promotions).values(parsed.data).returning();
  if (!row) return NextResponse.json({ error: "We couldn't save this promotion. Please try again." }, { status: 500 });

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "PROMOTION_CREATED",
    entity: "promotion",
    entityId: row.id,
    metadata: { title: row.title },
  });
  return NextResponse.json(row, { status: 201 });
});
