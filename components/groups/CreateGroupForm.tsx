"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { FormNotice } from "@/components/ui/Field";
import { friendlyError, safeFetch } from "@/lib/errors/client";

export function CreateGroupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    if (!name.trim()) {
      setError("Give your group a name first.");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await safeFetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, "We couldn't create this group"));
      return;
    }
    router.push(`/groups/${data.id}`);
  }

  return (
    <GlassCard className="flex flex-col gap-3">
      <label className="text-[13px] text-ink-muted">New group name</label>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Family, Staff, Church"
        className="bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
      />
      {error && <FormNotice kind="error">{error}</FormNotice>}
      <Button onClick={handleCreate} disabled={loading}>
        {loading ? "Creating…" : "Create group"}
      </Button>
    </GlassCard>
  );
}
