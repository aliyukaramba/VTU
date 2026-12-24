import { NextResponse } from "next/server";
import { asc, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { promotionEvents, promotions } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { promotionInput } from "@/lib/promotions/schema";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

/** Every promo card, enabled or not, with how many times it was shown and tapped. */
export const GET = withAdminAuth("SEND_ANNOUNCEMENTS", async () => {
  const [rows, totals] = await Promise.all([
    db.query.promotions.findMany({ orderBy: [asc(promotions.sortOrder), asc(promotions.createdAt)] }),
    db
      .select({
        promotionId: promotionEvents.promotionId,
        views: sql<number>`count(*) filter (where ${promotionEvents.type} = 'VIEW')::int`,
        clicks: sql<number>`count(*) filter (where ${promotionEvents.type} = 'CLICK')::int`,
      })
      .from(promotionEvents)
      .groupBy(promotionEvents.promotionId),
  ]);
  const byId = new Map(totals.map((t) => [t.promotionId, t]));
  return NextResponse.json({
    data: rows.map((r) => ({ ...r, views: byId.get(r.id)?.views ?? 0, clicks: byId.get(r.id)?.clicks ?? 0 })),
  });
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
