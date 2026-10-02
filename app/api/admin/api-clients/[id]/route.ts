import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiClients } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  // Suspending a client blocks every one of its keys immediately — the
  // API auth check reads isActive on each request, there is no cache.
  isActive: z.boolean().optional(),
  rateLimitPerMinute: z.number().int().min(1).max(10_000).optional(),
  ipAllowlist: z.array(z.string().trim().ip()).max(50).optional(),
  reason: z.string().trim().min(3).max(280),
});

export const PATCH = withAdminAuth<{ id: string }>("MANAGE_API_CLIENTS", async (req, session, { params }) => {
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }
  const { reason, ...changes } = parsed.data;
  if (Object.keys(changes).length === 0) return NextResponse.json({ error: "Nothing to update" }, { status: 422 });

  const client = await db.query.apiClients.findFirst({ where: eq(apiClients.id, params.id) });
  if (!client) return NextResponse.json({ error: "API client not found" }, { status: 404 });

  const actor = `ADMIN:${session.user.id}`;
  await db.update(apiClients).set(changes).where(eq(apiClients.id, params.id));

  if (changes.isActive !== undefined && changes.isActive !== client.isActive) {
    await recordAuditLog({
      actor,
      action: changes.isActive ? "API_CLIENT_REACTIVATED" : "API_CLIENT_SUSPENDED",
      entity: "api_client",
      entityId: params.id,
      metadata: { reason, businessId: client.businessId },
    });
  }

  if (changes.rateLimitPerMinute !== undefined || changes.ipAllowlist !== undefined) {
    await recordAuditLog({
      actor,
      action: "API_CLIENT_LIMITS_UPDATED",
      entity: "api_client",
      entityId: params.id,
      metadata: {
        reason,
        businessId: client.businessId,
        rateLimitPerMinute: { from: client.rateLimitPerMinute, to: changes.rateLimitPerMinute ?? client.rateLimitPerMinute },
        ipAllowlist: { from: client.ipAllowlist ?? [], to: changes.ipAllowlist ?? client.ipAllowlist ?? [] },
      },
    });
  }

  return NextResponse.json({ ok: true });
});
