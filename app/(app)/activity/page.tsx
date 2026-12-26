import Link from "next/link";
import { describeService, recipientOf } from "@/lib/transactions/describe";
import { and, desc, eq, ne } from "drizzle-orm";
import { clsx } from "clsx";
import { db } from "@/lib/db";
import { giveaways, payments, transactions } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNaira } from "@/lib/wallet/money";

/** One bad amount in a row shows a dash instead of failing the whole History page. */
function safeNaira(kobo: number | null | undefined): string {
  try {
    return formatNaira(Number(kobo));
  } catch {
    return "—";
  }
}

const GIVEAWAY_LABEL: Record<string, { text: string; style: string }> = {
  DRAFT: { text: "Draft", style: "bg-surface-strong text-ink-muted" },
  FUNDS_RESERVED: { text: "Funded", style: "bg-surface-strong text-ink-muted" },
  PROCESSING: { text: "Sending", style: "bg-warn-soft text-warn" },
  COMPLETED: { text: "Completed", style: "bg-emerald-soft text-emerald" },
  PARTIALLY_COMPLETED: { text: "Partly completed", style: "bg-warn-soft text-warn" },
  FAILED: { text: "Failed", style: "bg-danger-soft text-danger" },
  CANCELLED: { text: "Cancelled", style: "bg-surface-strong text-ink-muted" },
};

const FUNDING_LABEL: Record<string, { text: string; style: string }> = {
  SUCCESS: { text: "Credited", style: "bg-emerald-soft text-emerald" },
  PENDING: { text: "Pending", style: "bg-warn-soft text-warn" },
  FAILED: { text: "Failed", style: "bg-danger-soft text-danger" },
};

export default async function ActivityPage() {
  const session = await requirePageSession();

  const [txns, funding, giveawayRows] = await Promise.all([
    // Giveaway recipients are not listed one by one: each Giveaway appears once below instead.
    db
      .select()
      .from(transactions)
      .where(and(eq(transactions.userId, session.user.id), ne(transactions.type, "GIVEAWAY")))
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
    db
      .select()
      .from(giveaways)
      .where(eq(giveaways.userId, session.user.id))
      .orderBy(desc(giveaways.createdAt))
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
            <p className="text-[14px] font-medium">{describeService(txn.type, txn.service)}</p>
            <p className="text-[12px] text-ink-faint">
              {new Date(txn.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
              {recipientOf(txn.type, txn.metadata as Record<string, unknown> | null) &&
                ` · ${recipientOf(txn.type, txn.metadata as Record<string, unknown> | null)}`}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[14px] font-medium">-{safeNaira(txn.amountKobo)}</p>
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
              <p className="text-[14px] font-medium">+{safeNaira(p.amountKobo)}</p>
              <span className={clsx("inline-block rounded-pill px-2.5 py-0.5 text-[11px] font-semibold", label.style)}>{label.text}</span>
            </div>
          </div>
        ),
      };
    }),
    ...giveawayRows.map((g) => {
      const label = GIVEAWAY_LABEL[g.status] ?? { text: g.status, style: "bg-surface-strong text-ink-muted" };
      return {
        kind: "txn" as const,
        id: `giveaway-${g.id}`,
        createdAt: g.createdAt,
        node: (
          <Link href={`/giveaway/${g.id}`} className="tap-scale glass-card flex items-center justify-between px-4 py-3.5">
            <div>
              <p className="text-[14px] font-medium">
                Giveaway · {g.network} {g.type === "DATA" ? "data" : "airtime"}
              </p>
              <p className="text-[12px] text-ink-faint">
                {g.recipientCount} {g.recipientCount === 1 ? "recipient" : "recipients"} ·{" "}
                {new Date(g.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[14px] font-medium">-{safeNaira(g.totalAmountKobo)}</p>
              <span className={clsx("inline-block rounded-pill px-2.5 py-0.5 text-[11px] font-semibold", label.style)}>{label.text}</span>
            </div>
          </Link>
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
