import { and, eq, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { giveawayRecipients, giveaways } from "@/lib/db/schema";
import { getProviderForService } from "@/lib/providers/router";
import { AmigoProvider } from "@/lib/providers/amigo/provider";
import { resolveProviderRowId } from "@/lib/providers/registry-lookup";
import {
  maybeFinalizeGiveaway,
  settleRecipientFailure,
  settleRecipientSuccess,
  type GiveawayRow,
} from "@/lib/giveaway/process";

const MIN_AGE_BEFORE_REQUERY_MS = 30_000;

/**
 * Same discipline as lib/reconciliation/data.ts, applied per Giveaway
 * recipient: never refund/finalize on a timeout alone, only on a
 * conclusive provider status. Run this on the same schedule as the
 * data-transaction reconciler (spec §48).
 */
export async function reconcilePendingGiveawayRecipients(limit = 50): Promise<{
  checked: number;
  resolved: number;
  stillPending: number;
}> {
  const cutoff = new Date(Date.now() - MIN_AGE_BEFORE_REQUERY_MS);

  const pending = await db
    .select()
    .from(giveawayRecipients)
    .where(and(eq(giveawayRecipients.status, "PENDING_RECONCILIATION"), lt(giveawayRecipients.createdAt, cutoff)))
    .limit(limit);

  let resolved = 0;
  const touchedGiveawayIds = new Set<string>();

  for (const recipient of pending) {
    const giveaway = await db.query.giveaways.findFirst({ where: eq(giveaways.id, recipient.giveawayId) });
    if (!giveaway) continue; // orphaned row — shouldn't happen, skip rather than throw and block the batch

    touchedGiveawayIds.add(giveaway.id);

    const outcome = await reconcileOneRecipient(giveaway, recipient);
    if (outcome !== "STILL_PENDING") resolved += 1;
  }

  // Re-check finalization for every Giveaway touched this run — a
  // Giveaway that was only waiting on these recipients can now move to
  // COMPLETED / PARTIALLY_COMPLETED / FAILED.
  for (const giveawayId of touchedGiveawayIds) {
    const stillPendingCount = await db
      .select()
      .from(giveawayRecipients)
      .where(and(eq(giveawayRecipients.giveawayId, giveawayId), eq(giveawayRecipients.status, "PENDING")));
    await maybeFinalizeGiveaway(giveawayId, stillPendingCount.length);
  }

  return { checked: pending.length, resolved, stillPending: pending.length - resolved };
}

async function reconcileOneRecipient(
  giveaway: GiveawayRow,
  recipient: typeof giveawayRecipients.$inferSelect
): Promise<"RESOLVED_SUCCESS" | "RESOLVED_FAILED" | "STILL_PENDING"> {
  const provider = getProviderForService(giveaway.type === "DATA" ? "DATA" : "AIRTIME");

  const status =
    provider instanceof AmigoProvider
      ? await provider.checkTransactionByClientReference(recipient.clientReference)
      : await provider.checkTransaction(recipient.clientReference);

  const providerRowId = await resolveProviderRowId(provider.name);

  if (status.state === "SUCCESS") {
    await settleRecipientSuccess(giveaway, recipient, providerRowId, null, status.providerMessage, status.providerReference, status.raw);
    return "RESOLVED_SUCCESS";
  }
  if (status.state === "FAILED") {
    await settleRecipientFailure(giveaway, recipient, providerRowId, status.providerMessage, status.raw);
    return "RESOLVED_FAILED";
  }
  return "STILL_PENDING";
}
