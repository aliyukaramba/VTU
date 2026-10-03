"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

interface ImportResult {
  imported: number;
  duplicates: number;
  invalid: number;
  total: number;
}

export function CsvImportForm({ groupId }: { groupId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleFile(file: File) {
    setLoading(true);
    setError(null);
    setResult(null);

    const text = await file.text();
    const res = await safeFetch(`/api/groups/${groupId}/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv: text }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't import this file"));
      return;
    }
    setResult(data);
    router.refresh();
  }

  return (
    <GlassCard className="flex flex-col gap-3">
      <label className="text-[13px] text-ink-muted">Import from CSV (columns: name, phone)</label>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        className="text-[13px] text-ink-muted file:mr-3 file:rounded-pill file:border-0 file:bg-surface-strong file:px-3 file:py-1.5 file:text-ink"
      />
      {loading && <p className="text-[13px] text-ink-muted">Importing…</p>}
      {error && <p className="text-[13px] text-danger">{error}</p>}
      {result && (
        <p className="text-[13px] text-ink-muted">
          Imported {result.imported} of {result.total} — {result.duplicates} duplicates, {result.invalid} invalid skipped.
        </p>
      )}
      <Button variant="secondary" onClick={() => inputRef.current?.click()} disabled={loading}>
        Choose file
      </Button>
    </GlassCard>
  );
}
