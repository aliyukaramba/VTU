import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";

export default async function AdminTransactionsPage() {
  const rows = await db.select().from(transactions).orderBy(desc(transactions.createdAt)).limit(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Transactions" backHref="/admin" />

      <div className="flex flex-col gap-2">
        {rows.map((t) => (
          <Link key={t.id} href={`/admin/transactions/${t.id}`} className="tap-scale glass-card flex items-center justify-between px-4 py-3">
            <div>
              <p className="text-[13px] font-medium">{t.service ?? t.type}</p>
              <p className="text-[11px] text-ink-faint">
                {t.userId} · {new Date(t.createdAt).toLocaleString("en-NG", { dateStyle: "short", timeStyle: "short" })}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[13px]">{formatNaira(t.amountKobo)}</p>
              <StatusBadge status={t.status} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
