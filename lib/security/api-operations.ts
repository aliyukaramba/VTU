import crypto from "crypto";
import { NextResponse } from "next/server";
import { ApiAuthError, type AuthenticatedApiContext } from "./api-auth";
import { withIdempotencyGuard } from "@/lib/transactions/idempotency-guard";
import type { PurchaseResult } from "@/lib/transactions/finalize";
import { getOrCreateWallet } from "@/lib/wallet/service";
import { dispatchWebhookEvent, type WebhookEvent } from "@/lib/webhooks/dispatch";
import { tagTransactionChannel } from "@/lib/analytics/channel";
import { checkLowBalanceAndNotify } from "@/lib/webhooks/low-balance";
import { ProviderHttpError, ProviderTimeoutError, ProviderValidationError } from "@/lib/providers/errors";

/**
 * Shared behaviour for every /api/v1 purchase route, so the rules are written once:
 *
 * - TEST keys never reach a provider and never touch a wallet. They get a simulated success whose
 *   transactionId is derived from the Idempotency-Key, so retries return the same id.
 * - LIVE keys debit the business wallet through the idempotency guard, then fire webhooks.
 * - Errors thrown by the purchase engines become customer-safe 4xx responses (see mapPurchaseError).
 */

export const IDEMPOTENCY_KEY_MAX_LENGTH = 255;

/** Returns the Idempotency-Key, or throws a 400 ApiAuthError when it is missing or unusable. */
export function requireIdempotencyKey(req: Request): string {
  const key = req.headers.get("idempotency-key")?.trim();
  if (!key) throw new ApiAuthError(400, "Idempotency-Key header is required");
  if (key.length > IDEMPOTENCY_KEY_MAX_LENGTH) {
    throw new ApiAuthError(400, `Idempotency-Key must be ${IDEMPOTENCY_KEY_MAX_LENGTH} characters or fewer`);
  }
  return key;
}

const EVENT_BY_STATUS: Record<PurchaseResult["status"], WebhookEvent> = {
  SUCCESS: "transaction.success",
  FAILED: "transaction.failed",
  PENDING_RECONCILIATION: "transaction.pending",
};

const MESSAGE_BY_STATUS: Record<PurchaseResult["status"], string> = {
  SUCCESS: "Purchase successful.",
  FAILED: "This purchase was not completed and any charge was refunded.",
  PENDING_RECONCILIATION: "This purchase is still being confirmed with the provider.",
};

export interface ApiPurchaseBody {
  transactionId: string;
  status: PurchaseResult["status"];
  amountKobo: number;
  environment: "TEST" | "LIVE";
  message: string;
}

function toBody(result: PurchaseResult, environment: "TEST" | "LIVE"): ApiPurchaseBody {
  return {
    transactionId: result.transactionId,
    status: result.status,
    amountKobo: result.amountKobo,
    environment,
    message: MESSAGE_BY_STATUS[result.status],
  };
}

/** Deterministic simulated id for TEST keys: the same Idempotency-Key always yields the same id. */
function simulatedTransactionId(idempotencyKey: string): string {
  const digest = crypto.createHash("sha256").update(`test:${idempotencyKey}`).digest("hex");
  return `sim_${digest.slice(0, 24)}`;
}

/**
 * Runs one purchase for an authenticated API context and returns the HTTP response.
 * `run` receives the business wallet id and must use `idempotencyKey` for its transaction row.
 */
export async function settleApiPurchase(params: {
  ctx: AuthenticatedApiContext;
  idempotencyKey: string;
  amountKobo: number;
  run: (walletId: string) => Promise<PurchaseResult>;
}): Promise<NextResponse> {
  const { ctx, idempotencyKey, amountKobo } = params;

  if (ctx.environment === "TEST") {
    const simulated: PurchaseResult = {
      transactionId: simulatedTransactionId(idempotencyKey),
      status: "SUCCESS",
      amountKobo,
      providerMessage: "Simulated by a TEST API key. No provider was called and no money moved.",
    };
    const body = toBody(simulated, "TEST");
    await dispatchWebhookEvent(ctx.businessId, EVENT_BY_STATUS.SUCCESS, { ...body, test: true });
    return NextResponse.json(body, { status: 200 });
  }

  const wallet = await getOrCreateWallet("BUSINESS", ctx.businessId);
  const result = await mapPurchaseError(() =>
    withIdempotencyGuard(idempotencyKey, () => params.run(wallet.id))
  );

  await tagTransactionChannel(result.transactionId, "API");

  await dispatchWebhookEvent(ctx.businessId, EVENT_BY_STATUS[result.status], {
    transactionId: result.transactionId,
    status: result.status,
    amountKobo: result.amountKobo,
    environment: "LIVE",
  });
  await checkLowBalanceAndNotify(ctx.businessId, wallet.id);

  // 200 means the request was processed (check `status`, which may be FAILED); 202 means still being confirmed.
  return NextResponse.json(toBody(result, "LIVE"), { status: result.status === "PENDING_RECONCILIATION" ? 202 : 200 });
}

/** Converts known input errors thrown by the purchase engines into 4xx ApiAuthErrors (which withApiAuth renders). */
async function mapPurchaseError<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof Error) {
      const msg = err.message;
      if (msg.startsWith("Invalid Nigerian phone number")) throw new ApiAuthError(422, "phoneNumber is not a valid Nigerian number");
      if (msg.startsWith("Invalid meter number")) throw new ApiAuthError(422, "meterNumber is not valid");
      if (msg.startsWith("Invalid smartcard")) throw new ApiAuthError(422, "smartcardNumber is not valid");
      if (msg.startsWith("Unknown or unavailable")) throw new ApiAuthError(404, "The requested product is not available");
      if (msg.includes(" is not a ") && msg.startsWith("Package ")) {
        throw new ApiAuthError(422, "The package does not belong to the selected cable provider");
      }
    }
    throw err;
  }
}

/**
 * Wraps a name lookup (meter or smartcard) so provider failures become clear API errors.
 * A validation error means the provider rejected the number; a timeout or HTTP error says nothing about it.
 */
export async function runVerification<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ProviderValidationError) throw new ApiAuthError(422, err.message);
    if (err instanceof ProviderTimeoutError || err instanceof ProviderHttpError) {
      throw new ApiAuthError(503, "The provider could not be reached right now. Please retry shortly.");
    }
    throw err;
  }
}
