import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments } from "@/lib/db/schema";
import { requireSession } from "@/lib/auth/session";
import { settlePaymentByReference } from "@/lib/payments/service";
import { checkRateLimit } from "@/lib/rate-limit/limiter";

export const dynamic = "force-dynamic";

/**
 * Called by /wallet/fund/callback after the customer returns from the
 * gateway. It never trusts the browser: the reference is only used to
 * look up OUR payment row (scoped to the signed-in user), and the
 * outcome comes from re-verifying with the gateway server-side.
 */
export async function GET(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const rate = await checkRateLimit(`wallet-fund-verify:${session.user.id}`, 30, 60);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Please wait a moment before checking again." }, { status: 429 });
  }

  const url = new URL(req.url);
  // Paystack appends ?reference=...&trxref=...; Flutterwave uses tx_ref.
  const reference = url.searchParams.get("reference") ?? url.searchParams.get("trxref") ?? url.searchParams.get("tx_ref");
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

  if (payment.provider !== "PAYSTACK" && payment.provider !== "FLUTTERWAVE") {
    return NextResponse.json({ status: "PENDING", amountKobo: payment.amountKobo });
  }

  try {
    const result = await settlePaymentByReference(payment.provider, payment.providerReference);
    return NextResponse.json({ status: result.status, amountKobo: payment.amountKobo });
  } catch (err) {
    console.error("[wallet-fund-verify] failed", err);
    // The webhook may still credit this payment, so report "pending" rather than "failed".
    return NextResponse.json({ status: "PENDING", amountKobo: payment.amountKobo });
  }
}
