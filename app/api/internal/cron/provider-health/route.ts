import { NextResponse } from "next/server";
import { runProviderHealthChecks, pruneHealthLogs } from "@/lib/providers/health";

export const dynamic = "force-dynamic";

export const maxDuration = 60; // standalone entry point for an external scheduler — see app/api/internal/cron/frequent for the Vercel-native default

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const expected = process.env.CRON_SECRET;
  if (!expected || authHeader !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results = await runProviderHealthChecks();
  await pruneHealthLogs();
  return NextResponse.json({ results });
}
