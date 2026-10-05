import { NextResponse } from "next/server";
import { and, count, eq, isNull } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

/** Unread notification count for the signed-in user; polled by the top-bar bell. */
export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  try {
    const [row] = await db
      .select({ n: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, session.user.id), isNull(notifications.readAt)));
    return NextResponse.json({ unread: Number(row?.n ?? 0) }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[notifications] unread-count failed", err);
    return NextResponse.json({ error: "Couldn't load notifications." }, { status: 500 });
  }
}
