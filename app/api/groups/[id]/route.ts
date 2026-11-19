import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { recipientGroups, recipientGroupMembers } from "@/lib/db/schema";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

async function loadOwnedGroup(groupId: string, userId: string) {
  const group = await db.query.recipientGroups.findFirst({ where: eq(recipientGroups.id, groupId) });
  if (!group || group.userId !== userId) return null;
  return group;
}

export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const group = await loadOwnedGroup(params.id, session.user.id);
  if (!group) return NextResponse.json({ error: "We couldn't find that group." }, { status: 404 });

  const members = await db.select().from(recipientGroupMembers).where(eq(recipientGroupMembers.groupId, group.id));
  return NextResponse.json({ ...group, members });
}

const renameSchema = z.object({ name: z.string().min(1).max(100) });

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const group = await loadOwnedGroup(params.id, session.user.id);
  if (!group) return NextResponse.json({ error: "We couldn't find that group." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = renameSchema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);

  await db.update(recipientGroups).set({ name: parsed.data.name }).where(eq(recipientGroups.id, group.id));
  return NextResponse.json({ renamed: true });
}

export async function DELETE(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const group = await loadOwnedGroup(params.id, session.user.id);
  if (!group) return NextResponse.json({ error: "We couldn't find that group." }, { status: 404 });

  await db.delete(recipientGroups).where(eq(recipientGroups.id, group.id));
  return NextResponse.json({ deleted: true });
}
