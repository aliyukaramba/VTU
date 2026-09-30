import { NextResponse } from "next/server";
import { FlutterwaveProvider } from "@/lib/payments/flutterwave/provider";
import { processVerifiedPaymentWebhook } from "@/lib/payments/service";

/**
 * Mirrors app/api/webhooks/payments/paystack/route.ts. Flutterwave's
 * signature header is `verif-hash` (see FlutterwaveProvider's doc
 * comment for the caveat on how weak that scheme is vs Paystack's HMAC).
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("verif-hash");

  const provider = new FlutterwaveProvider();
  const verification = provider.verifyWebhookSignature(rawBody, signature);

  if (!verification.valid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = verification.event as {
    data?: { tx_ref?: string; id?: number | string };
  } | null;

  const providerReference = event?.data?.tx_ref;
  if (!providerReference) {
    return NextResponse.json({ error: "Malformed webhook payload" }, { status: 400 });
  }

  try {
    const result = await processVerifiedPaymentWebhook({
      provider: "FLUTTERWAVE",
      providerReference,
      providerEventId: event?.data?.id != null ? String(event.data.id) : null,
      rawPayload: event as Record<string, unknown>,
    });
    return NextResponse.json({ received: true, ...result });
  } catch (err) {
    console.error("[flutterwave-webhook] processing failed", err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
