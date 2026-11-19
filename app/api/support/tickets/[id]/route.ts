import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { supportTickets, supportTicketMessages } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const ticket = await db.query.supportTickets.findFirst({ where: eq(supportTickets.id, params.id) });
  if (!ticket || ticket.userId !== session.user.id) {
    return NextResponse.json({ error: "We couldn't find that ticket." }, { status: 404 });
  }

  const messages = await db
    .select()
    .from(supportTicketMessages)
    .where(eq(supportTicketMessages.ticketId, ticket.id))
    .orderBy(supportTicketMessages.createdAt);

  return NextResponse.json({ ticket, messages });
}
