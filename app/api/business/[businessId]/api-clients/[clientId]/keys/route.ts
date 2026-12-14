import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { requireBusinessPermission, BUSINESS_PERMISSIONS, ForbiddenError } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { apiClients, apiKeys } from "@/lib/db/schema";
import { generateApiKey } from "@/lib/security/api-keys";
import { recordAuditLog } from "@/lib/security/audit";
import { validationResponse } from "@/lib/http/validation";
import { businessHasLiveAccess } from "@/lib/api-live/access";

const schema = z.object({
  environment: z.enum(["TEST", "LIVE"]),
  // Only the permissions the /api/v1 routes actually check. An API key must never be
  // able to carry MANAGE_TEAM / MANAGE_API / etc. — those are dashboard-only.
  permissions: z.array(z.enum(["MAKE_TRANSACTION", "VIEW_TRANSACTIONS", "VIEW_WALLET"])).min(1),
});

export async function POST(
  req: Request,
  props: { params: Promise<{ businessId: string; clientId: string }> }
) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
    await requireBusinessPermission(session.user.id, params.businessId, BUSINESS_PERMISSIONS.MANAGE_API);
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const client = await db.query.apiClients.findFirst({ where: eq(apiClients.id, params.clientId) });
  if (!client || client.businessId !== params.businessId) {
    return NextResponse.json({ error: "API client not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }

  if (parsed.data.environment === "LIVE" && !(await businessHasLiveAccess(params.businessId))) {
    return NextResponse.json(
      { error: "Live keys need approved live access. Apply for live access on this page first." },
      { status: 403 }
    );
  }

  const generated = generateApiKey(parsed.data.environment);

  await db.insert(apiKeys).values({
    apiClientId: client.id,
    environment: parsed.data.environment,
    keyPrefix: generated.keyPrefix,
    keyHash: generated.keyHash,
    permissions: parsed.data.permissions,
  });

  await recordAuditLog({
    actor: `USER:${session.user.id}`,
    action: "API_KEY_CREATED",
    entity: "api_client",
    entityId: client.id,
    metadata: { environment: parsed.data.environment, keyPrefix: generated.keyPrefix },
  });

  // The ONLY time the full key is ever returned — spec §27: "Display
  // the full key only once when generated." It is not retrievable
  // after this response; only keyPrefix is shown from here on.
  return NextResponse.json(
    { fullKey: generated.fullKey, keyPrefix: generated.keyPrefix, environment: parsed.data.environment },
    { status: 201 }
  );
}
