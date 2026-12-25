import { NextResponse } from "next/server";
import { userRoute } from "@/lib/http/user-route";
import { spendingSummary } from "@/lib/spending/summary";

export const dynamic = "force-dynamic";

/** Monthly spending for the last six months, and this month's breakdown by service. */
export const GET = userRoute(async (_req, session) => {
  const summary = await spendingSummary(session.user.id);
  return NextResponse.json({ data: summary });
});
