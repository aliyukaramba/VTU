import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { supportTickets, supportTicketMessages, transactions, users } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { notifyUser } from "@/lib/notifications/service";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth<{ id: string }>("VIEW_ALL_TRANSACTIONS", async (_req, _session, { params }) => {
  const ticket = await db.query.supportTickets.findFirst({ where: eq(supportTickets.id, params.id) });
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

  const [messages, customer, transaction] = await Promise.all([
    db.select().from(supportTicketMessages).where(eq(supportTicketMessages.ticketId, ticket.id)).orderBy(supportTicketMessages.createdAt),
    db.query.users.findFirst({ where: eq(users.id, ticket.userId) }),
    ticket.transactionId ? db.query.transactions.findFirst({ where: eq(transactions.id, ticket.transactionId) }) : null,
  ]);

  return NextResponse.json({ ticket, messages, customerEmail: customer?.email ?? null, transaction });
});

const patchSchema = z.object({ status: z.enum(["OPEN", "IN_PROGRESS", "AWAITING_CUSTOMER", "RESOLVED", "CLOSED"]).optional() });

export const PATCH = withAdminAuth<{ id: string }>("VIEW_ALL_TRANSACTIONS", async (req, session, { params }) => {
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success || !parsed.data.status) return NextResponse.json({ error: "Invalid input" }, { status: 422 });

  const ticket = await db.query.supportTickets.findFirst({ where: eq(supportTickets.id, params.id) });
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

  await db
    .update(supportTickets)
    .set({ status: parsed.data.status, assignedToUserId: ticket.assignedToUserId ?? session.user.id })
    .where(eq(supportTickets.id, params.id));

  await recordAuditLog({
    actor: `ADMIN:${session.user.id}`,
    action: "SUPPORT_TICKET_STATUS_CHANGED",
    entity: "support_ticket",
    entityId: params.id,
    metadata: { from: ticket.status, to: parsed.data.status },
  });

  if (parsed.data.status === "RESOLVED") {
    await notifyUser(ticket.userId, "Support ticket resolved", `"${ticket.subject}" has been marked resolved.`, { ticketId: ticket.id });
  }

  return NextResponse.json({ ok: true });
});
