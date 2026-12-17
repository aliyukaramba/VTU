import crypto from "node:crypto";
import { env } from "@/lib/env";
import type {
  InitializePaymentParams,
  InitializePaymentResult,
  PaymentProvider,
  VerifyPaymentResult,
  WebhookVerificationResult,
} from "@/lib/payments/types";

/**
 * Topify (https://pay.topify.ng/docs). Amounts are integer kobo in both
 * directions, so no conversion is needed here.
 *
 * Secret and public keys are server-side only. The public key creates the
 * hosted checkout; the secret key verifies the result.
 */
const BASE_URL = "https://apipay.topify.ng";
const TIMEOUT_MS = 15_000;

function requireEnv(value: string | undefined, name: string): string {
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** Maps Topify status strings to ours. The docs use both "successful" and "success". */
function mapStatus(raw: unknown): VerifyPaymentResult["status"] {
  const s = String(raw ?? "").toLowerCase();
  if (s === "success" || s === "successful") return "SUCCESS";
  if (s === "failed" || s === "expired" || s === "cancelled" || s === "reversed") return "FAILED";
  return "PENDING";
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

export class TopifyProvider implements PaymentProvider {
  readonly name = "TOPIFY";

  async initialize(params: InitializePaymentParams): Promise<InitializePaymentResult> {
    const publicKey = requireEnv(env.TOPIFY_PUBLIC_KEY, "TOPIFY_PUBLIC_KEY");

    const res = await fetch(`${BASE_URL}/api/checkout/initialize`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        public_key: publicKey,
        amount: params.amountKobo,
        email: params.email,
        reference: params.internalReference,
        callback_url: params.callbackUrl,
        metadata: params.metadata ?? {},
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    const body = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: Record<string, unknown> } | null;
    const data = body?.data;
    if (!res.ok || !body?.status || typeof data?.checkout_url !== "string" || typeof data?.reference !== "string") {
      throw new Error(`Topify initialize failed (${res.status}): ${body?.message ?? "no details"}`);
    }

    return {
      authorizationUrl: data.checkout_url,
      accessCode: typeof data.access_code === "string" ? data.access_code : null,
      providerReference: data.reference,
    };
  }

  async verify(providerReference: string): Promise<VerifyPaymentResult> {
    const secretKey = requireEnv(env.TOPIFY_SECRET_KEY, "TOPIFY_SECRET_KEY");

    const res = await fetch(`${BASE_URL}/api/v1/transactions/verify/${encodeURIComponent(providerReference)}`, {
      headers: { Authorization: `Bearer ${secretKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    const body = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: Record<string, unknown> } | null;
    const data = body?.data;
    if (!res.ok || !body?.status || !data) {
      throw new Error(`Topify verify failed (${res.status}): ${body?.message ?? "no details"}`);
    }

    // Wallets are funded in naira only. A payment in any other currency is held as PENDING for a
    // person to check, so it can never credit a wallet.
    const currency = typeof data.currency === "string" ? data.currency.toUpperCase() : "NGN";
    const status: VerifyPaymentResult["status"] = currency === "NGN" ? mapStatus(data.status) : "PENDING";

    return {
      providerReference,
      internalReference: typeof data.reference === "string" ? data.reference : providerReference,
      amountKobo: Number(data.amount),
      status,
      raw: data,
    };
  }

  /** HMAC-SHA512 of the raw body, hex-encoded, in X-Topify-Signature. */
  verifyWebhookSignature(rawBody: string, signatureHeader: string | null): WebhookVerificationResult {
    if (!env.TOPIFY_WEBHOOK_SECRET || !signatureHeader) return { valid: false, event: null };

    const expected = crypto.createHmac("sha512", env.TOPIFY_WEBHOOK_SECRET).update(rawBody).digest("hex");
    const valid = timingSafeEqualStrings(expected, signatureHeader.trim());

    let event: unknown = null;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return { valid: false, event: null };
    }
    return { valid, event };
  }
}
