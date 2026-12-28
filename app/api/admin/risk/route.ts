import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { riskEvents } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { validationResponse } from "@/lib/http/validation";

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
  resolution: z.string().trim().min(3, "Add a short note saying how this was handled.").max(280, "Keep the note under 280 characters."),
  // Whether the flag was a real case or a false alarm. Kept in details so tuning can use it later.
  verdict: z.enum(["REAL_CASE", "FALSE_ALARM"]).optional(),
});

export const POST = withAdminAuth("MANAGE_RISK", async (req, session) => {
  const body = await req.json().catch(() => null);
  const parsed = resolveSchema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }

  const event = await db.query.riskEvents.findFirst({ where: eq(riskEvents.id, parsed.data.riskEventId) });
  if (!event) return NextResponse.json({ error: "Risk event not found" }, { status: 404 });
  if (event.resolvedAt) return NextResponse.json({ error: "This risk event is already resolved" }, { status: 409 });

  await db
    .update(riskEvents)
    .set({
      resolvedAt: new Date().toISOString(),
      resolvedByUserId: session.user.id,
      // Kept on the event so the Resolved view can show what was decided and why.
      details: {
        ...(event.details ?? {}),
        resolutionNote: parsed.data.resolution,
        ...(parsed.data.verdict ? { verdict: parsed.data.verdict } : {}),
      },
    })
    .where(eq(riskEvents.id, event.id));

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "RISK_EVENT_RESOLVED",
    entity: "risk_event",
    entityId: event.id,
    metadata: { resolution: parsed.data.resolution, verdict: parsed.data.verdict ?? null },
  });

  return NextResponse.json({ resolved: true });
});
