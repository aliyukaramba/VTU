import { NextResponse } from "next/server";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { supportTickets } from "@/lib/db/schema";
import { checkRateLimit } from "@/lib/rate-limit/limiter";

export const dynamic = "force-dynamic";

export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const tickets = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, session.user.id))
    .orderBy(desc(supportTickets.createdAt));

  return NextResponse.json({ data: tickets });
}

const createSchema = z.object({
  subject: z.string().min(3).max(200),
  transactionId: z.string().optional(),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "You must be signed in" }, { status: 401 });
  }

  const rate = await checkRateLimit(`support-ticket:${session.user.id}`, 10, 3600);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many tickets created recently. Please try again later." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const [ticket] = await db
    .insert(supportTickets)
    .values({ userId: session.user.id, subject: parsed.data.subject, transactionId: parsed.data.transactionId, status: "OPEN" })
    .returning();

  return NextResponse.json(ticket, { status: 201 });
}
