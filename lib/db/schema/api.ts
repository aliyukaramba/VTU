import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { idColumn, timestamps } from "./_shared";
import {
  apiKeyEnvironmentEnum,
  apiKeyStatusEnum,
  apiLiveApplicationStatusEnum,
  webhookDeliveryStatusEnum,
  webhookEventEnum,
} from "./enums";

export const apiClients = pgTable(
  "api_clients",
  {
    id: idColumn(),
    businessId: text("business_id").notNull(),
    name: text("name").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    rateLimitPerMinute: integer("rate_limit_per_minute").notNull().default(60),
    ipAllowlist: jsonb("ip_allowlist").$type<string[]>().default([]),
    ...timestamps,
  },
  (t) => ({ businessIdx: index("api_clients_business_idx").on(t.businessId) })
);

/**
 * Only a bcrypt/argon2 hash of the key is stored (`keyHash`). The full
 * key is generated once, returned in the API response, and never
 * persisted or logged in plaintext again (spec §27). `keyPrefix` is a
 * short, non-secret prefix (e.g. "amg_live_8f2a") shown in the admin UI
 * so a client can recognize which key is which without re-exposing it.
 */
export const apiKeys = pgTable(
  "api_keys",
  {
    id: idColumn(),
    apiClientId: text("api_client_id")
      .notNull()
      .references(() => apiClients.id, { onDelete: "cascade" }),
    environment: apiKeyEnvironmentEnum("environment").notNull(),
    keyPrefix: text("key_prefix").notNull(),
    keyHash: text("key_hash").notNull(),
    status: apiKeyStatusEnum("status").notNull().default("ACTIVE"),
    permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedByUserId: text("revoked_by_user_id"),
    ...timestamps,
  },
  (t) => ({
    keyHashUnique: uniqueIndex("api_keys_key_hash_unique").on(t.keyHash),
    clientIdx: index("api_keys_client_idx").on(t.apiClientId),
  })
);

export const apiUsage = pgTable(
  "api_usage",
  {
    id: idColumn(),
    apiKeyId: text("api_key_id")
      .notNull()
      .references(() => apiKeys.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull(),
    method: text("method").notNull(),
    statusCode: integer("status_code").notNull(),
    latencyMs: integer("latency_ms"),
    ipAddress: text("ip_address"),
    createdAt: timestamps.createdAt,
  },
  (t) => ({
    apiKeyIdx: index("api_usage_api_key_idx").on(t.apiKeyId, t.createdAt),
  })
);

export const apiWebhooks = pgTable(
  "api_webhooks",
  {
    id: idColumn(),
    apiClientId: text("api_client_id")
      .notNull()
      .references(() => apiClients.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    encryptedSecret: text("encrypted_secret").notNull(), // HMAC signing secret, encrypted at rest
    subscribedEvents: jsonb("subscribed_events").$type<string[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (t) => ({ clientIdx: index("api_webhooks_client_idx").on(t.apiClientId) })
);

export const apiWebhookDeliveries = pgTable(
  "api_webhook_deliveries",
  {
    id: idColumn(),
    webhookId: text("webhook_id")
      .notNull()
      .references(() => apiWebhooks.id, { onDelete: "cascade" }),
    event: webhookEventEnum("event").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: webhookDeliveryStatusEnum("status").notNull().default("PENDING"),
    attemptCount: integer("attempt_count").notNull().default(0),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    nextRetryAt: timestamp("next_retry_at", { withTimezone: true }),
    responseStatus: integer("response_status"),
    ...timestamps,
  },
  (t) => ({
    webhookIdx: index("api_webhook_deliveries_webhook_idx").on(t.webhookId, t.status),
  })
);

/**
 * A business must be approved before it can create LIVE keys. Test keys need no approval.
 * The latest row decides: approved access is final, a rejected business may apply again.
 */
export const apiLiveApplications = pgTable(
  "api_live_applications",
  {
    id: idColumn(),
    businessId: text("business_id").notNull(),
    status: apiLiveApplicationStatusEnum("status").notNull().default("PENDING"),
    useCase: text("use_case").notNull(),
    requestedByUserId: text("requested_by_user_id").notNull(),
    reviewedByUserId: text("reviewed_by_user_id"),
    reviewNote: text("review_note"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({ businessIdx: index("api_live_applications_business_idx").on(t.businessId, t.createdAt) })
);
