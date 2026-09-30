import crypto from "crypto";
import { env } from "@/lib/env";
import type {
  InitializePaymentParams,
  InitializePaymentResult,
  PaymentProvider,
  VerifyPaymentResult,
  WebhookVerificationResult,
} from "@/lib/payments/types";

const FLW_BASE_URL = "https://api.flutterwave.com/v3";

interface FlwInitializeResponse {
  status: string; // "success" | "error"
  message: string;
  data?: { link: string };
}

interface FlwVerifyResponse {
  status: string;
  message: string;
  data?: {
    tx_ref: string;
    flw_ref: string;
    amount: number; // naira — Flutterwave's amount field is NOT in kobo, unlike Paystack
    currency: string;
    status: "successful" | "failed" | "pending";
  };
}

/**
 * Flutterwave's v3 API is documented (developer.flutterwave.com), and
 * this follows that documented shape more closely than the
 * ClubKonnect client does — but it has NOT been run against a real
 * Flutterwave account in this build, so treat the exact response field
 * names as needing a sandbox confirmation pass before production use,
 * same as every other integration in this project.
 *
 * Key gotcha this client exists partly to isolate: Flutterwave amounts
 * are in NAIRA, not kobo — the opposite of Paystack. Get this wrong and
 * every funding is off by 100x. See lib/payments/service.ts, which
 * always passes/reads kobo — the conversion happens only inside this
 * file.
 */
export class FlutterwaveProvider implements PaymentProvider {
  readonly name = "FLUTTERWAVE";

  private get secretKey(): string {
    if (!env.FLUTTERWAVE_SECRET_KEY) throw new Error("FLUTTERWAVE_SECRET_KEY is not configured");
    return env.FLUTTERWAVE_SECRET_KEY;
  }
  private get webhookSecret(): string {
    if (!env.FLUTTERWAVE_WEBHOOK_SECRET) throw new Error("FLUTTERWAVE_WEBHOOK_SECRET is not configured");
    return env.FLUTTERWAVE_WEBHOOK_SECRET;
  }

  async initialize(params: InitializePaymentParams): Promise<InitializePaymentResult> {
    const res = await fetch(`${FLW_BASE_URL}/payments`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.secretKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        tx_ref: params.internalReference,
        amount: (params.amountKobo / 100).toFixed(2), // kobo -> naira for Flutterwave
        currency: "NGN",
        redirect_url: params.callbackUrl,
        customer: { email: params.email },
        meta: params.metadata,
      }),
    });

    const body = (await res.json()) as FlwInitializeResponse;
    if (!res.ok || body.status !== "success" || !body.data) {
      throw new Error(`Flutterwave initialize failed: ${body.message}`);
    }

    return { authorizationUrl: body.data.link, accessCode: null, providerReference: params.internalReference };
  }

  async verify(providerReference: string): Promise<VerifyPaymentResult> {
    // Flutterwave's own transaction id (not our tx_ref) is required for
    // the verify-by-id endpoint; verifying by tx_ref uses a different
    // path. This uses the tx_ref path since that's what we control.
    const res = await fetch(
      `${FLW_BASE_URL}/transactions/verify_by_reference?tx_ref=${encodeURIComponent(providerReference)}`,
      { headers: { Authorization: `Bearer ${this.secretKey}` } }
    );

    const body = (await res.json()) as FlwVerifyResponse;
    if (!res.ok || body.status !== "success" || !body.data) {
      throw new Error(`Flutterwave verify failed: ${body.message}`);
    }

    const statusMap: Record<string, VerifyPaymentResult["status"]> = { successful: "SUCCESS", failed: "FAILED" };

    return {
      providerReference: body.data.tx_ref,
      internalReference: body.data.tx_ref,
      amountKobo: Math.round(body.data.amount * 100), // naira -> kobo
      status: statusMap[body.data.status] ?? "PENDING",
      raw: body.data as unknown as Record<string, unknown>,
    };
  }

  /**
   * Flutterwave signs webhooks with a static "verif-hash" header that
   * must equal your configured webhook secret verbatim — NOT an HMAC of
   * the body like Paystack/most gateways. This is genuinely how their
   * documented webhook verification works, but it's a weaker scheme
   * (no binding to the payload), so confirm it hasn't changed before
   * relying on it.
   */
  verifyWebhookSignature(rawBody: string, signatureHeader: string | null): WebhookVerificationResult {
    if (!signatureHeader) return { valid: false, event: null };

    const expected = Buffer.from(this.webhookSecret);
    const got = Buffer.from(signatureHeader);
    const valid = expected.length === got.length && crypto.timingSafeEqual(expected, got);

    let event: unknown = null;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return { valid: false, event: null };
    }
    return { valid, event };
  }
}
