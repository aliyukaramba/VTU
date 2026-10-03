"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { FormNotice } from "@/components/ui/Field";
import { friendlyError, safeFetch } from "@/lib/errors/client";

export function AcceptInviteButton({ businessId }: { businessId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAccept() {
    setLoading(true);
    setError(null);
    const res = await safeFetch(`/api/business/${businessId}/members/accept`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(friendlyError(res.status, data, "We couldn't accept this invitation"));
      setLoading(false);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button onClick={handleAccept} disabled={loading}>
        {loading ? "Joining…" : "Accept"}
      </Button>
      {error && <FormNotice kind="error">{error}</FormNotice>}
    </div>
  );
}
