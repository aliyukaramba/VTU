import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { idColumn, koboColumn, timestamps } from "./_shared";
import { ledgerEntryStatusEnum, ledgerEntryTypeEnum, walletOwnerTypeEnum } from "./enums";

/**
 * One wallet per (ownerType, ownerId). `balanceKobo` is a denormalized,
 * cached total for fast reads — it is NEVER the source of truth on its
 * own. Every mutation to it must happen inside the same DB transaction
 * as the corresponding walletLedger insert (see lib/wallet/service.ts),
 * and a periodic reconciliation job re-derives it from the ledger and
 * alerts on drift. A CHECK constraint blocks the balance going negative
 * at the database level, not just in application code.
 */
export const wallets = pgTable(
  "wallets",
  {
    id: idColumn(),
    ownerType: walletOwnerTypeEnum("owner_type").notNull(),
    ownerId: text("owner_id").notNull(), // users.id or businesses.id
    balanceKobo: koboColumn("balance_kobo").notNull().default(0),
    reservedKobo: koboColumn("reserved_kobo").notNull().default(0), // held for in-flight Giveaways etc.
    currency: text("currency").notNull().default("NGN"),
    isFrozen: boolean("is_frozen").notNull().default(false),
    ...timestamps,
  },
  (t) => ({
    ownerUnique: uniqueIndex("wallets_owner_unique").on(t.ownerType, t.ownerId),
    balanceNonNegative: check("wallets_balance_non_negative", sql`${t.balanceKobo} >= 0`),
    reservedNonNegative: check("wallets_reserved_non_negative", sql`${t.reservedKobo} >= 0`),
  })
);

/**
 * Immutable double-entry-style ledger. Rows are never updated or deleted;
 * corrections are new compensating rows (see lib/ledger/service.ts).
 * balanceAfterKobo is captured at write time so the ledger is
 * self-auditing even if `wallets.balanceKobo` ever drifts.
 */
export const walletLedger = pgTable(
  "wallet_ledger",
  {
    id: idColumn(),
    walletId: text("wallet_id")
      .notNull()
      .references(() => wallets.id, { onDelete: "restrict" }),
    entryType: ledgerEntryTypeEnum("entry_type").notNull(),
    status: ledgerEntryStatusEnum("status").notNull().default("POSTED"),
    amountKobo: koboColumn("amount_kobo").notNull(), // always positive; sign implied by entryType
    balanceBeforeKobo: koboColumn("balance_before_kobo").notNull(),
    balanceAfterKobo: koboColumn("balance_after_kobo").notNull(),
    reference: text("reference").notNull(), // internal, globally unique
    relatedTransactionId: text("related_transaction_id"), // FK added in transactions.ts to avoid circular import
    description: text("description").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    reversalOfEntryId: text("reversal_of_entry_id"), // self-referential, set on compensating entries
    createdAt: timestamps.createdAt,
    // deliberately no updatedAt: this table is append-only
  },
  (t) => ({
    referenceUnique: uniqueIndex("wallet_ledger_reference_unique").on(t.reference),
    walletIdx: index("wallet_ledger_wallet_idx").on(t.walletId, t.createdAt),
    amountPositive: check("wallet_ledger_amount_positive", sql`${t.amountKobo} >= 0`),
  })
);

export const walletDeposits = pgTable(
  "wallet_deposits",
  {
    id: idColumn(),
    walletId: text("wallet_id")
      .notNull()
      .references(() => wallets.id, { onDelete: "restrict" }),
    amountKobo: koboColumn("amount_kobo").notNull(),
    paymentId: text("payment_id"), // FK to payments, added in payments.ts
    ledgerEntryId: text("ledger_entry_id").references(() => walletLedger.id),
    reference: text("reference").notNull(),
    ...timestamps,
  },
  (t) => ({
    referenceUnique: uniqueIndex("wallet_deposits_reference_unique").on(t.reference),
  })
);

export const walletWithdrawals = pgTable(
  "wallet_withdrawals",
  {
    id: idColumn(),
    walletId: text("wallet_id")
      .notNull()
      .references(() => wallets.id, { onDelete: "restrict" }),
    amountKobo: koboColumn("amount_kobo").notNull(),
    destinationBankCode: text("destination_bank_code"),
    destinationAccountNumber: text("destination_account_number"),
    // PENDING (funds already debited, awaiting payout) | SUCCESS (paid out) | REJECTED (refunded)
    status: text("status").notNull().default("PENDING"),
    ledgerEntryId: text("ledger_entry_id").references(() => walletLedger.id),
    reference: text("reference").notNull(),
    payoutReference: text("payout_reference"), // bank transfer reference, entered by the admin who paid it
    rejectionReason: text("rejection_reason"),
    processedByUserId: text("processed_by_user_id"),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    referenceUnique: uniqueIndex("wallet_withdrawals_reference_unique").on(t.reference),
  })
);

export const walletAdjustments = pgTable(
  "wallet_adjustments",
  {
    id: idColumn(),
    walletId: text("wallet_id")
      .notNull()
      .references(() => wallets.id, { onDelete: "restrict" }),
    amountKobo: koboColumn("amount_kobo").notNull(), // signed at application layer via entryType
    reason: text("reason").notNull(),
    performedByUserId: text("performed_by_user_id").notNull(), // admin actor, FK to users
    ledgerEntryId: text("ledger_entry_id").references(() => walletLedger.id),
    ...timestamps,
  },
  (t) => ({
    walletIdx: index("wallet_adjustments_wallet_idx").on(t.walletId),
  })
);
