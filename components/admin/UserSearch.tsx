"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Avatar, EmptyState, RowGroup, SearchInput } from "./ui";

interface UserRow {
  id: string;
  email: string;
  phoneNumber: string | null;
  status: string;
  firstName: string | null;
  lastName: string | null;
}

export function UserSearch() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(false);

  async function search(query: string) {
    setQ(query);
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    const res = await fetch(`/api/admin/users?q=${encodeURIComponent(query)}`);
    if (res.ok) setResults((await res.json()).data);
    setLoading(false);
  }

  const searched = q.trim().length >= 2;

  return (
    <div className="flex flex-col gap-4">
      <SearchInput icon={Search} value={q} onChange={(e) => search(e.target.value)} placeholder="Search by email or phone" aria-label="Search users" autoComplete="off" />
      {loading && <p className="text-[13px] text-ink-muted">Searching…</p>}
      {!searched && !loading && (
        <EmptyState icon={Search} title="Find a customer" hint="Type at least 2 characters of an email address or phone number." />
      )}
      {searched && !loading && results.length === 0 && <EmptyState icon={Search} title="No users found" hint="Check the spelling or try a different search." />}
      {results.length > 0 && (
        <RowGroup>
          {results.map((u) => {
            const name = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
            return (
              <Link key={u.id} href={`/admin/users/${u.id}`} className="tap-scale flex items-center gap-3 px-4 py-3 transition-colors hover:bg-black/[0.03]">
                <Avatar name={name || u.email} className="!h-10 !w-10 !text-[13px]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{name || u.email}</p>
                  <p className="truncate text-[12px] text-ink-faint">{name ? u.email : u.phoneNumber}</p>
                </div>
                <StatusBadge status={u.status} />
              </Link>
            );
          })}
        </RowGroup>
      )}
    </div>
  );
}
