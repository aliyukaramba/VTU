import { NextResponse } from "next/server";
import { reconcilePendingDataTransactions } from "@/lib/reconciliation/data";
import { promoteStaleProcessingTransactions } from "@/lib/reconciliation/stale";

export const dynamic = "force-dynamic";

export const maxDuration = 60; // standalone entry point for an external scheduler — see app/api/internal/cron/frequent for the Vercel-native default

/**
 * NOT called by vercel.json directly — Vercel's native cron path is
 * app/api/internal/cron/frequent, which calls the same underlying
 * function. This route stays available as a standalone entry point for
 * anyone using an external scheduler instead (see README "Cron"),
 * where finer-grained control over this one job's cadence matters more
 * than staying inside Vercel's own job-count/frequency limits.
 * Protected by CRON_SECRET either way.
 */
export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const expected = process.env.CRON_SECRET;

  if (!expected || authHeader !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stale = await promoteStaleProcessingTransactions();
  const result = await reconcilePendingDataTransactions();
  return NextResponse.json({ ...result, stalePromoted: stale.promoted });
}
