"use client";

import { useEffect, useState } from "react";
import { Filter, ScrollText } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { EmptyState, SearchInput, formatDateTime } from "./ui";
import { safeFetch } from "@/lib/errors/client";

interface LogRow {
  id: string;
  actor: string;
  action: string;
  entity: string;
  entityId: string;
  createdAt: string;
  metadata: Record<string, unknown> | null;
}

export function AuditLogViewer() {
  const [rows, setRows] = useState<LogRow[]>([]);
  const [entity, setEntity] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    safeFetch(`/api/admin/audit-logs${entity ? `?entity=${encodeURIComponent(entity)}` : ""}`)
      .then((r) => r.json())
      .then((d) => setRows(d.data ?? []))
      .finally(() => setLoading(false));
  }, [entity]);

  return (
    <div className="flex flex-col gap-4">
      <SearchInput
        icon={Filter}
        value={entity}
        onChange={(e) => setEntity(e.target.value)}
        placeholder="Filter by entity (user, wallet, transaction…)"
        aria-label="Filter audit log by entity"
        autoComplete="off"
      />
      {loading && <p className="text-[13px] text-ink-muted">Loading…</p>}
      {!loading && rows.length === 0 && <EmptyState icon={ScrollText} title="No entries" hint="Nothing matches this filter." />}
      <div className="flex flex-col gap-3">
        {rows.map((r) => (
          <GlassCard key={r.id} className="!p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-words text-[14px] font-semibold">{r.action}</p>
              <span className="shrink-0 rounded-pill bg-surface-strong px-2.5 py-1 text-[11px] font-semibold text-ink-muted">{r.entity}</span>
            </div>
            <p className="mt-0.5 break-all text-[12px] text-ink-faint">{r.entityId}</p>
            <div className="mt-2 flex items-center justify-between gap-3 text-[12px] text-ink-muted">
              <span className="truncate">{r.actor}</span>
              <span className="shrink-0">{formatDateTime(r.createdAt)}</span>
            </div>
            {r.metadata && Object.keys(r.metadata).length > 0 && (
              <pre className="mt-2 overflow-x-auto rounded-tile bg-surface-strong/70 px-3 py-2 text-[11px] text-ink-muted">
                {JSON.stringify(r.metadata, null, 1)}
              </pre>
            )}
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
