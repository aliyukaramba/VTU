"use client";

import { useState } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";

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

  return (
    <div className="flex flex-col gap-3">
      <input
        value={q}
        onChange={(e) => search(e.target.value)}
        placeholder="Search businesses by name"
        className="glass-card px-4 py-3 text-[15px] text-ink outline-none placeholder:text-ink-faint"
      />
      {loading && <p className="text-[13px] text-ink-muted">Searching…</p>}
      {results.map((b) => (
        <Link key={b.id} href={`/admin/businesses/${b.id}`} className="tap-scale glass-card flex items-center justify-between px-4 py-3.5">
          <span className="text-[14px] font-medium">{b.name}</span>
          {b.isVerified && <span className="text-[11px] text-emerald">Verified</span>}
        </Link>
      ))}
    </div>
  );
}
