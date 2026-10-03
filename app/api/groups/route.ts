import { NextResponse } from "next/server";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { recipientGroups, recipientGroupMembers } from "@/lib/db/schema";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const groups = await db
    .select({
      id: recipientGroups.id,
      name: recipientGroups.name,
      createdAt: recipientGroups.createdAt,
      memberCount: sql<number>`count(${recipientGroupMembers.id})::int`,
    })
    .from(recipientGroups)
    .leftJoin(recipientGroupMembers, eq(recipientGroupMembers.groupId, recipientGroups.id))
    .where(eq(recipientGroups.userId, session.user.id))
    .groupBy(recipientGroups.id);

  return NextResponse.json({ data: groups });
}

const createSchema = z.object({ name: z.string().min(1).max(100) });

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }

  const [group] = await db.insert(recipientGroups).values({ userId: session.user.id, name: parsed.data.name }).returning();
  return NextResponse.json(group, { status: 201 });
}
