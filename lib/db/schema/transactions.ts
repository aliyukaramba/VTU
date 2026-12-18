import { index, jsonb, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";
import { idColumn, koboColumn, timestamps } from "./_shared";
import { transactionStatusEnum, transactionTypeEnum } from "./enums";

/**
 * Every money-moving action in the system (a single data purchase, a
 * single Giveaway recipient, a wallet funding, a refund) has exactly
 * one row here. Giveaways additionally fan out into giveaway_recipients
 * (see giveaway.ts), each of which references its own transactions row.
 */
export const transactions = pgTable(
  "transactions",
  {
    id: idColumn(),
    userId: text("user_id").notNull(), // FK to users, kept loose here to avoid import cycle; enforced in migration
    businessId: text("business_id"), // set when acting on behalf of a business account
    type: transactionTypeEnum("type").notNull(),
    service: text("service"), // e.g. "MTN_DATA", "IKEDC_ELECTRICITY" — free-form, indexed via metadata for reporting
    providerId: text("provider_id"), // nullable for WALLET_FUNDING
    providerReference: text("provider_reference"),
    clientReference: text("client_reference").notNull(), // OUR reference, sent to provider
    idempotencyKey: text("idempotency_key").notNull(),
    amountKobo: koboColumn("amount_kobo").notNull(), // customer-facing amount charged
    providerCostKobo: koboColumn("provider_cost_kobo"), // null until provider confirms
    profitKobo: koboColumn("profit_kobo"), // amountKobo - providerCostKobo, computed on settlement
    currency: text("currency").notNull().default("NGN"),
    status: transactionStatusEnum("status").notNull().default("PENDING"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    completedAt: text("completed_at"), // ISO string; nullable, set on terminal state
    channel: text("channel"), // ANDROID_APP | IOS_APP | IPHONE_WEB | ANDROID_WEB | DESKTOP_WEB | API | OTHER; null if unknown
    ...timestamps,
  },
  (t) => ({
    channelCreatedIdx: index("transactions_channel_created_idx").on(t.channel, t.createdAt),
    clientReferenceUnique: uniqueIndex("transactions_client_reference_unique").on(
      t.clientReference
    ),
    idempotencyUnique: uniqueIndex("transactions_idempotency_unique").on(t.idempotencyKey),
    userIdx: index("transactions_user_idx").on(t.userId, t.createdAt),
    businessIdx: index("transactions_business_idx").on(t.businessId, t.createdAt),
    statusIdx: index("transactions_status_idx").on(t.status),
    providerRefIdx: index("transactions_provider_ref_idx").on(t.providerReference),
  })
);

/**
 * Append-only timeline for a transaction: created, provider-called,
 * provider-timed-out, reconciled, refunded, etc. This is what the admin
 * "Timeline" view (spec §72) renders, and it is never mutated.
 */
export const transactionEvents = pgTable(
  "transaction_events",
  {
    id: idColumn(),
    transactionId: text("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(), // e.g. "STATUS_CHANGED", "PROVIDER_CALLED", "REQUERIED"
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    actor: text("actor").notNull(), // "SYSTEM" | "ADMIN:<userId>" | "USER:<userId>"
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamps.createdAt,
  },
  (t) => ({
    transactionIdx: index("transaction_events_transaction_idx").on(
      t.transactionId,
      t.createdAt
    ),
  })
);
