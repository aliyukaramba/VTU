"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";

export function CreateGroupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleCreate() {
    if (!name.trim()) return;
    setLoading(true);
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    setLoading(false);
    if (res.ok) router.push(`/groups/${data.id}`);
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
      <Button onClick={handleCreate} disabled={loading}>
        {loading ? "Creating…" : "Create group"}
      </Button>
    </GlassCard>
  );
}
