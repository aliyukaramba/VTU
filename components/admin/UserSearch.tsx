"use client";

import { useState } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";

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

  return (
    <div className="flex flex-col gap-3">
      <input
        value={q}
        onChange={(e) => search(e.target.value)}
        placeholder="Search by email or phone"
        className="glass-card px-4 py-3 text-[15px] text-ink outline-none placeholder:text-ink-faint"
      />
      {loading && <p className="text-[13px] text-ink-muted">Searching…</p>}
      {results.map((u) => (
        <Link key={u.id} href={`/admin/users/${u.id}`} className="tap-scale glass-card flex items-center justify-between px-4 py-3.5">
          <div>
            <p className="text-[14px] font-medium">
              {u.firstName} {u.lastName}
            </p>
            <p className="text-[12px] text-ink-faint">{u.email}</p>
          </div>
          <StatusBadge status={u.status} />
        </Link>
      ))}
    </div>
  );
}
