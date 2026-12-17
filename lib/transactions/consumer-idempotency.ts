import { withIdempotencyGuard } from "./idempotency-guard";
import type { PurchaseResult } from "./finalize";

const KEY_PATTERN = /^[A-Za-z0-9_-]{8,100}$/;

/**
 * Reads the optional `Idempotency-Key` header the customer apps send with each purchase.
 * The key is prefixed with the user's id, so one customer can never collide with another
 * customer's key or with a business API key.
 * `ok: false` means the header is present but malformed; the route should answer 400.
 */
export function readConsumerIdempotencyKey(req: Request, userId: string): { ok: true; key: string | null } | { ok: false } {
  const raw = req.headers.get("idempotency-key");
  if (raw === null) return { ok: true, key: null };
  if (!KEY_PATTERN.test(raw)) return { ok: false };
  return { ok: true, key: `consumer:${userId}:${raw}` };
}

/**
 * Runs a customer purchase at most once per key: a repeat with the same key returns the first
 * result and does not debit the wallet again. Without a key the purchase runs as before.
 */
export function runConsumerPurchase(
  key: string | null,
  run: (idempotencyKeyOverride: string | undefined) => Promise<PurchaseResult>
): Promise<PurchaseResult> {
  if (!key) return run(undefined);
  return withIdempotencyGuard(key, () => run(key));
}
