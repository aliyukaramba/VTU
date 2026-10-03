"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { FormNotice } from "@/components/ui/Field";
import { friendlyError, safeFetch } from "@/lib/errors/client";

export function DeleteGroupButton({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setLoading(true);
    setError(null);
    const res = await safeFetch(`/api/groups/${groupId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(friendlyError(res.status, data, "We couldn't delete this group"));
      setLoading(false);
      setConfirming(false);
      return;
    }
    router.push("/groups");
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="danger" onClick={handleDelete} disabled={loading}>
        {loading ? "Deleting…" : confirming ? "Tap again to confirm delete" : "Delete group"}
      </Button>
      {error && <FormNotice kind="error">{error}</FormNotice>}
    </div>
  );
}
