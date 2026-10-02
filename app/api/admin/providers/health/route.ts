import { NextResponse } from "next/server";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { getProviderOverview, lastHealthCheckAt } from "@/lib/admin/providers";
import { runProviderHealthChecks } from "@/lib/providers/health";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

const COOLDOWN_MS = 30_000;

/**
 * Spec §31: status, wallet balance, success rate, response time. Reads
 * the last logged snapshot rather than probing the live provider on
 * every dashboard load.
 */
export const GET = withAdminAuth("MANAGE_PROVIDERS", async () => {
  const data = (await getProviderOverview()).map((p) => ({
    id: p.id,
    name: p.name,
    isPrimary: p.isPrimary,
    isEnabled: p.isEnabled,
    health: p.health,
  }));
  return NextResponse.json({ data });
});

/**
 * "Check now": probes the live provider and records a fresh snapshot.
 * A 30s cooldown stops a stuck button or an eager admin from hammering
 * the provider's API (and burning its rate limit) with probes.
 */
export const POST = withAdminAuth("MANAGE_PROVIDERS", async (_req, session) => {
  const last = await lastHealthCheckAt();
  if (last && Date.now() - last.getTime() < COOLDOWN_MS) {
    const wait = Math.ceil((COOLDOWN_MS - (Date.now() - last.getTime())) / 1000);
    return NextResponse.json({ error: `Checked a moment ago. Try again in ${wait}s.` }, { status: 429 });
  }

  const results = await runProviderHealthChecks();

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "PROVIDER_HEALTH_CHECK_RUN",
    entity: "provider",
    entityId: results.map((r) => r.provider).join(",") || "none",
    metadata: { results },
  });

  return NextResponse.json({ ok: true, results });
});
