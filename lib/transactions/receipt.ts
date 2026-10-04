import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";

/**
 * Merges customer-facing delivery details (e.g. the prepaid electricity token) into
 * transactions.metadata so the receipt can show them. Best-effort BY DESIGN: the purchase
 * is already settled when this runs, so a failure here is logged but must never turn a
 * delivered purchase into an error. (The raw provider response is also kept in
 * provider_transactions.response_payload, so the token is recoverable by an admin.)
 */
export async function saveReceipt(transactionId: string, receipt?: Record<string, unknown>): Promise<void> {
  if (!receipt || Object.keys(receipt).length === 0) return;
  try {
    await db
      .update(transactions)
      .set({ metadata: sql`coalesce(${transactions.metadata}, '{}'::jsonb) || ${JSON.stringify(receipt)}::jsonb` })
      .where(eq(transactions.id, transactionId));
  } catch (err) {
    console.error(`[receipt] could not save receipt for ${transactionId}`, err);
  }
}
