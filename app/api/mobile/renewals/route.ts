import { NextResponse } from "next/server";
import { userRoute } from "@/lib/http/user-route";
import { latestRenewablesForUser } from "@/lib/renewals/reminders";

export const dynamic = "force-dynamic";

/** The user's latest electricity and cable purchases, one per meter or smartcard, for "Buy again". */
export const GET = userRoute(async (_req, session) => {
  const items = await latestRenewablesForUser(session.user.id);
  return NextResponse.json({
    data: items.map((r) => ({
      kind: r.kind,
      reference: r.reference,
      lastPurchasedAt: r.lastPurchasedAt.toISOString(),
      lastAmountKobo: r.lastAmountKobo,
      details: r.details,
    })),
  });
});
