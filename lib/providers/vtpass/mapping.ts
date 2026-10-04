import { decodeTime } from "ulid";
import type { NetworkCode, ProviderTransactionState } from "@/lib/providers/types";
import type { VtpassResponse } from "./client";

/**
 * Everything here is pure (no I/O) so the money-sensitive decisions —
 * "is this purchase delivered, failed, or still unknown?" — are unit
 * tested in mapping.test.ts rather than only proven against a live API.
 */

/**
 * VTpass wants request_id = YYYYMMDDHHmm (Africa/Lagos, UTC+1, no DST) + any alphanumerics.
 * Our clientReference is `<TYPE>-<ULID>`, and the ULID embeds its creation time. Deriving the
 * request_id from it makes the mapping DETERMINISTIC: reconciliation can requery VTpass from
 * nothing but our clientReference, with no extra column to store/lookup.
 */
export function requestIdFor(clientReference: string): string {
  const tail = clientReference.slice(clientReference.lastIndexOf("-") + 1).replace(/[^0-9A-Za-z]/g, "");
  let ms = Date.now();
  try {
    ms = decodeTime(tail);
  } catch {
    // not a ULID (e.g. a health-check probe) — stamp with "now" and use whatever alphanumerics we have
  }
  const lagos = new Date(ms + 60 * 60 * 1000).toISOString(); // 2026-10-04T19:30:12.345Z
  const stamp = lagos.slice(0, 4) + lagos.slice(5, 7) + lagos.slice(8, 10) + lagos.slice(11, 13) + lagos.slice(14, 16);
  return `${stamp}${tail || "x0"}`;
}

export const AIRTIME_SERVICE_IDS: Record<NetworkCode, string> = {
  MTN: "mtn",
  GLO: "glo",
  AIRTEL: "airtel",
  "9MOBILE": "etisalat", // VTpass still uses 9mobile's old brand as the service id
};

export const CABLE_SERVICE_IDS = {
  DSTV: "dstv",
  GOTV: "gotv",
  STARTIMES: "startimes",
} as const;

/** Cable services whose pay call takes `subscription_type` (change | renew). */
export const CABLE_USES_SUBSCRIPTION_TYPE = new Set<string>(["DSTV", "GOTV"]);

export { DISCOS, isKnownDisco } from "./discos";

/** Naira (number or string, as VTpass sends it) -> integer kobo. null if it isn't a usable number. */
export function nairaToKobo(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).replace(/,/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/**
 * Codes that mean "VTpass did NOT process this and you were NOT charged" (response-codes doc).
 * Safe to refund the customer straight away. Deliberately excludes 014 (request id already
 * exists), 083 (system error), 089 and 099 (processing): those say nothing certain about
 * whether the purchase went through, so they stay pending and get requeried.
 */
const PURCHASE_NOT_PROCESSED_CODES = new Set([
  "016", "091", "040", // failed / not processed / reversed
  "010", "011", "012", "013", "017", "019", // bad variation, bad args, bad product, below/above limit, duplicate
  "018", // our VTpass wallet is low
  "021", "022", "023", "024", "027", "028", "087", // account / IP / whitelist / credentials problems on our side
  "030", "034", "035", // biller unreachable, service suspended / inactive
  "085", // improper request id
]);

/** For a REQUERY, only a definite "failed" is trusted: auth/limit codes there describe the requery, not the purchase. */
const REQUERY_FAILED_CODES = new Set(["016", "091", "040"]);

const FAILED_STATUSES = new Set(["failed", "reversed", "rejected", "refunded"]);

export interface Classified {
  state: ProviderTransactionState;
  message: string;
}

function describe(res: VtpassResponse): string {
  const code = res.code === undefined ? "none" : String(res.code);
  const text = res.response_description || (typeof res.content?.error === "string" ? res.content.error : "") || "No description";
  return `${text} (VTpass code ${code})`;
}

function classify(res: VtpassResponse, failedCodes: Set<string>, requery: boolean): Classified {
  const code = res.code === undefined ? "" : String(res.code);
  const message = describe(res);

  if (code === "000" || (requery && code === "001")) {
    const status = String(res.content?.transactions?.status ?? "").toLowerCase();
    if (status === "delivered") return { state: "SUCCESS", message };
    if (FAILED_STATUSES.has(status)) return { state: "FAILED", message };
    return { state: "PENDING", message }; // initiated, pending, or anything we don't recognise
  }

  if (requery && code === "015") {
    // "This RequestID was not used on our platform": the original pay call never reached VTpass.
    return { state: "UNKNOWN", message: `Transaction not found at VTpass — ${message}` };
  }

  if (failedCodes.has(code)) return { state: "FAILED", message };

  // 099/089 (processing), 014, 083, timeouts-as-codes and EVERYTHING unlisted: VTpass's own guidance
  // is "treat as pending and requery". Never guess failure — a wrong guess refunds a delivered purchase.
  return { state: "PENDING", message };
}

export function classifyPurchase(res: VtpassResponse): Classified {
  return classify(res, PURCHASE_NOT_PROCESSED_CODES, false);
}

export function classifyRequery(res: VtpassResponse): Classified {
  return classify(res, REQUERY_FAILED_CODES, true);
}

/** What VTpass actually debited us, in kobo (amount minus our commission). null when absent. */
export function providerCostKoboOf(res: VtpassResponse): number | null {
  const kobo = nairaToKobo(res.content?.transactions?.total_amount);
  return kobo !== null && kobo > 0 ? kobo : null;
}

function cleanToken(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const token = value.replace(/^\s*token\s*:?\s*/i, "").trim();
  return token && token.toUpperCase() !== "N/A" ? token : null;
}

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  return v && v.toUpperCase() !== "N/A" ? v : null;
}

/**
 * Customer-facing delivery details. Prepaid electricity returns a token the customer must type
 * into their meter, so losing it means a paid-for-but-unusable purchase — we persist it.
 */
export function extractReceipt(res: VtpassResponse): Record<string, unknown> | undefined {
  const receipt: Record<string, unknown> = {};

  const token = cleanToken(res.token) ?? cleanToken(res.purchased_code) ?? cleanToken(res.content?.transactions?.extras);
  if (token) receipt.token = token;

  const units = clean(res.units);
  if (units) receipt.units = units;
  if (typeof res.tokenAmount === "number" || typeof res.tokenAmount === "string") receipt.tokenAmount = res.tokenAmount;

  const name = clean(res.customerName);
  if (name) receipt.customerName = name;
  const address = clean(res.customerAddress);
  if (address) receipt.customerAddress = address;

  return Object.keys(receipt).length ? receipt : undefined;
}
