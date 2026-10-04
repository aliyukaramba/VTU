"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";
import { EmptyState, ErrorText, RowGroup, SearchInput } from "./ui";

/**
 * A searchable list that starts out showing the newest records, so an admin can
 * browse without already knowing who to look for. Typing 2+ characters searches;
 * "Load more" pages through the results.
 */
export function PagedSearch<T extends { id: string }>({
  endpoint,
  icon,
  placeholder,
  ariaLabel,
  noun,
  renderRow,
  showSearch = true,
  emptyHint,
}: {
  endpoint: string;
  icon: LucideIcon;
  placeholder: string;
  ariaLabel: string;
  /** plural, lower case: "users", "businesses" */
  noun: string;
  renderRow: (item: T) => ReactNode;
  /** Set false when the page supplies its own filters and the endpoint already carries them. */
  showSearch?: boolean;
  emptyHint?: string;
}) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<T[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const load = useCallback(
    async (query: string, offset: number) => {
      const mine = ++seq.current;
      setLoading(true);
      setError(null);
      const term = query.trim().length >= 2 ? `&q=${encodeURIComponent(query.trim())}` : "";
      const res = await safeFetch(`${endpoint}${endpoint.includes("?") ? "&" : "?"}offset=${offset}${term}`);
      const data = await res.json();
      if (mine !== seq.current) return; // a newer request replaced this one
      setLoading(false);
      if (!res.ok) {
        setError(friendlyError(res.status, data, `We couldn't load the ${noun}`));
        return;
      }
      setItems((prev) => (offset === 0 ? data.data : [...prev, ...data.data]));
      setHasMore(!!data.hasMore);
    },
    [endpoint, noun]
  );

  useEffect(() => {
    void load("", 0);
  }, [load]);

  function onChange(value: string) {
    setQ(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void load(value, 0), 250);
  }

  const searching = q.trim().length >= 2;

  return (
    <div className="flex flex-col gap-4">
      {showSearch && (
        <SearchInput icon={icon} value={q} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={ariaLabel} autoComplete="off" />
      )}

      {error && <ErrorText>{error}</ErrorText>}

      {showSearch && !searching && items.length > 0 && <p className="text-[13px] text-ink-muted">Newest {noun} first. Type to search.</p>}

      {!loading && !error && items.length === 0 && (
        <EmptyState icon={icon} title={searching ? `No ${noun} found` : `No ${noun} yet`} hint={searching ? "Check the spelling or try a different search." : emptyHint} />
      )}

      {items.length > 0 && <RowGroup>{items.map((item) => <div key={item.id}>{renderRow(item)}</div>)}</RowGroup>}

      {loading && <p className="text-[13px] text-ink-muted">{items.length === 0 ? "Loading…" : "Loading more…"}</p>}

      {hasMore && !loading && (
        <Button variant="secondary" fullWidth onClick={() => void load(q, items.length)}>
          Load more
        </Button>
      )}
    </div>
  );
}
