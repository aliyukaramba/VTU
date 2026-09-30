import { NextResponse } from "next/server";
import { inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { giveaways } from "@/lib/db/schema";
import { processGiveawayBatch } from "@/lib/giveaway/process";
import { recoverStaleProcessingGiveawayRecipients } from "@/lib/reconciliation/stale";

export const dynamic = "force-dynamic";

export const maxDuration = 60; // standalone entry point for an external scheduler — see app/api/internal/cron/frequent for the Vercel-native default

/**
 * Safety net alongside the client-driven polling in
 * app/api/giveaways/[id]/process — if a user closes the tab mid-
 * Giveaway, this cron (run every minute or so via vercel.json `crons`)
 * makes sure recipients still get processed instead of sitting in
 * PENDING forever. Protected by CRON_SECRET, same as reconcile-data.
 */
export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const expected = process.env.CRON_SECRET;
  if (!expected || authHeader !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const recovered = await recoverStaleProcessingGiveawayRecipients();

  const inFlight = await db
    .select({ id: giveaways.id })
    .from(giveaways)
    .where(inArray(giveaways.status, ["FUNDS_RESERVED", "PROCESSING"]))
    .limit(100);

  const results = [];
  for (const { id } of inFlight) {
    try {
      results.push(await processGiveawayBatch(id));
    } catch (err) {
      console.error(`[cron:process-giveaways] failed for ${id}`, err);
      results.push({ giveawayId: id, error: true });
    }
  }

  return NextResponse.json({ processed: results.length, results, staleRecovered: recovered.recovered });
}
