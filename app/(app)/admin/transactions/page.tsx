import Link from "next/link";
import { clsx } from "clsx";
import { desc, eq } from "drizzle-orm";
import { ReceiptText } from "lucide-react";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";
import { EmptyState, LinkRow, RowGroup, formatDateTime } from "@/components/admin/ui";

const FILTERS = [
  { key: "ALL", label: "All" },
  { key: "PENDING_RECONCILIATION", label: "Needs review" },
  { key: "FAILED", label: "Failed" },
  { key: "SUCCESS", label: "Successful" },
  { key: "REFUNDED", label: "Refunded" },
] as const;

export default async function AdminTransactionsPage({ searchParams }: { searchParams: { status?: string } }) {
  const active = FILTERS.find((f) => f.key === searchParams.status)?.key ?? "ALL";
  const rows = await db
    .select()
    .from(transactions)
    .where(active === "ALL" ? undefined : eq(transactions.status, active))
    .orderBy(desc(transactions.createdAt))
    .limit(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Transactions" backHref="/admin" />

      <nav aria-label="Filter by status" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "ALL" ? "/admin/transactions" : `/admin/transactions?status=${f.key}`}
            aria-current={active === f.key ? "page" : undefined}
            className={clsx(
              "tap-scale shrink-0 rounded-pill px-3.5 py-2 text-[13px] font-semibold transition-colors",
              active === f.key ? "bg-accent text-white shadow-card" : "bg-white text-ink-muted"
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={active === "ALL" ? "No transactions yet" : "Nothing here"}
          hint={active === "ALL" ? "Orders and wallet funding will show up here." : "No transactions match this filter."}
        />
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
