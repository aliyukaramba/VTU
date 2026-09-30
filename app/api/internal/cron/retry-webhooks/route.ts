import { NextResponse } from "next/server";
import { retryFailedDeliveries } from "@/lib/webhooks/dispatch";

export const dynamic = "force-dynamic";

export const maxDuration = 60; // standalone entry point for an external scheduler — see app/api/internal/cron/frequent for the Vercel-native default

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const expected = process.env.CRON_SECRET;
  if (!expected || authHeader !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await retryFailedDeliveries();
  return NextResponse.json(result);
}
