import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { requireBusinessPermission, BUSINESS_PERMISSIONS, ForbiddenError } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { apiClients } from "@/lib/db/schema";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { businessId: string } }) {
  let session;
  try {
    session = await requireSession();
    await requireBusinessPermission(session.user.id, params.businessId, BUSINESS_PERMISSIONS.VIEW_TRANSACTIONS);
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const clients = await db.query.apiClients.findMany({ where: eq(apiClients.businessId, params.businessId) });
  return NextResponse.json({ data: clients });
}

const schema = z.object({ name: z.string().min(2).max(120) });

export async function POST(req: Request, { params }: { params: { businessId: string } }) {
  let session;
  try {
    session = await requireSession();
    await requireBusinessPermission(session.user.id, params.businessId, BUSINESS_PERMISSIONS.MANAGE_API);
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const [client] = await db.insert(apiClients).values({ businessId: params.businessId, name: parsed.data.name }).returning();

  await recordAuditLog({
    actor: `USER:${session.user.id}`,
    action: "API_CLIENT_CREATED",
    entity: "api_client",
    entityId: client?.id ?? "unknown",
  });

  return NextResponse.json(client, { status: 201 });
}
