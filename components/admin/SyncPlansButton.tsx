"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SyncPlansButton() {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "loading" | { message: string }>("idle");

  async function handleSync() {
    setState("loading");
    const res = await fetch("/api/admin/providers/sync", { method: "POST" });
    const data = await res.json();
    setState({
      message: res.ok
        ? `${data.created} new, ${data.updated} updated, ${data.pausedRemoved + data.pausedBelowCost} paused`
        : data.error ?? "Sync failed",
    });
    router.refresh();
  }

  return (
    <div className="text-right">
      <button onClick={handleSync} disabled={state === "loading"} className="text-[13px] text-accent">
        {state === "loading" ? "Syncing…" : "Sync plans"}
      </button>
      {typeof state === "object" && <p className="mt-1 max-w-[180px] text-[11px] text-ink-faint">{state.message}</p>}
    </div>
  );
}
