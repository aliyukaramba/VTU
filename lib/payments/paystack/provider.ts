import crypto from "crypto";
import { env } from "@/lib/env";
import type {
  InitializePaymentParams,
  InitializePaymentResult,
  PaymentProvider,
  VerifyPaymentResult,
  WebhookVerificationResult,
} from "@/lib/payments/types";

const PAYSTACK_BASE_URL = "https://api.paystack.co";

interface PaystackInitializeResponse {
  status: boolean;
  message: string;
  data?: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

interface PaystackVerifyResponse {
  status: boolean;
  message: string;
  data?: {
    reference: string;
    amount: number; // kobo — Paystack already uses kobo natively, unlike Amigo's assumed-naira responses
    status: "success" | "failed" | "abandoned";
    metadata?: Record<string, unknown>;
  };
}

/**
 * https://paystack.com/docs/payments/accept-payments — Initialize
 * Transaction + Verify Transaction endpoints. Paystack's `amount` field
 * is already in kobo, which conveniently matches our internal
 * representation exactly (no conversion needed, unlike the Amigo
 * client where naira-vs-kobo has to be assumed and verified).
 */
export class PaystackProvider implements PaymentProvider {
  readonly name = "PAYSTACK";

  private get secretKey(): string {
    if (!env.PAYSTACK_SECRET_KEY) {
      throw new Error("PAYSTACK_SECRET_KEY is not configured");
    }
    return env.PAYSTACK_SECRET_KEY;
  }

  async initialize(params: InitializePaymentParams): Promise<InitializePaymentResult> {
    const res = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: params.email,
        amount: params.amountKobo, // already kobo
        reference: params.internalReference,
        callback_url: params.callbackUrl,
        metadata: params.metadata,
      }),
    });

    const body = (await res.json()) as PaystackInitializeResponse;
    if (!res.ok || !body.status || !body.data) {
      throw new Error(`Paystack initialize failed: ${body.message}`);
    }

    return {
      authorizationUrl: body.data.authorization_url,
      accessCode: body.data.access_code,
      providerReference: body.data.reference,
    };
  }

  async verify(providerReference: string): Promise<VerifyPaymentResult> {
    const res = await fetch(
      `${PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(providerReference)}`,
      { headers: { Authorization: `Bearer ${this.secretKey}` } }
    );

    const body = (await res.json()) as PaystackVerifyResponse;
    if (!res.ok || !body.status || !body.data) {
      throw new Error(`Paystack verify failed: ${body.message}`);
    }

    const statusMap: Record<string, VerifyPaymentResult["status"]> = {
      success: "SUCCESS",
      failed: "FAILED",
      abandoned: "FAILED",
    };

    return {
      providerReference: body.data.reference,
      internalReference: body.data.reference, // we set reference === our internalReference at init time
      amountKobo: body.data.amount,
      status: statusMap[body.data.status] ?? "PENDING",
      raw: body.data as unknown as Record<string, unknown>,
    };
  }

  /**
   * Paystack signs webhooks as HMAC-SHA256(rawBody, secretKey) — NOT a
   * separate webhook secret, the same secret key used for API calls
   * (unusual vs. most gateways, but that's what Paystack documents).
   * `rawBody` MUST be the exact bytes received, before any JSON.parse —
   * re-serializing and re-signing a parsed body will not match.
   */
  verifyWebhookSignature(rawBody: string, signatureHeader: string | null): WebhookVerificationResult {
    if (!signatureHeader) return { valid: false, event: null };

    const expected = crypto.createHmac("sha512", this.secretKey).update(rawBody).digest("hex");
    const valid = timingSafeEqualStrings(expected, signatureHeader);

    let event: unknown = null;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return { valid: false, event: null };
    }

    return { valid, event };
  }
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
