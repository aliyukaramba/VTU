import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { recipientGroups, recipientGroupMembers } from "@/lib/db/schema";
import { normalizeNigerianPhone } from "@/lib/security/phone";

async function loadOwnedGroup(groupId: string, userId: string) {
  const group = await db.query.recipientGroups.findFirst({ where: eq(recipientGroups.id, groupId) });
  if (!group || group.userId !== userId) return null;
  return group;
}

const addSchema = z.object({ phoneNumber: z.string().min(1), name: z.string().optional() });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const group = await loadOwnedGroup(params.id, session.user.id);
  if (!group) return NextResponse.json({ error: "Group not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = addSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 422 });

  const normalized = normalizeNigerianPhone(parsed.data.phoneNumber);
  if (!normalized) return NextResponse.json({ error: "Invalid phone number" }, { status: 422 });

  try {
    const [member] = await db
      .insert(recipientGroupMembers)
      .values({ groupId: group.id, phoneNumber: parsed.data.phoneNumber, normalizedPhoneNumber: normalized, name: parsed.data.name })
      .returning();
    return NextResponse.json(member, { status: 201 });
  } catch (err) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "23505") {
      return NextResponse.json({ error: "This number is already in the group" }, { status: 409 });
    }
    throw err;
  }
}

const removeSchema = z.object({ memberId: z.string().min(1) });

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const group = await loadOwnedGroup(params.id, session.user.id);
  if (!group) return NextResponse.json({ error: "Group not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = removeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 422 });

  await db
    .delete(recipientGroupMembers)
    .where(and(eq(recipientGroupMembers.id, parsed.data.memberId), eq(recipientGroupMembers.groupId, group.id)));

  return NextResponse.json({ removed: true });
}
