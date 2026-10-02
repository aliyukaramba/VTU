import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { providers } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { invalidateProviderAvailability } from "@/lib/providers/availability";

export const dynamic = "force-dynamic";

const schema = z.object({
  isEnabled: z.boolean(),
  reason: z.string().trim().min(5).max(280),
});

/**
 * Provider kill switch. Disabling stops NEW purchases routed to this
 * provider (assertServiceAvailable checks it before any money moves, so
 * customers are told they were not charged). Purchases already in flight
 * finish and reconcile normally.
 */
export const PATCH = withAdminAuth<{ id: string }>("MANAGE_PROVIDERS", async (req, session, { params }) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const provider = await db.query.providers.findFirst({ where: eq(providers.id, params.id) });
  if (!provider) return NextResponse.json({ error: "Provider not found" }, { status: 404 });
  if (provider.isEnabled === parsed.data.isEnabled) {
    return NextResponse.json({ error: `${provider.name} is already ${provider.isEnabled ? "enabled" : "disabled"}` }, { status: 409 });
  }

  await db.update(providers).set({ isEnabled: parsed.data.isEnabled, updatedAt: new Date() }).where(eq(providers.id, provider.id));
  invalidateProviderAvailability(provider.name);

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: parsed.data.isEnabled ? "PROVIDER_ENABLED" : "PROVIDER_DISABLED",
    entity: "provider",
    entityId: provider.id,
    metadata: { name: provider.name, reason: parsed.data.reason },
  });

  return NextResponse.json({ ok: true });
});
