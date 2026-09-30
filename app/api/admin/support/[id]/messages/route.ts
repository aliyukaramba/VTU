import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { supportTickets, supportTicketMessages } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { notifyUser } from "@/lib/notifications/service";

const schema = z.object({ body: z.string().min(1).max(2000) });

export const POST = withAdminAuth<{ id: string }>("VIEW_ALL_TRANSACTIONS", async (req, session, { params }) => {
  const ticket = await db.query.supportTickets.findFirst({ where: eq(supportTickets.id, params.id) });
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Message is required" }, { status: 422 });

  const [message] = await db
    .insert(supportTicketMessages)
    .values({ ticketId: ticket.id, authorType: "ADMIN", authorUserId: session.user.id, body: parsed.data.body })
    .returning();

  // Replying implies taking ownership if nobody has it yet, and moves the ticket to "awaiting the customer".
  await db
    .update(supportTickets)
    .set({ status: "AWAITING_CUSTOMER", assignedToUserId: ticket.assignedToUserId ?? session.user.id })
    .where(eq(supportTickets.id, ticket.id));

  await notifyUser(ticket.userId, "New reply on your support ticket", parsed.data.body.slice(0, 140), { ticketId: ticket.id });

  return NextResponse.json(message, { status: 201 });
});
