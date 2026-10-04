"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export function SyncPlansButton() {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "loading" | { message: string }>("idle");

  async function handleSync() {
    setState("loading");
    const res = await safeFetch("/api/admin/providers/sync", { method: "POST" });
    const data = await res.json();
    setState({
      message: res.ok
        ? `${data.created} new, ${data.updated} updated, ${data.pausedRemoved + data.pausedBelowCost} paused` +
          (data.cableError ? ` · cable not synced: ${data.cableError}` : "")
        : friendlyError(res.status, data, "Sync failed"),
    });
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end">
      <button
        onClick={handleSync}
        disabled={state === "loading"}
        className="tap-scale inline-flex items-center gap-1.5 rounded-pill bg-accent px-3.5 py-2 text-[13px] font-semibold text-white disabled:opacity-60"
      >
        <RefreshCw size={14} className={state === "loading" ? "animate-spin" : ""} />
        {state === "loading" ? "Syncing…" : "Sync plans"}
      </button>
      {typeof state === "object" && <p className="mt-1 max-w-[200px] text-right text-[11px] text-ink-muted">{state.message}</p>}
    </div>
  );
}
