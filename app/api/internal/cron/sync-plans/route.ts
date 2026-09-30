import { NextResponse } from "next/server";
import { syncDataPlans } from "@/lib/providers/sync";

export const dynamic = "force-dynamic";

export const maxDuration = 60; // standalone entry point for an external scheduler — see app/api/internal/cron/frequent for the Vercel-native default

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const expected = process.env.CRON_SECRET;
  if (!expected || authHeader !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json(await syncDataPlans());
  } catch (err) {
    console.error("[cron:sync-plans] failed", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Sync failed" }, { status: 502 });
  }
}
