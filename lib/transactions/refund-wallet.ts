import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { scLedger, walletLedger } from "@/lib/db/schema";
import { ledgerReferenceForTransaction } from "./reference";

/**
 * The wallet a purchase was actually debited from. A refund must go
 * back to THAT wallet: a business API purchase is debited from the
 * business wallet, so looking the wallet up from the user id would
 * credit the wrong account.
 */
export async function getDebitedWalletId(transactionId: string): Promise<string | null> {
  const row = await db.query.walletLedger.findFirst({
    where: eq(walletLedger.reference, ledgerReferenceForTransaction(transactionId, "debit")),
  });
  return row?.walletId ?? null;
}

/**
 * Has this transaction already been refunded, by any path (automatic on
 * failure, reconciliation, or an admin)? Each path uses a different
 * ledger reference, so the unique-reference guard alone cannot stop a
 * second refund across paths. This check can.
 */
export async function hasRefundEntry(transactionId: string): Promise<boolean> {
  const row = await db.query.walletLedger.findFirst({
    where: and(
      eq(walletLedger.relatedTransactionId, transactionId),
      eq(walletLedger.entryType, "REFUND"),
      eq(walletLedger.status, "POSTED")
    ),
  });
  if (row) return true;
  // A purchase paid entirely in SC has no naira refund entry, so also check for an SC refund.
  // Every SC refund uses the reference SC-<txn>-refund, whichever path made it.
  const scRow = await db.query.scLedger.findFirst({
    where: eq(scLedger.reference, `SC-${transactionId}-refund`),
  });
  return !!scRow;
}
