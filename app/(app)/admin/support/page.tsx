import Link from "next/link";
import { clsx } from "clsx";
import { and, desc, eq, isNull, notInArray, type SQL } from "drizzle-orm";
import { LifeBuoy } from "lucide-react";
import { db } from "@/lib/db";
import { supportTickets, users } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LinkRow, RowGroup, formatDateTime } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const VIEWS = [
  { key: "open", label: "Open" },
  { key: "mine", label: "Mine" },
  { key: "unassigned", label: "Unassigned" },
  { key: "all", label: "All" },
] as const;

export default async function AdminSupportPage(props: { searchParams: Promise<{ view?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await requirePageSession("/admin-login");
  const view = VIEWS.find((v) => v.key === searchParams.view)?.key ?? "open";

  const notClosed = notInArray(supportTickets.status, ["RESOLVED", "CLOSED"]);
  const where: SQL | undefined =
    view === "open"
      ? notClosed
      : view === "mine"
        ? and(eq(supportTickets.assignedToUserId, session.user.id), notClosed)
        : view === "unassigned"
          ? and(isNull(supportTickets.assignedToUserId), notClosed)
          : undefined;

  const tickets = await db
    .select({
      id: supportTickets.id,
      subject: supportTickets.subject,
      status: supportTickets.status,
      createdAt: supportTickets.createdAt,
      userId: supportTickets.userId,
      assigneeId: supportTickets.assignedToUserId,
      assigneeEmail: users.email,
    })
    .from(supportTickets)
    .leftJoin(users, eq(users.id, supportTickets.assignedToUserId))
    .where(where)
    .orderBy(desc(supportTickets.createdAt))
    .limit(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Support tickets" backHref="/admin" />

      <nav aria-label="Filter tickets" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={v.key === "open" ? "/admin/support" : `/admin/support?view=${v.key}`}
            aria-current={view === v.key ? "page" : undefined}
            className={clsx(
              "tap-scale shrink-0 rounded-pill px-3.5 py-2 text-[13px] font-semibold transition-colors",
              view === v.key ? "bg-accent text-white shadow-card" : "bg-surface text-ink-muted"
            )}
          >
            {v.label}
          </Link>
        ))}
      </nav>

      {tickets.length === 0 ? (
        <EmptyState
          icon={LifeBuoy}
          title={view === "mine" ? "Nothing assigned to you" : view === "unassigned" ? "Every open ticket has an owner" : "No tickets"}
          hint={view === "mine" ? "Open a ticket and tap Assign to me to take it." : "Customer support requests will appear here."}
        />
      ) : (
        <RowGroup>
          {tickets.map((t) => (
            <LinkRow
              key={t.id}
              href={`/admin/support/${t.id}`}
              title={t.subject}
              subtitle={`${formatDateTime(t.createdAt)} · ${t.assigneeId ? (t.assigneeId === session.user.id ? "Assigned to you" : t.assigneeEmail ?? "Assigned") : "Unassigned"}`}
              right={<StatusBadge status={t.status} />}
            />
          ))}
        </RowGroup>
      )}
    </div>
  );
}
