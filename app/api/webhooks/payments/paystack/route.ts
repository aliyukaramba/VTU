import { NextResponse } from "next/server";
import { PaystackProvider } from "@/lib/payments/paystack/provider";
import { processVerifiedPaymentWebhook } from "@/lib/payments/service";

/**
 * Paystack webhook contract: they POST an event, expect a 200 quickly,
 * and retry on non-2xx. We must read the RAW body (not `req.json()`)
 * because signature verification is over the exact bytes received —
 * Next.js's Request.text() gives us that untouched.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature");

  const provider = new PaystackProvider();
  const verification = provider.verifyWebhookSignature(rawBody, signature);

  if (!verification.valid) {
    // Do not process, do not leak *why* it failed to the caller.
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = verification.event as {
    event?: string;
    data?: { reference?: string; id?: number | string };
  } | null;

  const providerReference = event?.data?.reference;
  if (!providerReference) {
    return NextResponse.json({ error: "Malformed webhook payload" }, { status: 400 });
  }

  try {
    const result = await processVerifiedPaymentWebhook({
      provider: "PAYSTACK",
      providerReference,
      providerEventId: event?.data?.id != null ? String(event.data.id) : null,
      rawPayload: event as Record<string, unknown>,
    });

    // Always 200 once we've safely processed (or safely no-op'd) the
    // event — a 4xx/5xx here just makes Paystack retry a webhook we
    // already handled correctly.
    return NextResponse.json({ received: true, ...result });
  } catch (err) {
    console.error("[paystack-webhook] processing failed", err);
    // A genuine processing failure SHOULD cause Paystack to retry.
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
