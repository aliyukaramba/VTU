"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Avatar, EmptyState, RowGroup, SearchInput } from "./ui";
import { safeFetch } from "@/lib/errors/client";

interface Result {
  id: string;
  email: string;
  status: string;
  firstName: string | null;
  lastName: string | null;
}

export function TeamSearch() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const seq = useRef(0);

  function search(value: string) {
    setQ(value);
    clearTimeout(timer.current);
    if (value.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const mine = ++seq.current;
    timer.current = setTimeout(async () => {
      const res = await safeFetch(`/api/admin/team/search?q=${encodeURIComponent(value.trim())}`);
      const data = await res.json().catch(() => ({}));
      if (mine !== seq.current) return; // a newer search superseded this one
      setResults(res.ok ? (data.data ?? []) : []);
      setLoading(false);
    }, 250);
  }

  const searched = q.trim().length >= 2;

  return (
    <div className="flex flex-col gap-3">
      <SearchInput icon={Search} value={q} onChange={(e) => search(e.target.value)} placeholder="Find an existing user by email or phone" aria-label="Find a user to make an admin" autoComplete="off" />
      {loading && <p className="text-[13px] text-ink-muted">Searching…</p>}
      {searched && !loading && results.length === 0 && (
        <EmptyState icon={Search} title="No users found" hint="They need to sign up for an account first." />
      )}
      {results.length > 0 && (
        <RowGroup>
          {results.map((u) => {
            const name = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
            return (
              <Link key={u.id} href={`/admin/team/${u.id}`} className="tap-scale flex items-center gap-3 px-4 py-3 transition-colors hover:bg-black/[0.03]">
                <Avatar name={name || u.email} className="!h-10 !w-10 !text-[13px]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{name || u.email}</p>
                  {name && <p className="truncate text-[12px] text-ink-faint">{u.email}</p>}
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
