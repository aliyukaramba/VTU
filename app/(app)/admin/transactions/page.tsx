import { desc } from "drizzle-orm";
import { ReceiptText } from "lucide-react";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";
import { EmptyState, LinkRow, RowGroup, formatDateTime } from "@/components/admin/ui";

export default async function AdminTransactionsPage() {
  const rows = await db.select().from(transactions).orderBy(desc(transactions.createdAt)).limit(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Transactions" backHref="/admin" />

      {rows.length === 0 ? (
        <EmptyState icon={ReceiptText} title="No transactions yet" hint="Orders and wallet funding will show up here." />
      ) : (
        <>
          <p className="-mt-3 text-[13px] text-ink-muted">Latest {rows.length} transactions</p>
          <RowGroup>
            {rows.map((t) => (
              <LinkRow
                key={t.id}
                href={`/admin/transactions/${t.id}`}
                title={t.service ?? t.type}
                subtitle={`${formatDateTime(t.createdAt)} · ${t.userId}`}
                right={
                  <>
                    <span className="font-display text-[14px] font-semibold">{formatNaira(t.amountKobo)}</span>
                    <StatusBadge status={t.status} />
                  </>
                }
              />
            ))}
          </RowGroup>
        </>
      )}
    </div>
  );
}
