import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiClients, apiKeys } from "@/lib/db/schema";
import { hashApiKey } from "./api-keys";
import { checkRateLimit } from "@/lib/rate-limit/limiter";

export class ApiAuthError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "ApiAuthError";
  }
}

export interface AuthenticatedApiContext {
  apiClientId: string;
  businessId: string;
  apiKeyId: string;
  environment: "TEST" | "LIVE";
  permissions: string[];
}

/**
 * Call at the top of every /api/v1/** route. Deliberately throws
 * ApiAuthError (mapped to the right HTTP status by the route) rather
 * than returning null, so a route can never accidentally fall through
 * and process a request as if it were authenticated (spec §65: a
 * client must never reach another business's data).
 */
export async function authenticateApiRequest(req: Request): Promise<AuthenticatedApiContext> {
  const authHeader = req.headers.get("authorization");
  const bearerKey = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  if (!bearerKey) {
    throw new ApiAuthError(401, "Missing Authorization: Bearer <key> header");
  }

  const keyHash = hashApiKey(bearerKey);
  const keyRow = await db.query.apiKeys.findFirst({ where: eq(apiKeys.keyHash, keyHash) });
  if (!keyRow || keyRow.status !== "ACTIVE") {
    throw new ApiAuthError(401, "Invalid or revoked API key");
  }

  const clientRow = await db.query.apiClients.findFirst({ where: eq(apiClients.id, keyRow.apiClientId) });
  if (!clientRow || !clientRow.isActive) {
    throw new ApiAuthError(401, "This API client is not active");
  }

  const allowlist = clientRow.ipAllowlist ?? [];
  if (allowlist.length > 0) {
    const requestIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (!requestIp || !allowlist.includes(requestIp)) {
      throw new ApiAuthError(403, "Request IP is not on this client's allowlist");
    }
  }

  const rate = await checkRateLimit(`api-client:${clientRow.id}`, clientRow.rateLimitPerMinute, 60);
  if (!rate.allowed) {
    throw new ApiAuthError(429, "Rate limit exceeded for this API client");
  }

  // Best-effort, fire-and-forget — a failure to bump lastUsedAt should
  // never block or fail the actual API call.
  db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, keyRow.id)).catch((err) => {
    console.error("[api-auth] failed to update lastUsedAt", err);
  });

  return {
    apiClientId: clientRow.id,
    businessId: clientRow.businessId,
    apiKeyId: keyRow.id,
    environment: keyRow.environment,
    permissions: keyRow.permissions,
  };
}

/** Records one line in api_usage — call from a `finally` block in each v1 route so it's logged regardless of outcome. */
export async function recordApiUsage(params: {
  apiKeyId: string;
  endpoint: string;
  method: string;
  statusCode: number;
  latencyMs: number;
  ipAddress?: string;
}): Promise<void> {
  const { apiUsage } = await import("@/lib/db/schema");
  try {
    await db.insert(apiUsage).values(params);
  } catch (err) {
    console.error("[api-auth] failed to record api_usage", err);
  }
}
