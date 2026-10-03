"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export function CreateBusinessForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (name.trim().length < 2) return setError("Enter a business name");
    setLoading(true);
    setError(null);

    const res = await safeFetch("/api/business", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();

    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't create this business"));
      setLoading(false);
      return;
    }

    router.push(`/business/${data.id}`);
  }

  return (
    <GlassCard className="flex flex-col gap-3">
      <label className="text-[13px] text-ink-muted">Business name</label>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Chidinma Digital Services"
        className="bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
      />
      {error && <p className="text-[13px] text-danger">{error}</p>}
      <Button onClick={handleSubmit} disabled={loading}>
        {loading ? "Creating…" : "Create business account"}
      </Button>
    </GlassCard>
  );
}
