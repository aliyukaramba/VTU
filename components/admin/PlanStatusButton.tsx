"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { safeFetch, friendlyError } from "@/lib/errors/client";

/** Turns one plan on or off for sale. A plan that is switched off stays off through Sync plans. */
export function PlanStatusButton({ serviceProductId, isActive }: { serviceProductId: string; isActive: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setMessage(null);
    const res = await safeFetch("/api/admin/pricing/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serviceProductId, enabled: !isActive }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMessage(friendlyError(res.status, data, "Could not change this plan"));
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-3 flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        className={`tap-scale rounded-pill px-3 py-1.5 text-[12px] font-semibold disabled:opacity-60 ${
          isActive ? "border border-danger text-danger" : "bg-accent text-white"
        }`}
      >
        {busy ? "Saving…" : isActive ? "Disable plan" : "Enable plan"}
      </button>
      {message && <p className="text-[11px] text-danger">{message}</p>}
    </div>
  );
}
