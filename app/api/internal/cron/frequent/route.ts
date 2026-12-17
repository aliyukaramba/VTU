import { NextResponse } from "next/server";
import { reconcilePendingDataTransactions } from "@/lib/reconciliation/data";
import { reconcilePendingGiveawayRecipients } from "@/lib/reconciliation/giveaway";
import { promoteStaleProcessingTransactions, recoverStaleProcessingGiveawayRecipients } from "@/lib/reconciliation/stale";
import { retryFailedDeliveries } from "@/lib/webhooks/dispatch";
import { runProviderHealthChecks } from "@/lib/providers/health";
import { db } from "@/lib/db";
import { giveaways } from "@/lib/db/schema";
import { inArray } from "drizzle-orm";
import { processGiveawayBatch } from "@/lib/giveaway/process";
import { runDueScheduledNotifications } from "@/lib/notifications/scheduled";

export const dynamic = "force-dynamic";

/**
 * Everything that needs to run every few minutes, fanned into ONE
 * endpoint. It is triggered every 5 minutes by
 * .github/workflows/cron.yml (or any external scheduler) with
 * `Authorization: Bearer $CRON_SECRET`. It is NOT in vercel.json: the
 * Vercel Hobby plan only allows once-per-day crons and rejects the whole
 * deployment for anything more frequent. On Pro you can move it back into
 * vercel.json's "crons".
 *
 * Each step is independent and already idempotent/safe to interleave
 * (SKIP LOCKED, debounced webhooks, etc.) — one step throwing does not
 * stop the others; failures are collected and returned, not swallowed.
 */
export const maxDuration = 60;

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const expected = process.env.CRON_SECRET;
  if (!expected || authHeader !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  async function step(name: string, fn: () => Promise<unknown>) {
    try {
      results[name] = await fn();
    } catch (err) {
      errors[name] = err instanceof Error ? err.message : "Unknown error";
      console.error(`[cron:frequent] step "${name}" failed`, err);
    }
  }

  await step("staleTransactions", () => promoteStaleProcessingTransactions());
  await step("reconcileData", () => reconcilePendingDataTransactions());
  await step("staleGiveawayRecipients", () => recoverStaleProcessingGiveawayRecipients());

  await step("processGiveaways", async () => {
    const inFlight = await db
      .select({ id: giveaways.id })
      .from(giveaways)
      .where(inArray(giveaways.status, ["FUNDS_RESERVED", "PROCESSING"]))
      .limit(100);
    const batchResults = [];
    for (const { id } of inFlight) {
      try {
        batchResults.push(await processGiveawayBatch(id));
      } catch (err) {
        batchResults.push({ giveawayId: id, error: err instanceof Error ? err.message : "failed" });
      }
    }
    return { processed: batchResults.length, results: batchResults };
  });

  await step("reconcileGiveawayRecipients", () => reconcilePendingGiveawayRecipients());
  await step("retryWebhooks", () => retryFailedDeliveries());
  await step("providerHealth", () => runProviderHealthChecks());
  await step("scheduledNotifications", () => runDueScheduledNotifications());

  return NextResponse.json({ results, errors: Object.keys(errors).length ? errors : undefined });
}
