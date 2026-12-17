import { index, jsonb, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";
import { idColumn, koboColumn, timestamps } from "./_shared";
import { paymentProviderEnum, paymentStatusEnum, refundStatusEnum } from "./enums";

export const payments = pgTable(
  "payments",
  {
    id: idColumn(),
    userId: text("user_id").notNull(),
    businessId: text("business_id"),
    provider: paymentProviderEnum("provider").notNull(),
    providerReference: text("provider_reference").notNull(), // gateway's transaction ref
    internalReference: text("internal_reference").notNull(), // ours, sent as `reference`/`tx_ref`
    amountKobo: koboColumn("amount_kobo").notNull(),
    currency: text("currency").notNull().default("NGN"),
    status: paymentStatusEnum("status").notNull().default("PENDING"),
    walletDepositId: text("wallet_deposit_id"), // set once verified + credited
    checkoutUrl: text("checkout_url"), // gateway page for an unfinished top-up, so the customer can resume it
    ...timestamps,
  },
  (t) => ({
    internalRefUnique: uniqueIndex("payments_internal_reference_unique").on(t.internalReference),
    providerRefUnique: uniqueIndex("payments_provider_reference_unique").on(
      t.provider,
      t.providerReference
    ),
    userIdx: index("payments_user_idx").on(t.userId, t.createdAt),
  })
);

/**
 * Raw webhook deliveries from payment gateways, stored before
 * processing so a duplicate/replayed webhook can be detected and
 * ignored even if our own processing logic changes later.
 */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: idColumn(),
    paymentId: text("payment_id").references(() => payments.id, { onDelete: "set null" }),
    provider: paymentProviderEnum("provider").notNull(),
    providerEventId: text("provider_event_id"), // gateway's own event/idempotency id, when provided
    rawPayload: jsonb("raw_payload").$type<Record<string, unknown>>().notNull(),
    signatureValid: text("signature_valid").notNull(), // "true" | "false" | "unverified" — kept as text for audit clarity
    processedAt: text("processed_at"),
    createdAt: timestamps.createdAt,
  },
  (t) => ({
    providerEventUnique: uniqueIndex("payment_events_provider_event_unique").on(
      t.provider,
      t.providerEventId
    ),
  })
);

export const refunds = pgTable(
  "refunds",
  {
    id: idColumn(),
    transactionId: text("transaction_id").notNull(),
    userId: text("user_id").notNull(),
    amountKobo: koboColumn("amount_kobo").notNull(),
    reason: text("reason").notNull(),
    status: refundStatusEnum("status").notNull().default("PENDING"),
    ledgerEntryId: text("ledger_entry_id"),
    approvedByUserId: text("approved_by_user_id"),
    ...timestamps,
  },
  (t) => ({
    transactionIdx: index("refunds_transaction_idx").on(t.transactionId),
  })
);
