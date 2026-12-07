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
import { idColumn, koboColumn, timestamps } from "./_shared";
import {
  networkEnum,
  providerHealthStatusEnum,
  providerNameEnum,
  serviceAvailabilityEnum,
  serviceTypeEnum,
} from "./enums";

export const providers = pgTable(
  "providers",
  {
    id: idColumn(),
    name: providerNameEnum("name").notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
    isEnabled: boolean("is_enabled").notNull().default(true),
    supportedServices: jsonb("supported_services").$type<string[]>().notNull().default([]),
    ...timestamps,
  },
  (t) => ({ nameUnique: uniqueIndex("providers_name_unique").on(t.name) })
);

/**
 * Encrypted provider credentials, separated from `providers` so that
 * listing/reading provider config never accidentally joins secret
 * material into an admin-facing query. Values are encrypted at the
 * application layer (see lib/security/encryption.ts) before insert;
 * this column never holds plaintext keys.
 */
export const providerCredentials = pgTable(
  "provider_credentials",
  {
    id: idColumn(),
    providerId: text("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "cascade" }),
    environment: text("environment").notNull(), // test | live
    encryptedApiKey: text("encrypted_api_key").notNull(),
    encryptionKeyVersion: integer("encryption_key_version").notNull().default(1),
    ...timestamps,
  },
  (t) => ({
    unique: uniqueIndex("provider_credentials_unique").on(t.providerId, t.environment),
  })
);

/**
 * Local mirror of each provider's live plan catalogue (spec §9). Synced
 * on a schedule by lib/providers/sync.ts. Historical transactions store
 * their own price snapshot in transactions.metadata and must never be
 * rewritten when a plan here changes.
 */
export const serviceProducts = pgTable(
  "service_products",
  {
    id: idColumn(),
    providerId: text("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "restrict" }),
    providerPlanId: text("provider_plan_id").notNull(), // e.g. SmartTeck's numeric plan id, as string
    serviceType: serviceTypeEnum("service_type").notNull(),
    network: networkEnum("network"), // null for electricity/cable
    name: text("name").notNull(),
    capacity: text("capacity"), // e.g. "2GB"
    validity: text("validity"), // e.g. "30 days"
    providerCostKobo: koboColumn("provider_cost_kobo").notNull(),
    status: serviceAvailabilityEnum("status").notNull().default("ACTIVE"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    providerPlanUnique: uniqueIndex("service_products_provider_plan_unique").on(
      t.providerId,
      t.providerPlanId
    ),
    serviceTypeIdx: index("service_products_service_type_idx").on(t.serviceType, t.network),
  })
);

/**
 * Configurable margin on top of providerCostKobo. Kept separate from
 * service_products so admins can change pricing without touching the
 * provider-synced row, and so we retain a history of pricing changes.
 */
export const pricingRules = pgTable(
  "pricing_rules",
  {
    id: idColumn(),
    serviceProductId: text("service_product_id")
      .notNull()
      .references(() => serviceProducts.id, { onDelete: "cascade" }),
    consumerPriceKobo: koboColumn("consumer_price_kobo").notNull(),
    businessPriceKobo: koboColumn("business_price_kobo").notNull(),
    resellerPriceKobo: koboColumn("reseller_price_kobo").notNull(),
    apiPriceKobo: koboColumn("api_price_kobo").notNull(),
    promotionalPriceKobo: koboColumn("promotional_price_kobo"),
    promotionalUntil: timestamp("promotional_until", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    updatedByUserId: text("updated_by_user_id").notNull(),
    ...timestamps,
  },
  (t) => ({
    serviceProductIdx: index("pricing_rules_service_product_idx").on(t.serviceProductId),
  })
);

/**
 * Rolling health snapshots, written by lib/providers/health.ts on a
 * schedule and after every N live calls. Powers the admin "provider
 * health" panel (spec §31) without hammering the provider on every
 * dashboard load.
 */
export const providerHealthLogs = pgTable(
  "provider_health_logs",
  {
    id: idColumn(),
    providerId: text("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "cascade" }),
    status: providerHealthStatusEnum("status").notNull(),
    walletBalanceKobo: koboColumn("wallet_balance_kobo"),
    successRateBps: integer("success_rate_bps"), // basis points, e.g. 9870 = 98.70%
    avgResponseMs: integer("avg_response_ms"),
    sampleSize: integer("sample_size").notNull().default(0),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    providerIdx: index("provider_health_logs_provider_idx").on(t.providerId, t.checkedAt),
  })
);

/**
 * Records of the actual outbound calls to a provider for a given
 * internal transaction — separate from `transactions` so we can log
 * every attempt (including retries/timeouts) without mutating the
 * transaction row itself. Never store the raw provider credentials
 * here, only request/response metadata.
 */
export const providerTransactions = pgTable(
  "provider_transactions",
  {
    id: idColumn(),
    // Nullable: a Giveaway recipient that failed or is still awaiting
    // reconciliation never gets a settled `transactions` row (see
    // lib/giveaway/process.ts) — the attempt is still logged here for
    // audit purposes, with the recipient id carried in requestPayload
    // instead. Only a SUCCESS outcome ever creates a transactions row
    // and sets this.
    transactionId: text("transaction_id"),
    providerId: text("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "restrict" }),
    providerReference: text("provider_reference"),
    clientReference: text("client_reference").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    requestPayload: jsonb("request_payload").$type<Record<string, unknown>>(),
    responsePayload: jsonb("response_payload").$type<Record<string, unknown>>(),
    httpStatus: integer("http_status"),
    attemptNumber: integer("attempt_number").notNull().default(1),
    succeeded: boolean("succeeded"),
    errorMessage: text("error_message"),
    ...timestamps,
  },
  (t) => ({
    idempotencyUnique: uniqueIndex("provider_transactions_idempotency_unique").on(
      t.idempotencyKey
    ),
    transactionIdx: index("provider_transactions_transaction_idx").on(t.transactionId),
    providerRefIdx: index("provider_transactions_provider_ref_idx").on(t.providerReference),
  })
);
