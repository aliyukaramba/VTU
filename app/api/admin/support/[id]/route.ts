import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { supportTickets, supportTicketMessages, transactions, users } from "@/lib/db/schema";
import { withAdminAuth } from "@/lib/auth/admin-route-helper";
import { recordAuditLog } from "@/lib/security/audit";
import { notifyUser } from "@/lib/notifications/service";
import { validationResponse } from "@/lib/http/validation";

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

const patchSchema = z
  .object({
    status: z.enum(["OPEN", "IN_PROGRESS", "AWAITING_CUSTOMER", "RESOLVED", "CLOSED"]).optional(),
    // "me" takes the ticket; "none" hands it back to the queue.
    assign: z.enum(["me", "none"]).optional(),
  })
  .refine((v) => v.status || v.assign, { message: "Choose a status or an assignee." });

export const PATCH = withAdminAuth<{ id: string }>("VIEW_ALL_TRANSACTIONS", async (req, session, { params }) => {
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);

  const ticket = await db.query.supportTickets.findFirst({ where: eq(supportTickets.id, params.id) });
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

  const actor = `ADMIN:${session.user.id}`;
  const { status, assign } = parsed.data;

  if (assign) {
    const next = assign === "me" ? session.user.id : null;
    if (next === ticket.assignedToUserId) {
      return NextResponse.json({ error: assign === "me" ? "This ticket is already yours." : "This ticket isn't assigned to anyone." }, { status: 409 });
    }
    await db.update(supportTickets).set({ assignedToUserId: next }).where(eq(supportTickets.id, params.id));
    await recordAuditLog({
      actor,
      action: next ? "SUPPORT_TICKET_ASSIGNED" : "SUPPORT_TICKET_UNASSIGNED",
      entity: "support_ticket",
      entityId: params.id,
      metadata: { from: ticket.assignedToUserId, to: next },
    });
  }

  if (status) {
    await db
      .update(supportTickets)
      .set({ status, assignedToUserId: assign === "none" ? null : ticket.assignedToUserId ?? session.user.id })
      .where(eq(supportTickets.id, params.id));
    await recordAuditLog({
      actor,
      action: "SUPPORT_TICKET_STATUS_CHANGED",
      entity: "support_ticket",
      entityId: params.id,
      metadata: { from: ticket.status, to: status },
    });
  }

  if (status === "RESOLVED") {
    await notifyUser(ticket.userId, "Support ticket resolved", `"${ticket.subject}" has been marked resolved.`, { ticketId: ticket.id });
  }

  return NextResponse.json({ ok: true });
});
