import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { verifySmartteckSignature } from "@/lib/providers/smartteck/webhook";
import { handleSmartteckEvent, type SmartteckEvent } from "@/lib/providers/smartteck/events";

export const runtime = "nodejs";

/**
 * SmartTeck posts transaction events here. The signature is checked on the raw body before anything
 * is parsed. A 500 makes SmartTeck retry the event, so a failed settlement is not lost.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-webhook-signature");
  const timestamp = req.headers.get("x-webhook-timestamp");

  if (!signature || !timestamp) {
    return NextResponse.json({ error: "Missing webhook signature headers." }, { status: 400 });
  }
  if (!verifySmartteckSignature({ rawBody, timestamp, signature, secret: env.SMARTTECK_WEBHOOK_SECRET })) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let event: SmartteckEvent;
  try {
    event = JSON.parse(rawBody) as SmartteckEvent;
  } catch {
    return NextResponse.json({ error: "Webhook body is not JSON." }, { status: 400 });
  }

  try {
    const result = await handleSmartteckEvent(event);
    return NextResponse.json({ received: true, result });
  } catch (err) {
    console.error("[smartteck-webhook] failed", err);
    return NextResponse.json({ error: "Could not process this event." }, { status: 500 });
  }
}
