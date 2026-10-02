import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiKeys } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

const schema = z.object({ reason: z.string().trim().min(3).max(280) });

/**
 * Revoke one key. Irreversible by design: a leaked key should never be
 * "un-revoked" — the business issues a new one. Auth reads key status on
 * every request, so this takes effect immediately.
 */
export const DELETE = withAdminAuth<{ id: string; keyId: string }>("MANAGE_API_CLIENTS", async (req, session, { params }) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a reason (at least 3 characters)" }, { status: 422 });

  const key = await db.query.apiKeys.findFirst({
    where: and(eq(apiKeys.id, params.keyId), eq(apiKeys.apiClientId, params.id)),
  });
  if (!key) return NextResponse.json({ error: "API key not found" }, { status: 404 });
  if (key.status === "REVOKED") return NextResponse.json({ error: "This key is already revoked" }, { status: 409 });

  await db
    .update(apiKeys)
    .set({ status: "REVOKED", revokedAt: new Date(), revokedByUserId: session.user.id })
    .where(eq(apiKeys.id, key.id));

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "API_KEY_REVOKED",
    entity: "api_key",
    entityId: key.id,
    metadata: { reason: parsed.data.reason, apiClientId: params.id, keyPrefix: key.keyPrefix, environment: key.environment },
  });

  return NextResponse.json({ ok: true });
});
