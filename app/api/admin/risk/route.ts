import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { riskEvents } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth("MANAGE_RISK", async (req) => {
  const url = new URL(req.url);
  const unresolvedOnly = url.searchParams.get("unresolved") !== "false";

  const rows = await db
    .select()
    .from(riskEvents)
    .where(unresolvedOnly ? isNull(riskEvents.resolvedAt) : undefined)
    .orderBy(desc(riskEvents.createdAt))
    .limit(100);

  return NextResponse.json({ data: rows });
});

const resolveSchema = z.object({
  riskEventId: z.string().min(1),
  resolution: z.string().min(3),
});

export const POST = withAdminAuth("MANAGE_RISK", async (req, session) => {
  const body = await req.json().catch(() => null);
  const parsed = resolveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const event = await db.query.riskEvents.findFirst({ where: eq(riskEvents.id, parsed.data.riskEventId) });
  if (!event) return NextResponse.json({ error: "Risk event not found" }, { status: 404 });
  if (event.resolvedAt) return NextResponse.json({ error: "This risk event is already resolved" }, { status: 409 });

  await db
    .update(riskEvents)
    .set({ resolvedAt: new Date().toISOString(), resolvedByUserId: session.user.id })
    .where(eq(riskEvents.id, event.id));

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "RISK_EVENT_RESOLVED",
    entity: "risk_event",
    entityId: event.id,
    metadata: { resolution: parsed.data.resolution },
  });

  return NextResponse.json({ resolved: true });
});
