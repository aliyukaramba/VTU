import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/session";
import { getOpenFunding } from "@/lib/payments/service";

export const dynamic = "force-dynamic";

/** The customer's unfinished top-up, if there is one they can reopen. */
export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }
  const pending = await getOpenFunding(session.user.id);
  return NextResponse.json({ pending }, { headers: { "Cache-Control": "no-store" } });
}
