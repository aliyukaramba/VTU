import { desc } from "drizzle-orm";
import { LifeBuoy } from "lucide-react";
import { db } from "@/lib/db";
import { supportTickets } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LinkRow, RowGroup, formatDateTime } from "@/components/admin/ui";

export default async function AdminSupportPage() {
  const tickets = await db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt)).limit(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Support tickets" backHref="/admin" />

      {tickets.length === 0 ? (
        <EmptyState icon={LifeBuoy} title="No tickets" hint="Customer support requests will appear here." />
      ) : (
        <RowGroup>
          {tickets.map((t) => (
            <LinkRow
              key={t.id}
              href={`/admin/support/${t.id}`}
              title={t.subject}
              subtitle={`${formatDateTime(t.createdAt)} · ${t.userId}`}
              right={<StatusBadge status={t.status} />}
            />
          ))}
        </RowGroup>
      )}
    </div>
  );
}
