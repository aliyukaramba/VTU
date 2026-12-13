import type { NetworkCode, ProviderTransactionResult } from "@/lib/providers/types";

/** Boltnet's network IDs (docs: "Network IDs"). Its order is its own; do not reuse IDs from other providers. */
export const NETWORK_TO_BOLTNET: Record<NetworkCode, 1 | 2 | 3 | 4> = {
  MTN: 1,
  AIRTEL: 2,
  GLO: 3,
  "9MOBILE": 4,
};

export function networkFromBoltnetId(id: unknown): NetworkCode | null {
  const n = typeof id === "string" && /^\d+$/.test(id) ? Number(id) : id;
  switch (n) {
    case 1:
      return "MTN";
    case 2:
      return "AIRTEL";
    case 3:
      return "GLO";
    case 4:
      return "9MOBILE";
    default:
      return null;
  }
}

/**
 * Boltnet's documented `Status` values are "successful" and "failed"; "pending" is handled too in case a
 * purchase is still processing. Anything unrecognised is UNKNOWN, which leaves the purchase for reconciliation.
 */
export function mapBoltnetStatus(status: unknown): ProviderTransactionResult["state"] {
  const normalized = typeof status === "string" ? status.trim().toLowerCase() : "";
  if (normalized === "successful" || normalized === "success") return "SUCCESS";
  if (normalized === "failed" || normalized === "failure") return "FAILED";
  if (normalized === "pending" || normalized === "processing") return "PENDING";
  return "UNKNOWN";
}

/** Boltnet sends naira as a string ("100.00") or a number. Returns kobo, or null if it isn't a number. */
export function nairaToKoboOrNull(value: unknown): number | null {
  const naira = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(naira) ? Math.round(naira * 100) : null;
}

/** The first validation message in a 4xx body, or the top-level message. */
export function rejectionMessage(body: unknown): string {
  const record = (body ?? {}) as Record<string, unknown>;
  const errors = record.errors;
  if (errors && typeof errors === "object") {
    for (const value of Object.values(errors as Record<string, unknown>)) {
      if (Array.isArray(value) && typeof value[0] === "string") return value[0];
    }
  }
  if (typeof record.message === "string" && record.message) return record.message;
  if (typeof record.error === "string" && record.error) return record.error;
  return "Boltnet rejected this purchase.";
}

/** The purchase or lookup record: Boltnet's sample shows it at the top level; a `data` wrapper is accepted too. */
export function recordOf(body: unknown): Record<string, unknown> {
  const record = body as Record<string, unknown> | undefined;
  const inner = record?.data;
  return (inner && typeof inner === "object" ? inner : record ?? {}) as Record<string, unknown>;
}
