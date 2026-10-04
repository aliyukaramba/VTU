"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { GENERIC_ERROR, NETWORK_ERROR, friendlyError } from "@/lib/errors/friendly";
import { ErrorText } from "./ui";

/** Downloads the CSV with a normal fetch so a problem (too many rows, rate limit) shows as a message, not a blank browser tab. */
export function ExportCsvButton({ query, total }: { query: string; total: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/transactions/export${query ? `?${query}` : ""}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(friendlyError(res.status, data, "We couldn't prepare the export"));
        return;
      }
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "transactions.csv";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setError(err instanceof TypeError ? NETWORK_ERROR : GENERIC_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="secondary" fullWidth onClick={download} disabled={busy || total === 0}>
        <Download size={16} />
        {busy ? "Preparing…" : total === 0 ? "Nothing to export" : `Export ${total.toLocaleString("en-NG")} as CSV`}
      </Button>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
