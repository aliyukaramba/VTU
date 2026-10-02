"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Search } from "lucide-react";
import { Avatar, EmptyState, RowGroup, SearchInput } from "./ui";

interface BusinessRow {
  id: string;
  name: string;
  isVerified: boolean;
}

export function BusinessSearch() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<BusinessRow[]>([]);
  const [loading, setLoading] = useState(false);

  async function search(query: string) {
    setQ(query);
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    const res = await fetch(`/api/admin/businesses?q=${encodeURIComponent(query)}`);
    if (res.ok) setResults((await res.json()).data);
    setLoading(false);
  }

  const searched = q.trim().length >= 2;

  return (
    <div className="flex flex-col gap-4">
      <SearchInput icon={Search} value={q} onChange={(e) => search(e.target.value)} placeholder="Search businesses by name" aria-label="Search businesses" autoComplete="off" />
      {loading && <p className="text-[13px] text-ink-muted">Searching…</p>}
      {!searched && !loading && <EmptyState icon={Search} title="Find a business" hint="Type at least 2 characters of the business name." />}
      {searched && !loading && results.length === 0 && <EmptyState icon={Search} title="No businesses found" hint="Check the spelling or try a different search." />}
      {results.length > 0 && (
        <RowGroup>
          {results.map((b) => (
            <Link key={b.id} href={`/admin/businesses/${b.id}`} className="tap-scale flex items-center gap-3 px-4 py-3 transition-colors hover:bg-black/[0.03]">
              <Avatar name={b.name} className="!h-10 !w-10 !text-[13px]" />
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{b.name}</span>
              {b.isVerified && (
                <span className="inline-flex items-center gap-1 rounded-pill bg-emerald-soft px-2.5 py-1 text-[11px] font-semibold text-emerald">
                  <BadgeCheck size={13} /> Verified
                </span>
              )}
            </Link>
          ))}
        </RowGroup>
      )}
    </div>
  );
}
