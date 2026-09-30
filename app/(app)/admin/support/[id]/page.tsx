import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { supportTickets, supportTicketMessages, transactions, users } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";
import { TicketThread } from "@/components/support/TicketThread";
import { TicketStatusSelect } from "@/components/admin/TicketStatusSelect";

export default async function AdminTicketDetailPage({ params }: { params: { id: string } }) {
  const ticket = await db.query.supportTickets.findFirst({ where: eq(supportTickets.id, params.id) });
  if (!ticket) notFound();

  const [messages, customer, transaction] = await Promise.all([
    db.select().from(supportTicketMessages).where(eq(supportTicketMessages.ticketId, ticket.id)).orderBy(supportTicketMessages.createdAt),
    db.query.users.findFirst({ where: eq(users.id, ticket.userId) }),
    ticket.transactionId ? db.query.transactions.findFirst({ where: eq(transactions.id, ticket.transactionId) }) : null,
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={ticket.subject} backHref="/admin/support" />

      <GlassCard className="flex items-center justify-between">
        <div>
          <p className="text-[13px] text-ink-muted">Customer</p>
          <p className="text-[14px] font-medium">{customer?.email}</p>
        </div>
        <TicketStatusSelect ticketId={ticket.id} status={ticket.status} />
      </GlassCard>

      {transaction && (
        <Link href={`/admin/transactions/${transaction.id}`} className="tap-scale glass-card flex items-center justify-between px-4 py-3.5">
          <div>
            <p className="text-[13px] font-medium">{transaction.service ?? transaction.type}</p>
            <p className="text-[11px] text-ink-faint">{formatNaira(transaction.amountKobo)}</p>
          </div>
          <StatusBadge status={transaction.status} />
        </Link>
      )}

      <TicketThread
        apiBase={`/api/admin/support/${ticket.id}`}
        initialMessages={messages.map((m) => ({ id: m.id, authorType: m.authorType, body: m.body, createdAt: m.createdAt.toISOString() }))}
        currentUserType="ADMIN"
        disabled={ticket.status === "CLOSED"}
      />
    </div>
  );
}
