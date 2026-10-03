"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export function AddMemberForm({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleAdd() {
    setLoading(true);
    setError(null);
    const res = await safeFetch(`/api/groups/${groupId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneNumber: phone, name: name || undefined }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't add this recipient"));
      return;
    }
    setPhone("");
    setName("");
    router.refresh();
  }

  return (
    <GlassCard className="flex flex-col gap-3">
      <label className="text-[13px] text-ink-muted">Add a recipient</label>
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name (optional)"
          className="w-1/2 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-faint"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone number"
          className="w-1/2 border-l border-border pl-3 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-faint"
        />
      </div>
      {error && <p className="text-[12px] text-danger">{error}</p>}
      <Button variant="secondary" onClick={handleAdd} disabled={loading || !phone}>
        {loading ? "Adding…" : "Add"}
      </Button>
    </GlassCard>
  );
}
