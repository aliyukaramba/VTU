"use client";

import Link from "next/link";
import { BadgeCheck, Search } from "lucide-react";
import { Avatar } from "./ui";
import { PagedSearch } from "./PagedSearch";

interface BusinessRow {
  id: string;
  name: string;
  isVerified: boolean;
}

export function BusinessSearch() {
  return (
    <PagedSearch<BusinessRow>
      endpoint="/api/admin/businesses"
      icon={Search}
      placeholder="Search businesses by name"
      ariaLabel="Search businesses"
      noun="businesses"
      renderRow={(b) => (
        <Link href={`/admin/businesses/${b.id}`} className="tap-scale flex items-center gap-3 px-4 py-3 transition-colors hover:bg-black/[0.03]">
          <Avatar name={b.name} className="!h-10 !w-10 !text-[13px]" />
          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{b.name}</span>
          {b.isVerified && (
            <span className="inline-flex items-center gap-1 rounded-pill bg-emerald-soft px-2.5 py-1 text-[11px] font-semibold text-emerald">
              <BadgeCheck size={13} /> Verified
            </span>
          )}
        </Link>
      )}
    />
  );
}
