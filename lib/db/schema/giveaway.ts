import { index, integer, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";
import { idColumn, koboColumn, timestamps } from "./_shared";
import { giveawayRecipientStatusEnum, giveawayStatusEnum, networkEnum, serviceTypeEnum } from "./enums";

export const giveaways = pgTable(
  "giveaways",
  {
    id: idColumn(),
    userId: text("user_id").notNull(),
    businessId: text("business_id"),
    type: serviceTypeEnum("type").notNull(), // DATA | AIRTIME
    network: networkEnum("network"), // null for a multi-network Giveaway; each recipient carries its own network
    serviceProductId: text("service_product_id"), // legacy single-plan Giveaways only; recipients carry their own
    recipientCount: integer("recipient_count").notNull().default(0),
    totalAmountKobo: koboColumn("total_amount_kobo").notNull().default(0),
    reservedAmountKobo: koboColumn("reserved_amount_kobo").notNull().default(0),
    successfulAmountKobo: koboColumn("successful_amount_kobo").notNull().default(0),
    refundedAmountKobo: koboColumn("refunded_amount_kobo").notNull().default(0),
    status: giveawayStatusEnum("status").notNull().default("DRAFT"),
    walletLedgerReservationId: text("wallet_ledger_reservation_id"), // ties back to the RESERVATION_HOLD entry
    completedAt: text("completed_at"),
    ...timestamps,
  },
  (t) => ({
    userIdx: index("giveaways_user_idx").on(t.userId, t.createdAt),
    statusIdx: index("giveaways_status_idx").on(t.status),
  })
);

export const giveawayRecipients = pgTable(
  "giveaway_recipients",
  {
    id: idColumn(),
    giveawayId: text("giveaway_id")
      .notNull()
      .references(() => giveaways.id, { onDelete: "cascade" }),
    phoneNumber: text("phone_number").notNull(), // as entered
    normalizedPhoneNumber: text("normalized_phone_number").notNull(), // E.164, dedup key
    recipientName: text("recipient_name"),
    network: networkEnum("network"), // detected from the phone number
    serviceProductId: text("service_product_id"), // the plan this recipient gets (DATA only)
    amountKobo: koboColumn("amount_kobo").notNull(),
    status: giveawayRecipientStatusEnum("status").notNull().default("PENDING"),
    provider: text("provider"),
    providerReference: text("provider_reference"),
    clientReference: text("client_reference").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    transactionId: text("transaction_id"), // FK to transactions once processed
    failureReason: text("failure_reason"),
    completedAt: text("completed_at"),
    ...timestamps,
  },
  (t) => ({
    idempotencyUnique: uniqueIndex("giveaway_recipients_idempotency_unique").on(t.idempotencyKey),
    giveawayDedup: uniqueIndex("giveaway_recipients_dedup_unique").on(
      t.giveawayId,
      t.normalizedPhoneNumber
    ),
    giveawayIdx: index("giveaway_recipients_giveaway_idx").on(t.giveawayId, t.status),
  })
);

export const recipientGroups = pgTable(
  "recipient_groups",
  {
    id: idColumn(),
    userId: text("user_id").notNull(),
    businessId: text("business_id"),
    name: text("name").notNull(),
    ...timestamps,
  },
  (t) => ({
    userIdx: index("recipient_groups_user_idx").on(t.userId),
  })
);

export const recipientGroupMembers = pgTable(
  "recipient_group_members",
  {
    id: idColumn(),
    groupId: text("group_id")
      .notNull()
      .references(() => recipientGroups.id, { onDelete: "cascade" }),
    phoneNumber: text("phone_number").notNull(),
    normalizedPhoneNumber: text("normalized_phone_number").notNull(),
    name: text("name"),
    ...timestamps,
  },
  (t) => ({
    groupDedup: uniqueIndex("recipient_group_members_dedup_unique").on(
      t.groupId,
      t.normalizedPhoneNumber
    ),
  })
);
