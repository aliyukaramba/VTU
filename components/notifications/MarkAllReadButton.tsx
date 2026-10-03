"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { friendlyError, safeFetch } from "@/lib/errors/client";

export function MarkAllReadButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setLoading(true);
    setError(null);
    const res = await safeFetch("/api/notifications/read-all", { method: "POST" });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, "We couldn't update your notifications"));
      return;
    }
    router.refresh();
  }

  return (
    <span className="flex flex-col items-end">
      <button onClick={handleClick} disabled={loading} className="text-[13px] text-ink-muted hover:text-ink disabled:opacity-50">
        {loading ? "Marking…" : "Mark all read"}
      </button>
      {error && (
        <span role="alert" className="mt-1 max-w-[200px] text-right text-[11px] text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
