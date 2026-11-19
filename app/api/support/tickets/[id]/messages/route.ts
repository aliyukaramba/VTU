import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { supportTickets, supportTicketMessages } from "@/lib/db/schema";
import { checkRateLimit } from "@/lib/rate-limit/limiter";

const schema = z.object({ body: z.string().min(1).max(2000) });

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const rate = await checkRateLimit(`support-reply:${session.user.id}`, 20, 3600);
  if (!rate.allowed) return NextResponse.json({ error: "Too many replies. Please slow down." }, { status: 429 });

  const ticket = await db.query.supportTickets.findFirst({ where: eq(supportTickets.id, params.id) });
  if (!ticket || ticket.userId !== session.user.id) {
    return NextResponse.json({ error: "We couldn't find that ticket." }, { status: 404 });
  }
  if (ticket.status === "CLOSED") {
    return NextResponse.json({ error: "This ticket is closed. Open a new one if you need further help." }, { status: 409 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Type a message before sending." }, { status: 422 });

  const [message] = await db
    .insert(supportTicketMessages)
    .values({ ticketId: ticket.id, authorType: "CUSTOMER", authorUserId: session.user.id, body: parsed.data.body })
    .returning();

  // A customer reply moves an in-progress/awaiting-customer ticket back
  // to a state that shows up in the admin queue as needing attention.
  if (ticket.status === "AWAITING_CUSTOMER" || ticket.status === "RESOLVED") {
    await db.update(supportTickets).set({ status: "OPEN" }).where(eq(supportTickets.id, ticket.id));
  }

  return NextResponse.json(message, { status: 201 });
}
