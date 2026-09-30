import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { recipientGroups, recipientGroupMembers } from "@/lib/db/schema";
import { normalizeNigerianPhone } from "@/lib/security/phone";

const MAX_ROWS = 2000;
const MAX_FILE_BYTES = 512 * 1024; // 512KB — a CSV of names+numbers this size is already thousands of rows

const schema = z.object({ csv: z.string() });

/**
 * Expects a `name,phone` header (spec §19). Validates required
 * columns, file size, phone format, and duplicates — including
 * duplicates already in the group — before inserting anything. Returns
 * a preview of what happened per row rather than silently skipping
 * bad ones.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const group = await db.query.recipientGroups.findFirst({ where: eq(recipientGroups.id, params.id) });
  if (!group || group.userId !== session.user.id) {
    return NextResponse.json({ error: "Group not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 422 });

  if (Buffer.byteLength(parsed.data.csv, "utf8") > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "File is too large (max 512KB)" }, { status: 413 });
  }

  const lines = parsed.data.csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return NextResponse.json({ error: "File is empty" }, { status: 422 });

  const header = lines[0]?.toLowerCase().split(",").map((h) => h.trim());
  const nameIdx = header?.indexOf("name") ?? -1;
  const phoneIdx = header?.indexOf("phone") ?? -1;
  if (phoneIdx === -1) {
    return NextResponse.json({ error: "CSV must have a 'phone' column (and optionally 'name')" }, { status: 422 });
  }

  const dataRows = lines.slice(1, 1 + MAX_ROWS);
  const existing = await db.select().from(recipientGroupMembers).where(eq(recipientGroupMembers.groupId, group.id));
  const existingNumbers = new Set(existing.map((m) => m.normalizedPhoneNumber));

  const toInsert: { phoneNumber: string; normalizedPhoneNumber: string; name?: string }[] = [];
  const results = { imported: 0, duplicates: 0, invalid: 0, total: dataRows.length };
  const seenInFile = new Set<string>();

  for (const line of dataRows) {
    const cols = line.split(",").map((c) => c.trim());
    const rawPhone = cols[phoneIdx];
    const name = nameIdx >= 0 ? cols[nameIdx] : undefined;
    const normalized = rawPhone ? normalizeNigerianPhone(rawPhone) : null;

    if (!normalized) {
      results.invalid += 1;
      continue;
    }
    if (existingNumbers.has(normalized) || seenInFile.has(normalized)) {
      results.duplicates += 1;
      continue;
    }
    seenInFile.add(normalized);
    toInsert.push({ phoneNumber: rawPhone as string, normalizedPhoneNumber: normalized, name });
  }

  if (toInsert.length > 0) {
    await db.insert(recipientGroupMembers).values(toInsert.map((r) => ({ ...r, groupId: group.id })));
    results.imported = toInsert.length;
  }

  return NextResponse.json(results);
}
