"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { friendlyError, safeFetch } from "@/lib/errors/client";

export function RemoveMemberButton({ groupId, memberId }: { groupId: string; memberId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRemove() {
    setLoading(true);
    setError(null);
    const res = await safeFetch(`/api/groups/${groupId}/members`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(friendlyError(res.status, data, "We couldn't remove this person"));
      setLoading(false);
      return;
    }
    router.refresh();
  }

  return (
    <span className="flex items-center gap-2">
      {error && (
        <span role="alert" className="max-w-[160px] text-right text-[11px] leading-tight text-danger">
          {error}
        </span>
      )}
      <button
        onClick={handleRemove}
        disabled={loading}
        aria-label="Remove this person from the group"
        className="tap-scale rounded-pill p-2 text-ink-faint hover:text-danger disabled:opacity-50"
      >
        <X size={16} />
      </button>
    </span>
  );
}
