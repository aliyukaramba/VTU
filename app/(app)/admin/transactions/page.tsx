import Link from "next/link";
import { clsx } from "clsx";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { ExportCsvButton } from "@/components/admin/ExportCsvButton";
import { TransactionList } from "@/components/admin/TransactionList";
import { countTransactions, parseTxFilters, TX_STATUSES, TX_TYPES, txFiltersToQuery } from "@/lib/admin/transactions";

export const dynamic = "force-dynamic";

const QUICK = [
  { key: "", label: "All" },
  { key: "PENDING_RECONCILIATION", label: "Needs review" },
  { key: "FAILED", label: "Failed" },
  { key: "SUCCESS", label: "Successful" },
  { key: "REFUNDED", label: "Refunded" },
] as const;

const label = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

const FIELD =
  "w-full rounded-tile border border-border-strong bg-surface-strong/60 px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-[#16bac6] focus:ring-2 focus:ring-[#16bac6]/30";

export default async function AdminTransactionsPage(props: { searchParams: Promise<Record<string, string | undefined>> }) {
  const searchParams = await props.searchParams;
  const filters = parseTxFilters(searchParams);
  const query = txFiltersToQuery(filters);
  const total = await countTransactions(filters);
  const filtered = Object.values(filters).some(Boolean);

  const href = (status: string) => {
    const q = txFiltersToQuery({ ...filters, status: (status || undefined) as typeof filters.status });
    return q ? `/admin/transactions?${q}` : "/admin/transactions";
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Transactions" backHref="/admin" />

      <form method="GET" className="flex flex-col gap-3">
        <label className="glass-card flex items-center gap-3 px-4 py-3 focus-within:ring-2 focus-within:ring-[#16bac6]">
          <Search size={18} className="shrink-0 text-ink-faint" />
          <input
            name="q"
            defaultValue={filters.q ?? ""}
            placeholder="Search reference, customer, email, phone or service"
            aria-label="Search transactions"
            autoComplete="off"
            className="w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
          />
        </label>

        <GlassCard className="grid grid-cols-2 gap-3 !p-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-ink-muted">Status</span>
            <select name="status" defaultValue={filters.status ?? ""} className={FIELD}>
              <option value="">Any status</option>
              {TX_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-ink-muted">Type</span>
            <select name="type" defaultValue={filters.type ?? ""} className={FIELD}>
              <option value="">Any type</option>
              {TX_TYPES.map((t) => (
                <option key={t} value={t}>
                  {label(t)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-ink-muted">From</span>
            <input type="date" name="from" defaultValue={filters.from ?? ""} className={FIELD} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-ink-muted">To</span>
            <input type="date" name="to" defaultValue={filters.to ?? ""} className={FIELD} />
          </label>
          <div className="col-span-2 grid grid-cols-2 gap-2">
            <Button type="submit" fullWidth className="!py-2.5 !text-[14px]">
              Apply
            </Button>
            <Link
              href="/admin/transactions"
              className="tap-scale inline-flex items-center justify-center rounded-pill border border-border-strong bg-surface-strong px-5 py-2.5 text-[14px] text-ink"
            >
              Clear
            </Link>
          </div>
        </GlassCard>
      </form>

      <nav aria-label="Quick status filter" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
        {QUICK.map((f) => (
          <Link
            key={f.key || "all"}
            href={href(f.key)}
            aria-current={(filters.status ?? "") === f.key ? "page" : undefined}
            className={clsx(
              "tap-scale shrink-0 rounded-pill px-3.5 py-2 text-[13px] font-semibold transition-colors",
              (filters.status ?? "") === f.key ? "bg-accent text-white shadow-card" : "bg-surface text-ink-muted"
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      <p className="-mt-2 text-[13px] text-ink-muted">
        {total.toLocaleString("en-NG")} transaction{total === 1 ? "" : "s"}
        {filtered ? " match your filters" : " in total"}, newest first
      </p>

      <ExportCsvButton query={query} total={total} />

      {/* key makes the list start over whenever the filters change */}
      <TransactionList key={query} query={query} />
    </div>
  );
}
