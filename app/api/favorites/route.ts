import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { favorites } from "@/lib/db/schema";
import { normalizeNigerianPhone } from "@/lib/security/phone";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

const KINDS = ["PHONE", "DATA_PLAN", "METER", "CABLE_ACCOUNT"] as const;

export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const rows = await db.select().from(favorites).where(eq(favorites.userId, session.user.id)).orderBy(desc(favorites.createdAt));
  return NextResponse.json({ data: rows });
}

const addSchema = z.object({
  kind: z.enum(KINDS),
  label: z.string().min(1).max(80),
  value: z.string().min(1).max(64),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = addSchema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);

  let value = parsed.data.value;
  if (parsed.data.kind === "PHONE") {
    const normalized = normalizeNigerianPhone(value);
    if (!normalized) return NextResponse.json({ error: "That phone number doesn't look right. Use a Nigerian number like 08012345678." }, { status: 422 });
    value = normalized;
  }

  const [row] = await db
    .insert(favorites)
    .values({ userId: session.user.id, kind: parsed.data.kind, label: parsed.data.label, value })
    .onConflictDoNothing()
    .returning();

  return NextResponse.json(row ?? { alreadySaved: true }, { status: row ? 201 : 200 });
}

const deleteSchema = z.object({ id: z.string().min(1) });

export async function DELETE(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);

  // Scoped to the caller's own rows — someone else's favorite id is a silent no-op.
  await db.delete(favorites).where(and(eq(favorites.id, parsed.data.id), eq(favorites.userId, session.user.id)));
  return NextResponse.json({ removed: true });
}
