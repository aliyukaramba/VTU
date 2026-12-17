import { eq } from "drizzle-orm";
import { describeService } from "@/lib/transactions/describe";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { supportTickets, supportTicketMessages, transactions, users } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";
import { TicketThread } from "@/components/support/TicketThread";
import { TicketStatusSelect } from "@/components/admin/TicketStatusSelect";
import { AssignTicketButton } from "@/components/admin/AssignTicketButton";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { Avatar, LinkRow, RowGroup, SectionTitle, formatDateTime } from "@/components/admin/ui";

export default async function AdminTicketDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePageSession("/admin-login");
  const ticket = await db.query.supportTickets.findFirst({ where: eq(supportTickets.id, params.id) });
  if (!ticket) notFound();
  const assignee = ticket.assignedToUserId ? await db.query.users.findFirst({ where: eq(users.id, ticket.assignedToUserId) }) : null;

  const [messages, customer, transaction] = await Promise.all([
    db.select().from(supportTicketMessages).where(eq(supportTicketMessages.ticketId, ticket.id)).orderBy(supportTicketMessages.createdAt),
    db.query.users.findFirst({ where: eq(users.id, ticket.userId) }),
    ticket.transactionId ? db.query.transactions.findFirst({ where: eq(transactions.id, ticket.transactionId) }) : null,
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={ticket.subject} backHref="/admin/support" />

      <GlassCard>
        <div className="flex items-center gap-3">
          <Avatar name={customer?.email ?? "?"} className="!h-11 !w-11 !text-[13px]" />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-ink-faint">Customer</p>
            <p className="truncate text-[14px] font-semibold">{customer?.email ?? "Unknown"}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
          <div>
            <p className="text-[12px] text-ink-faint">Opened {formatDateTime(ticket.createdAt)}</p>
            <div className="mt-1.5">
              <StatusBadge status={ticket.status} />
            </div>
          </div>
          <TicketStatusSelect ticketId={ticket.id} status={ticket.status} />
        </div>
      </GlassCard>

      <GlassCard className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] text-ink-faint">Assigned to</p>
            <p className="truncate text-[14px] font-semibold">
              {ticket.assignedToUserId === session.user.id ? "You" : assignee?.email ?? "Nobody yet"}
            </p>
          </div>
        </div>
        <AssignTicketButton ticketId={ticket.id} assignedToMe={ticket.assignedToUserId === session.user.id} assigned={!!ticket.assignedToUserId} />
      </GlassCard>

      {transaction && (
        <section>
          <SectionTitle>Related transaction</SectionTitle>
          <RowGroup>
            <LinkRow
              href={`/admin/transactions/${transaction.id}`}
              title={describeService(transaction.type, transaction.service)}
              subtitle={formatNaira(transaction.amountKobo)}
              right={<StatusBadge status={transaction.status} />}
            />
          </RowGroup>
        </section>
      )}

      <section>
        <SectionTitle>Conversation</SectionTitle>
        <TicketThread
          apiBase={`/api/admin/support/${ticket.id}`}
          initialMessages={messages.map((m) => ({ id: m.id, authorType: m.authorType, body: m.body, createdAt: m.createdAt.toISOString() }))}
          currentUserType="ADMIN"
          disabled={ticket.status === "CLOSED"}
        />
      </section>
    </div>
  );
}
