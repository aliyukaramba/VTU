import { ulid } from "ulid";

/**
 * OUR reference sent to providers as `reference` / `client_reference`.
 * Prefixed by type so it's recognizable in provider dashboards and logs
 * at a glance. ULIDs are sortable, which also makes "find this
 * transaction's provider call in the provider's support portal by rough
 * timestamp" easier than a random UUID would.
 */
export function generateClientReference(prefix: string): string {
  return `${prefix}-${ulid()}`;
}

/**
 * Idempotency-Key sent to the provider. Deliberately DIFFERENT from the
 * client reference (spec §6 example: "data-userId-transactionId") so a
 * provider that keys idempotency differently from us still gets a
 * stable, unique value per logical attempt.
 */
export function generateProviderIdempotencyKey(scope: string, transactionId: string): string {
  return `${scope}-${transactionId}`;
}

/** Ledger entry references must be globally unique — see wallet_ledger_reference_unique. */
export function ledgerReferenceForTransaction(transactionId: string, leg: string): string {
  return `txn-${transactionId}-${leg}`;
}
