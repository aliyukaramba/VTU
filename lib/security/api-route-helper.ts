import { NextResponse } from "next/server";
import { reportServerError } from "@/lib/bug-reports/report";
import { authenticateApiRequest, recordApiUsage, ApiAuthError, type AuthenticatedApiContext } from "./api-auth";
import { InsufficientFundsError, WalletFrozenError } from "@/lib/wallet/errors";
import { ServiceUnavailableError } from "@/lib/settings/service";

type RouteHandler = (req: Request, ctx: AuthenticatedApiContext) => Promise<NextResponse>;

/**
 * Every /api/v1/** route should be `export const POST = withApiAuth("/api/v1/...", async (req, ctx) => {...})`.
 * Handles: authentication, api_usage logging (always, even on error),
 * and mapping the wallet-layer errors to the right HTTP status without
 * every route re-writing the same three catch clauses.
 */
export function withApiAuth(endpointLabel: string, handler: RouteHandler) {
  return async function (req: Request): Promise<NextResponse> {
    const start = Date.now();
    let statusCode = 500;
    let apiKeyId: string | undefined;

    try {
      const ctx = await authenticateApiRequest(req);
      apiKeyId = ctx.apiKeyId;

      const response = await handler(req, ctx);
      statusCode = response.status;
      return response;
    } catch (err) {
      if (err instanceof ApiAuthError) {
        statusCode = err.status;
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      if (err instanceof InsufficientFundsError) {
        statusCode = 402;
        return NextResponse.json({ error: "Insufficient business wallet balance" }, { status: 402 });
      }
      if (err instanceof WalletFrozenError) {
        statusCode = 403;
        return NextResponse.json({ error: "This business wallet is currently restricted" }, { status: 403 });
      }
      if (err instanceof ServiceUnavailableError) {
        statusCode = 503;
        return NextResponse.json({ error: err.userMessage, retryable: true, charged: false }, { status: 503 });
      }
      statusCode = 500;
      console.error(`[${endpointLabel}] unexpected error`, err);
      await reportServerError(endpointLabel, err);
      return NextResponse.json({ error: "Internal error" }, { status: 500 });
    } finally {
      if (apiKeyId) {
        await recordApiUsage({
          apiKeyId,
          endpoint: endpointLabel,
          method: req.method,
          statusCode,
          latencyMs: Date.now() - start,
        });
      }
    }
  };
}
