import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { handleBoltnetWebhook, tokenMatches } from "@/lib/providers/boltnet/webhook";

/**
 * POST /api/webhooks/boltnet
 * Boltnet sends the secret in the X-Boltnet-Token header (never in the URL, so it stays out of logs).
 * The token is checked before the body is read. See lib/providers/boltnet/webhook.ts for why the body
 * itself is never trusted.
 */
export async function POST(req: Request) {
  const token = req.headers.get("x-boltnet-token");
  if (!tokenMatches(token, env.BOLTNET_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const payload = await req.json().catch(() => null);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const outcome = await handleBoltnetWebhook(payload as Record<string, unknown>);
    const { status, ...body } = outcome;
    return NextResponse.json(body, { status });
  } catch (err) {
    // Nothing is settled on an error path, so Boltnet retrying this request is safe.
    console.error("[boltnet-webhook] failed", err);
    return NextResponse.json({ error: "Could not check this purchase. Please retry." }, { status: 500 });
  }
}
