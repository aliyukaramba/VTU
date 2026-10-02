"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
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
    <Button variant="secondary" fullWidth className="!py-2.5 !text-[14px]" onClick={handleResolve} disabled={loading}>
      <Check size={16} />
      {loading ? "Resolving…" : "Mark resolved"}
    </Button>
  );
}
