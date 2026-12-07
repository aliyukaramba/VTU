import { createHmac, timingSafeEqual } from "node:crypto";

/** Requests whose timestamp is further than this from now are rejected (replay protection). */
export const WEBHOOK_TOLERANCE_SECONDS = 300;

/** The timestamp is Unix seconds or an ISO 8601 string, per SmartTeck's docs. */
function timestampToMs(raw: string): number | null {
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    return n < 1e12 ? n * 1000 : n;
  }
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * SmartTeck signs `${timestamp}.${rawBody}` with HMAC-SHA256 and sends `sha256=<hex>` in
 * X-Webhook-Signature. The raw body must be checked before it is parsed.
 */
export function verifySmartteckSignature(input: {
  rawBody: string;
  timestamp: string;
  signature: string;
  secret: string;
  nowMs?: number;
}): boolean {
  const sentAt = timestampToMs(input.timestamp);
  if (sentAt === null) return false;

  const now = input.nowMs ?? Date.now();
  if (Math.abs(now - sentAt) > WEBHOOK_TOLERANCE_SECONDS * 1000) return false;

  const expected = `sha256=${createHmac("sha256", input.secret)
    .update(`${input.timestamp}.${input.rawBody}`)
    .digest("hex")}`;

  const a = Buffer.from(expected);
  const b = Buffer.from(input.signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
