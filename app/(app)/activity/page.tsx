import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { clsx } from "clsx";
import { db } from "@/lib/db";
import { payments, transactions } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";

const FUNDING_LABEL: Record<string, { text: string; style: string }> = {
  SUCCESS: { text: "Credited", style: "bg-emerald-soft text-emerald" },
  PENDING: { text: "Pending", style: "bg-warn-soft text-warn" },
  FAILED: { text: "Failed", style: "bg-danger-soft text-danger" },
};

export default async function ActivityPage() {
  const session = await requirePageSession();

  const [txns, funding] = await Promise.all([
    db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, session.user.id))
      .orderBy(desc(transactions.createdAt))
      .limit(100),
    // Wallet top-ups live in payments, not transactions. Failed and pending ones are shown too,
    // so a customer who closed the callback page can still see what happened.
    db
      .select()
      .from(payments)
      .where(eq(payments.userId, session.user.id))
      .orderBy(desc(payments.createdAt))
      .limit(100),
  ]);

  type Row =
    | { kind: "txn"; id: string; createdAt: Date; node: React.ReactNode };

  const rows: Row[] = [
    ...txns.map((txn) => ({
      kind: "txn" as const,
      id: `txn-${txn.id}`,
      createdAt: txn.createdAt,
      node: (
        <Link href={`/activity/${txn.id}`} className="tap-scale glass-card flex items-center justify-between px-4 py-3.5">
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
      ),
    })),
    ...funding.map((p) => {
      const label = FUNDING_LABEL[p.status] ?? { text: p.status, style: "bg-surface-strong text-ink-muted" };
      return {
        kind: "txn" as const,
        id: `fund-${p.id}`,
        createdAt: p.createdAt,
        node: (
          <div className="glass-card flex items-center justify-between px-4 py-3.5">
            <div>
              <p className="text-[14px] font-medium">Wallet funding</p>
              <p className="text-[12px] text-ink-faint">
                {new Date(p.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[14px] font-medium">+{formatNaira(p.amountKobo)}</p>
              <span className={clsx("inline-block rounded-pill px-2.5 py-0.5 text-[11px] font-semibold", label.style)}>{label.text}</span>
            </div>
          </div>
        ),
      };
    }),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Activity" />

      {rows.length === 0 ? (
        <GlassCard className="text-center text-[14px] text-ink-muted">No transactions yet.</GlassCard>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((row) => (
            <div key={row.id}>{row.node}</div>
          ))}
        </div>
      )}
    </div>
  );
}
