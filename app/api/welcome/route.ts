import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { scLedger, users } from "@/lib/db/schema";
import { userRoute } from "@/lib/http/user-route";
import { getSettings } from "@/lib/settings/service";

export const dynamic = "force-dynamic";

/** How long after signup the welcome popup is still shown. Older accounts never see it. */
const POPUP_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * What the welcome popup needs: the admin's text, whether this account is new
 * enough to see it, and the SC bonus amount (0 when the bonus is off).
 * The apps remember on their own device that the popup was dismissed.
 */
export const GET = userRoute(async (_req, session) => {
  const [settings, user] = await Promise.all([
    getSettings(),
    db.query.users.findFirst({ where: eq(users.id, session.user.id), columns: { id: true, createdAt: true } }),
  ]);
  const w = settings.welcome;
  const isRecent = !!user && Date.now() - new Date(user.createdAt).getTime() < POPUP_WINDOW_MS;
  if (!w.popupEnabled || !isRecent) return NextResponse.json({ id: session.user.id, popup: null });

  // Only show the bonus line if this account really received it (the bonus may have been switched on after signup).
  const [grant] = await db
    .select({ id: scLedger.id })
    .from(scLedger)
    .where(eq(scLedger.reference, `welcome-bonus:${session.user.id}`))
    .limit(1);

  return NextResponse.json({
    id: session.user.id,
    popup: { title: w.popupTitle, message: w.popupMessage, bonusSc: grant ? w.bonusSc : 0 },
  });
}, "welcome");
