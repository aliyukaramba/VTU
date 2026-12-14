import { pgEnum } from "drizzle-orm/pg-core";

/**
 * All enums centralized here so schema files can share them without
 * circular imports, and so application code has one source of truth
 * for the string unions (see lib/db/schema/enum-types.ts).
 */

export const userStatusEnum = pgEnum("user_status", [
  "ACTIVE",
  "SUSPENDED",
  "PENDING_VERIFICATION",
  "DEACTIVATED",
]);

export const accountTypeEnum = pgEnum("account_type", [
  "CONSUMER",
  "BUSINESS",
]);

export const teamRoleEnum = pgEnum("team_role", [
  "OWNER",
  "ADMIN",
  "FINANCE",
  "DEVELOPER",
  "STAFF",
  "VIEWER",
]);

export const walletOwnerTypeEnum = pgEnum("wallet_owner_type", [
  "USER",
  "BUSINESS",
]);

export const ledgerEntryTypeEnum = pgEnum("ledger_entry_type", [
  "DEPOSIT",
  "DEBIT",
  "REFUND",
  "ADJUSTMENT_CREDIT",
  "ADJUSTMENT_DEBIT",
  "RESERVATION_HOLD",
  "RESERVATION_RELEASE",
  "TRANSFER_IN",
  "TRANSFER_OUT",
  "BONUS",
]);

export const ledgerEntryStatusEnum = pgEnum("ledger_entry_status", [
  "PENDING",
  "POSTED",
  "REVERSED",
]);

export const transactionTypeEnum = pgEnum("transaction_type", [
  "DATA",
  "AIRTIME",
  "ELECTRICITY",
  "CABLE",
  "GIVEAWAY",
  "WALLET_FUNDING",
  "REFUND",
]);

export const transactionStatusEnum = pgEnum("transaction_status", [
  "PENDING",
  "PROCESSING",
  "SUCCESS",
  "FAILED",
  "PENDING_RECONCILIATION",
  "REFUNDED",
  "CANCELLED",
]);

export const networkEnum = pgEnum("network", ["MTN", "GLO", "AIRTEL", "9MOBILE"]);

export const serviceTypeEnum = pgEnum("service_type", [
  "DATA",
  "AIRTIME",
  "ELECTRICITY",
  "CABLE",
]);

export const providerNameEnum = pgEnum("provider_name", [
  "AMIGO",
  "CLUBKONNECT",
  "SMARTTECK", // legacy: no adapter any more; kept so existing rows stay valid
  "RINGO",
  "VTPASS",
  "BOLTNET",
  "IACAFE",
  "DIRECT_MTN",
  "DIRECT_AIRTEL",
  "DIRECT_GLO",
  "DIRECT_9MOBILE",
  "MOCK",
]);

export const providerHealthStatusEnum = pgEnum("provider_health_status", [
  "HEALTHY",
  "DEGRADED",
  "DOWN",
]);

export const serviceAvailabilityEnum = pgEnum("service_availability", [
  "ACTIVE",
  "PAUSED",
  "MAINTENANCE",
]);

export const giveawayStatusEnum = pgEnum("giveaway_status", [
  "DRAFT",
  "FUNDS_RESERVED",
  "PROCESSING",
  "COMPLETED",
  "PARTIALLY_COMPLETED",
  "FAILED",
  "CANCELLED",
]);

export const giveawayRecipientStatusEnum = pgEnum("giveaway_recipient_status", [
  "PENDING",
  "PROCESSING",
  "SUCCESS",
  "FAILED",
  "PENDING_RECONCILIATION",
  "REFUNDED",
]);

export const apiKeyEnvironmentEnum = pgEnum("api_key_environment", ["TEST", "LIVE"]);

export const apiKeyStatusEnum = pgEnum("api_key_status", ["ACTIVE", "REVOKED"]);

export const apiLiveApplicationStatusEnum = pgEnum("api_live_application_status", ["PENDING", "APPROVED", "REJECTED"]);

export const paymentProviderEnum = pgEnum("payment_provider", ["TOPIFY", "MONIEPOINT"]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "PENDING",
  "SUCCESS",
  "FAILED",
  "REVERSED",
]);

export const refundStatusEnum = pgEnum("refund_status", [
  "PENDING",
  "APPROVED",
  "PROCESSED",
  "REJECTED",
]);

export const webhookEventEnum = pgEnum("webhook_event", [
  "transaction.success",
  "transaction.failed",
  "transaction.pending",
  "transaction.refunded",
  "wallet.low_balance",
]);

export const webhookDeliveryStatusEnum = pgEnum("webhook_delivery_status", [
  "PENDING",
  "DELIVERED",
  "FAILED",
  "EXHAUSTED",
]);

export const notificationChannelEnum = pgEnum("notification_channel", [
  "EMAIL",
  "SMS",
  "PUSH",
  "IN_APP",
]);

export const supportTicketStatusEnum = pgEnum("support_ticket_status", [
  "OPEN",
  "IN_PROGRESS",
  "AWAITING_CUSTOMER",
  "RESOLVED",
  "CLOSED",
]);

export const riskEventSeverityEnum = pgEnum("risk_event_severity", [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
]);
