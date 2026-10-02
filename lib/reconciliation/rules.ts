/** Pure decision rules for reconciliation, kept separate so they can be unit tested without a database. */

/** After this many inconclusive requeries, a human needs to look at the transaction. */
export const ESCALATE_AFTER_REQUERIES = 5;

export function shouldEscalate(inconclusiveRequeries: number, alreadyEscalated: boolean): boolean {
  return !alreadyEscalated && inconclusiveRequeries >= ESCALATE_AFTER_REQUERIES;
}

/**
 * The provider replied but has no record of our reference — usually
 * because the original purchase request never reached it. Provider
 * adapters surface this either as an HTTP 404 or as an UNKNOWN status
 * with a "not found" style message, so we accept both.
 */
export function looksLikeNotFound(input: { httpStatus?: number; state?: string; message?: string }): boolean {
  if (input.httpStatus === 404) return true;
  if (input.state && input.state !== "UNKNOWN") return false;
  return /not\s*found|no\s*(such\s*)?(record|transaction)|does\s*not\s*exist|unknown\s*reference/i.test(input.message ?? "");
}
