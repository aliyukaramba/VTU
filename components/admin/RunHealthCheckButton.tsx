"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export function RunHealthCheckButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setLoading(true);
    setMessage(null);
    const res = await safeFetch("/api/admin/providers/health", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setMessage(friendlyError(res.status, data, "Health check failed"));
    setMessage(data.results?.length ? "Checked just now" : "No providers are configured to check");
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end">
      <button
        onClick={run}
        disabled={loading}
        className="tap-scale inline-flex items-center gap-1.5 rounded-pill bg-accent px-3.5 py-2 text-[13px] font-semibold text-white disabled:opacity-60"
      >
        <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
        {loading ? "Checking…" : "Check now"}
      </button>
      {message && <p className="mt-1 max-w-[200px] text-right text-[11px] text-ink-muted">{message}</p>}
    </div>
  );
}
