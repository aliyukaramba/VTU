import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";

export default async function ActivityPage() {
  const session = await requirePageSession();

  const txns = await db
    .select()
    .from(transactions)
    .where(eq(transactions.userId, session.user.id))
    .orderBy(desc(transactions.createdAt))
    .limit(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Activity" />

      {txns.length === 0 ? (
        <GlassCard className="text-center text-[14px] text-ink-muted">No transactions yet.</GlassCard>
      ) : (
        <div className="flex flex-col gap-2">
          {txns.map((txn) => (
            <Link key={txn.id} href={`/activity/${txn.id}`} className="tap-scale glass-card flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-[14px] font-medium">{txn.service ?? txn.type}</p>
                <p className="text-[12px] text-ink-faint">
                  {new Date(txn.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[14px] font-medium">-{formatNaira(txn.amountKobo)}</p>
                <StatusBadge status={txn.status} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
