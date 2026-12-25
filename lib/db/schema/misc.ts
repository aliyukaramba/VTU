import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { idColumn, timestamps } from "./_shared";
import {
  notificationChannelEnum,
  riskEventSeverityEnum,
  supportTicketStatusEnum,
} from "./enums";

export const notifications = pgTable(
  "notifications",
  {
    id: idColumn(),
    userId: text("user_id").notNull(),
    channel: notificationChannelEnum("channel").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    readAt: text("read_at"),
    sentAt: text("sent_at"),
    ...timestamps,
  },
  (t) => ({ userIdx: index("notifications_user_idx").on(t.userId, t.createdAt) })
);

/**
 * Append-only. Every admin action, wallet adjustment, pricing change,
 * provider config change, API key lifecycle event and refund decision
 * is recorded here (spec §37). Never updated or deleted.
 */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: idColumn(),
    actor: text("actor").notNull(), // "ADMIN:<userId>" | "SYSTEM" | "API:<apiClientId>"
    action: text("action").notNull(), // e.g. "WALLET_ADJUSTMENT_CREATED"
    entity: text("entity").notNull(), // e.g. "wallet"
    entityId: text("entity_id").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamps.createdAt,
  },
  (t) => ({
    entityIdx: index("audit_logs_entity_idx").on(t.entity, t.entityId),
    actorIdx: index("audit_logs_actor_idx").on(t.actor, t.createdAt),
  })
);

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: idColumn(),
    userId: text("user_id").notNull(),
    transactionId: text("transaction_id"),
    subject: text("subject").notNull(),
    status: supportTicketStatusEnum("status").notNull().default("OPEN"),
    assignedToUserId: text("assigned_to_user_id"),
    ...timestamps,
  },
  (t) => ({ userIdx: index("support_tickets_user_idx").on(t.userId) })
);

export const riskEvents = pgTable(
  "risk_events",
  {
    id: idColumn(),
    userId: text("user_id"),
    apiClientId: text("api_client_id"),
    eventType: text("event_type").notNull(), // e.g. "VELOCITY_LIMIT_EXCEEDED", "LOGIN_ANOMALY"
    severity: riskEventSeverityEnum("severity").notNull().default("LOW"),
    details: jsonb("details").$type<Record<string, unknown>>(),
    resolvedAt: text("resolved_at"),
    resolvedByUserId: text("resolved_by_user_id"),
    createdAt: timestamps.createdAt,
  },
  (t) => ({
    userIdx: index("risk_events_user_idx").on(t.userId, t.createdAt),
    severityIdx: index("risk_events_severity_idx").on(t.severity),
  })
);

/**
 * Saved shortcuts (spec §75): favorite phone numbers, data plans,
 * electricity meters and cable accounts. `value` is the thing itself
 * (normalized phone, service_products.id, meter number, smartcard
 * number); `kind` says which. Unique per (user, kind, value) so
 * favoriting the same thing twice is a no-op rather than a duplicate.
 */
export const favorites = pgTable(
  "favorites",
  {
    id: idColumn(),
    userId: text("user_id").notNull(),
    kind: text("kind").notNull(), // PHONE | DATA_PLAN | METER | CABLE_ACCOUNT
    label: text("label").notNull(),
    value: text("value").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (t) => ({
    userIdx: index("favorites_user_idx").on(t.userId, t.kind),
    unique: uniqueIndex("favorites_user_kind_value_unique").on(t.userId, t.kind, t.value),
  })
);

/**
 * Admin-editable platform configuration (spec §77–79): service
 * availability, maintenance message, limits. One JSON document under
 * key "platform" rather than a row per setting — it's read as a unit
 * and merged over typed defaults in lib/settings/service.ts, so a
 * missing key can never be undefined at a call site.
 */
export const platformSettings = pgTable("platform_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  updatedByUserId: text("updated_by_user_id"),
  ...timestamps,
});

/**
 * One row per message in a support ticket thread (spec §71: "Reply",
 * admin "View ticket, view transaction, view provider response").
 * `authorType` distinguishes the customer's own messages from an
 * admin's, since the UI renders them differently and a customer must
 * never be able to post as "ADMIN".
 */
export const supportTicketMessages = pgTable(
  "support_ticket_messages",
  {
    id: idColumn(),
    ticketId: text("ticket_id").notNull(),
    authorType: text("author_type").notNull(), // "CUSTOMER" | "ADMIN"
    authorUserId: text("author_user_id").notNull(),
    body: text("body").notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => ({ ticketIdx: index("support_ticket_messages_ticket_idx").on(t.ticketId, t.createdAt) })
);

/**
 * One row per distinct server error. The fingerprint groups repeats of the same error so
 * one GitHub issue is opened per error, not one per request. See lib/bug-reports/report.ts.
 */
export const errorReports = pgTable("error_reports", {
  fingerprint: text("fingerprint").primaryKey(),
  scope: text("scope").notNull(),
  message: text("message").notNull(),
  occurrences: integer("occurrences").notNull().default(1),
  githubIssueNumber: integer("github_issue_number"),
  firstSeen: timestamp("first_seen", { withTimezone: true }).notNull().defaultNow(),
  lastSeen: timestamp("last_seen", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Announcements that go out every day at a set time (Africa/Lagos). Sent by the every-5-minute cron
 * (lib/notifications/scheduled.ts). lastSentOn stops a schedule from sending twice in one day.
 */
export const scheduledNotifications = pgTable("scheduled_notifications", {
  id: idColumn(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  sendAt: text("send_at").notNull(), // "HH:MM", 24-hour, Africa/Lagos
  enabled: boolean("enabled").notNull().default(true),
  lastSentOn: text("last_sent_on"), // "YYYY-MM-DD", Africa/Lagos
  createdByUserId: text("created_by_user_id"),
  ...timestamps,
});

/** Promo cards for the mobile home slider. Managed by admins (SEND_ANNOUNCEMENTS). */
export const promotions = pgTable("promotions", {
  id: idColumn(),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  imageUrl: text("image_url"), // optional; https only when set
  actionType: text("action_type").notNull(), // "SCREEN" (an app screen) or "URL" (an https link)
  actionTarget: text("action_target").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  enabled: boolean("enabled").notNull().default(true),
  // Optional run window. Null means no limit on that side.
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  ...timestamps,
});

/** One row per time the app showed a promo card ("VIEW") or the user tapped it ("CLICK"). */
export const promotionEvents = pgTable(
  "promotion_events",
  {
    id: idColumn(),
    promotionId: text("promotion_id").notNull(),
    userId: text("user_id").notNull(),
    type: text("type").notNull(), // "VIEW" | "CLICK"
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    promoTypeIdx: index("promotion_events_promo_type_idx").on(t.promotionId, t.type),
  })
);

/** Phone numbers a user saved for quick repeat airtime or data purchases. */
export const beneficiaries = pgTable(
  "beneficiaries",
  {
    id: idColumn(),
    userId: text("user_id").notNull(),
    nickname: text("nickname").notNull(),
    phone: text("phone").notNull(), // E.164, e.g. +2348012345678
    network: text("network").notNull(), // MTN | GLO | AIRTEL | 9MOBILE
    ...timestamps,
  },
  (t) => ({
    userPhoneUnique: uniqueIndex("beneficiaries_user_phone_uq").on(t.userId, t.phone),
  })
);
