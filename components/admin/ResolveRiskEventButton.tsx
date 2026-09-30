"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

export function ResolveRiskEventButton({ riskEventId }: { riskEventId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleResolve() {
    setLoading(true);
    await fetch("/api/admin/risk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ riskEventId, resolution: "Reviewed by admin" }),
    });
    router.refresh();
  }

  return (
    <Button variant="secondary" className="mt-2" onClick={handleResolve} disabled={loading}>
      {loading ? "Resolving…" : "Mark resolved"}
    </Button>
  );
}
