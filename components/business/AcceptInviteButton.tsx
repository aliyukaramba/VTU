"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

export function AcceptInviteButton({ businessId }: { businessId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleAccept() {
    setLoading(true);
    await fetch(`/api/business/${businessId}/members/accept`, { method: "POST" });
    router.refresh();
  }

  return (
    <Button onClick={handleAccept} disabled={loading}>
      {loading ? "Joining…" : "Accept"}
    </Button>
  );
}
