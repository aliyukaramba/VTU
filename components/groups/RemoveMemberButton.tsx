"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

export function RemoveMemberButton({ groupId, memberId }: { groupId: string; memberId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleRemove() {
    setLoading(true);
    await fetch(`/api/groups/${groupId}/members`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId }),
    });
    router.refresh();
  }

  return (
    <button onClick={handleRemove} disabled={loading} className="tap-scale rounded-pill p-2 text-ink-faint hover:text-danger">
      <X size={16} />
    </button>
  );
}
