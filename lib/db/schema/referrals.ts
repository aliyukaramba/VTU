import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { idColumn, timestamps } from "./_shared";
import { users } from "./identity";

/**
 * SC (referral coin) balance per user. 1 SC = ₦1, so SC is stored as
 * whole coins — there is no kobo sub-unit to round. `balanceSc` is a
 * cache: `sc_ledger` is the record, and every change to this row happens
 * in the same DB transaction as its ledger row (see lib/referrals/service.ts).
 */
export const scWallets = pgTable(
  "sc_wallets",
  {
    id: idColumn(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    balanceSc: integer("balance_sc").notNull().default(0),
    /** Admin-set: blocks spending SC. Grants and revokes still go through. */
    isFrozen: boolean("is_frozen").notNull().default(false),
    ...timestamps,
  },
  (t) => ({
    userUnique: uniqueIndex("sc_wallets_user_unique").on(t.userId),
    balanceNonNegative: check("sc_wallets_balance_non_negative", sql`${t.balanceSc} >= 0`),
  })
);

/** Append-only. Corrections are new rows, never edits. */
export const scLedger = pgTable(
  "sc_ledger",
  {
    id: idColumn(),
    scWalletId: text("sc_wallet_id")
      .notNull()
      .references(() => scWallets.id, { onDelete: "restrict" }),
    // REFERRAL_REWARD | ADMIN_GRANT | ADMIN_REVOKE | SPEND | REFUND
    entryType: text("entry_type").notNull(),
    // CREDIT | DEBIT
    direction: text("direction").notNull(),
    amountSc: integer("amount_sc").notNull(), // always positive; direction gives the sign
    balanceAfterSc: integer("balance_after_sc").notNull(),
    reference: text("reference").notNull(), // globally unique: the idempotency key for this write
    relatedTransactionId: text("related_transaction_id"),
    description: text("description").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamps.createdAt,
  },
  (t) => ({
    referenceUnique: uniqueIndex("sc_ledger_reference_unique").on(t.reference),
    walletIdx: index("sc_ledger_wallet_idx").on(t.scWalletId, t.createdAt),
    amountPositive: check("sc_ledger_amount_positive", sql`${t.amountSc} > 0`),
  })
);

/**
 * One row per referred user (refereeUserId is unique: a user can only be
 * referred once). Starts PENDING and becomes REWARDED on the referee's
 * first successful purchase, which is when the referrer is paid.
 */
export const referrals = pgTable(
  "referrals",
  {
    id: idColumn(),
    referrerUserId: text("referrer_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    refereeUserId: text("referee_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    status: text("status").notNull().default("PENDING"), // PENDING | REWARDED
    rewardSc: integer("reward_sc").notNull().default(0),
    rewardedAt: timestamp("rewarded_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    refereeUnique: uniqueIndex("referrals_referee_unique").on(t.refereeUserId),
    referrerIdx: index("referrals_referrer_idx").on(t.referrerUserId),
  })
);
