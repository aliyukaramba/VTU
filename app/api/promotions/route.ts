import { NextResponse } from "next/server";
import { and, asc, eq, gt, isNull, lte, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { promotions } from "@/lib/db/schema";
import { requireSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** Enabled promo cards for the mobile home slider, in the order admins set. */
export async function GET() {
  try {
    await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const now = new Date();
  const rows = await db.query.promotions.findMany({
    where: and(
      eq(promotions.enabled, true),
      or(isNull(promotions.startsAt), lte(promotions.startsAt, now)),
      or(isNull(promotions.endsAt), gt(promotions.endsAt, now))
    ),
    orderBy: [asc(promotions.sortOrder), asc(promotions.createdAt)],
  });

  return NextResponse.json({
    data: rows.map((r) => ({ id: r.id, title: r.title, body: r.body, imageUrl: r.imageUrl, actionType: r.actionType, actionTarget: r.actionTarget, createdAt: r.createdAt.toISOString() })),
  });
}
