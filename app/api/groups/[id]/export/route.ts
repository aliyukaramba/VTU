import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { recipientGroups, recipientGroupMembers } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const group = await db.query.recipientGroups.findFirst({ where: eq(recipientGroups.id, params.id) });
  if (!group || group.userId !== session.user.id) {
    return NextResponse.json({ error: "We couldn't find that group." }, { status: 404 });
  }

  const members = await db.select().from(recipientGroupMembers).where(eq(recipientGroupMembers.groupId, group.id));

  const csv = ["name,phone", ...members.map((m) => `${m.name ?? ""},${m.phoneNumber}`)].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="${group.name.replace(/[^a-z0-9]+/gi, "-")}.csv"`,
    },
  });
}
