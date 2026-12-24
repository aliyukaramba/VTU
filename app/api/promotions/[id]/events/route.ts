import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { promotionEvents, promotions } from "@/lib/db/schema";
import { requireSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const body = z.object({ type: z.enum(["VIEW", "CLICK"]) });

/** The app reports a card being shown ("VIEW") or tapped ("CLICK"). Counted for the admin Promotions page. */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Unknown event." }, { status: 422 });

  const promo = await db.query.promotions.findFirst({ where: eq(promotions.id, params.id) });
  if (!promo) return NextResponse.json({ error: "That promotion no longer exists." }, { status: 404 });

  await db.insert(promotionEvents).values({ promotionId: promo.id, userId: session.user.id, type: parsed.data.type });
  return NextResponse.json({ ok: true }, { status: 201 });
}
