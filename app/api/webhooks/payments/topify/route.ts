import { NextResponse } from "next/server";
import { TopifyProvider } from "@/lib/payments/topify/provider";
import { processVerifiedPaymentWebhook } from "@/lib/payments/service";

/**
 * Topify webhook. Read the RAW body: the signature is computed over the exact
 * bytes received, so req.json() would break verification.
 *
 * The event is only a trigger. settlePaymentByReference re-verifies the payment
 * with Topify before crediting anything.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-topify-signature");

  const verification = new TopifyProvider().verifyWebhookSignature(rawBody, signature);
  if (!verification.valid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = verification.event as { event?: string; data?: { reference?: string } } | null;
  const providerReference = event?.data?.reference;
  if (!event?.event || !providerReference) {
    return NextResponse.json({ error: "Malformed webhook payload" }, { status: 400 });
  }

  try {
    const result = await processVerifiedPaymentWebhook({
      provider: "TOPIFY",
      providerReference,
      // Topify sends no event id in the docs, so event name + reference identifies a delivery.
      providerEventId: `${event.event}:${providerReference}`,
      rawPayload: event as Record<string, unknown>,
    });
    return NextResponse.json({ received: true, ...result });
  } catch (err) {
    console.error("[topify-webhook] processing failed", err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
