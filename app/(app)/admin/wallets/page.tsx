import Link from "next/link";
import { clsx } from "clsx";
import { notFound } from "next/navigation";
import { Building2, Hourglass, Snowflake, Users } from "lucide-react";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";
import { parseFilter, parseSort, walletSummary } from "@/lib/admin/wallets";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatNaira } from "@/lib/wallet/money";
import { StatTile } from "@/components/admin/ui";
import { WalletList } from "@/components/admin/WalletList";

export const dynamic = "force-dynamic";

const FILTERS = [
  { key: "USER", label: "Customers" },
  { key: "BUSINESS", label: "Businesses" },
  { key: "FROZEN", label: "Frozen" },
  { key: "ALL", label: "All" },
] as const;

const SORTS = [
  { key: "balance_desc", label: "Highest balance" },
  { key: "balance_asc", label: "Lowest balance" },
  { key: "newest", label: "Newest" },
] as const;

export default async function AdminWalletsPage(props: { searchParams: Promise<{ filter?: string; sort?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await requirePageSession("/admin-login");
  if (!(await userHasPlatformPermission(session.user.id, "VIEW_ALL_TRANSACTIONS"))) notFound();

  const filter = parseFilter(searchParams.filter);
  const sort = parseSort(searchParams.sort);
  const s = await walletSummary();

  const href = (f: string, so: string) => `/admin/wallets?filter=${f}&sort=${so}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Wallets" backHref="/admin" />

      <section className="relative overflow-hidden rounded-card bg-gradient-to-br from-[#123f78] to-[#16bac6] p-6 text-white shadow-float">
        <div aria-hidden="true" className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/15" />
        <p className="relative text-[13px] text-white/80">Customer wallet balances</p>
        <p className="font-display relative mt-1 text-[34px] font-bold tracking-tight">{formatNaira(s.userKobo)}</p>
        <p className="relative mt-1 text-[13px] text-white/75">
          Across {s.userCount} wallet{s.userCount === 1 ? "" : "s"}, {s.userFunded} with money in them
        </p>
      </section>

      <div className="grid grid-cols-3 gap-3">
        <StatTile label="Businesses" value={formatNaira(s.businessKobo)} hint={`${s.businessCount} wallets`} icon={Building2} tone="amber" />
        <StatTile label="On hold" value={formatNaira(s.reservedKobo)} hint="Giveaways in progress" icon={Hourglass} tone="violet" />
        <StatTile label="Frozen" value={String(s.frozenCount)} hint="wallets" icon={s.frozenCount > 0 ? Snowflake : Users} tone={s.frozenCount > 0 ? "rose" : "mint"} />
      </div>

      <nav aria-label="Filter wallets" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={href(f.key, sort)}
            aria-current={filter === f.key ? "page" : undefined}
            className={clsx(
              "tap-scale shrink-0 rounded-pill px-3.5 py-2 text-[13px] font-semibold transition-colors",
              filter === f.key ? "bg-accent text-white shadow-card" : "bg-surface text-ink-muted"
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      <nav aria-label="Sort wallets" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
        {SORTS.map((o) => (
          <Link
            key={o.key}
            href={href(filter, o.key)}
            aria-current={sort === o.key ? "page" : undefined}
            className={clsx(
              "shrink-0 rounded-pill px-3 py-1.5 text-[12px] font-medium transition-colors",
              sort === o.key ? "bg-accent text-white shadow-card" : "bg-surface-strong text-ink-muted"
            )}
          >
            {o.label}
          </Link>
        ))}
      </nav>

      <WalletList key={`${filter}-${sort}`} filter={filter} sort={sort} />
    </div>
  );
}
