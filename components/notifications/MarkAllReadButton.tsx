"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function MarkAllReadButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    await fetch("/api/notifications/read-all", { method: "POST" });
    router.refresh();
    setLoading(false);
  }

  return (
    <button onClick={handleClick} disabled={loading} className="text-[13px] text-ink-muted hover:text-ink">
      Mark all read
    </button>
  );
}
