import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { supportTickets, supportTicketMessages } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { TicketThread } from "@/components/support/TicketThread";

export default async function TicketDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePageSession();

  const ticket = await db.query.supportTickets.findFirst({ where: eq(supportTickets.id, params.id) });
  if (!ticket || ticket.userId !== session.user.id) notFound();

  const messages = await db
    .select()
    .from(supportTicketMessages)
    .where(eq(supportTicketMessages.ticketId, ticket.id))
    .orderBy(supportTicketMessages.createdAt);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={ticket.subject} backHref="/support" action={<StatusBadge status={ticket.status} />} />
      <TicketThread
        apiBase={`/api/support/tickets/${ticket.id}`}
        initialMessages={messages.map((m) => ({ id: m.id, authorType: m.authorType, body: m.body, createdAt: m.createdAt.toISOString() }))}
        currentUserType="CUSTOMER"
        disabled={ticket.status === "CLOSED"}
      />
    </div>
  );
}
