"use client";

import Link from "next/link";
import { Search, Snowflake } from "lucide-react";
import { formatNaira } from "@/lib/wallet/money";
import { Avatar } from "./ui";
import { PagedSearch } from "./PagedSearch";

interface Row {
  id: string;
  ownerType: "USER" | "BUSINESS";
  ownerId: string;
  name: string;
  detail: string | null;
  balanceKobo: number;
  reservedKobo: number;
  isFrozen: boolean;
}

export function WalletList({ filter, sort }: { filter: string; sort: string }) {
  return (
    <PagedSearch<Row>
      endpoint={`/api/admin/wallets?filter=${filter}&sort=${sort}`}
      icon={Search}
      placeholder="Search by name, email or phone"
      ariaLabel="Search wallets"
      noun="wallets"
      renderRow={(w) => (
        <Link
          href={w.ownerType === "USER" ? `/admin/users/${w.ownerId}` : `/admin/businesses/${w.ownerId}`}
          className="tap-scale flex items-center gap-3 px-4 py-3 transition-colors hover:bg-black/[0.03]"
        >
          <Avatar name={w.name} className="!h-10 !w-10 !text-[13px]" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold">{w.name}</p>
            <p className="truncate text-[12px] text-ink-faint">{w.detail ?? "No contact details"}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-0.5">
            <span className="font-display text-[15px] font-bold tracking-tight">{formatNaira(w.balanceKobo)}</span>
            {w.reservedKobo > 0 && <span className="text-[11px] text-ink-muted">{formatNaira(w.reservedKobo)} on hold</span>}
            {w.isFrozen && (
              <span className="inline-flex items-center gap-1 rounded-pill bg-danger-soft px-2 py-0.5 text-[11px] font-semibold text-danger">
                <Snowflake size={11} /> Frozen
              </span>
            )}
          </div>
        </Link>
      )}
    />
  );
}
