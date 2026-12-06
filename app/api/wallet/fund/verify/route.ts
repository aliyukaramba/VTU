import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments } from "@/lib/db/schema";
import { requireSession } from "@/lib/auth/session";

/**
 * Returns the stored status of one of the signed-in user's funding payments.
 * No gateway is connected, so status can only change through a future integration.
 */
export async function GET(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const reference = new URL(req.url).searchParams.get("reference");
  if (!reference) {
    return NextResponse.json({ error: "We couldn't find that payment. Please check your wallet history." }, { status: 400 });
  }

  const payment = await db.query.payments.findFirst({
    where: and(
      eq(payments.userId, session.user.id),
      or(eq(payments.providerReference, reference), eq(payments.internalReference, reference))
    ),
  });
  if (!payment) {
    return NextResponse.json({ error: "We couldn't find that payment. Please check your wallet history." }, { status: 404 });
  }

  return NextResponse.json({ status: payment.status, amountKobo: payment.amountKobo });
}
