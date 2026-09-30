"use client";

import { useEffect, useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";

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
    fetch(`/api/admin/audit-logs${entity ? `?entity=${encodeURIComponent(entity)}` : ""}`)
      .then((r) => r.json())
      .then((d) => setRows(d.data ?? []))
      .finally(() => setLoading(false));
  }, [entity]);

  return (
    <div className="flex flex-col gap-3">
      <input
        value={entity}
        onChange={(e) => setEntity(e.target.value)}
        placeholder="Filter by entity (e.g. user, wallet, transaction)"
        className="glass-card px-4 py-3 text-[14px] text-ink outline-none placeholder:text-ink-faint"
      />
      {loading && <p className="text-[13px] text-ink-muted">Loading…</p>}
      {rows.map((r) => (
        <GlassCard key={r.id} className="text-[12.5px]">
          <div className="flex justify-between text-ink-muted">
            <span>{r.actor}</span>
            <span>{new Date(r.createdAt).toLocaleString("en-NG")}</span>
          </div>
          <p className="mt-1 font-medium">
            {r.action} · {r.entity}:{r.entityId}
          </p>
          {r.metadata && (
            <pre className="mt-1 overflow-x-auto text-[11px] text-ink-faint">{JSON.stringify(r.metadata, null, 0)}</pre>
          )}
        </GlassCard>
      ))}
      {!loading && rows.length === 0 && <p className="text-center text-[13px] text-ink-muted">No entries.</p>}
    </div>
  );
}
