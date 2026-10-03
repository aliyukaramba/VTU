"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

interface Favorite {
  id: string;
  kind: string;
  label: string;
  value: string;
}

const KIND_LABELS: Record<string, string> = {
  PHONE: "Phone number",
  METER: "Electricity meter",
  CABLE_ACCOUNT: "Cable account",
};

export function FavoritesManager({ initial }: { initial: Favorite[] }) {
  const [items, setItems] = useState(initial);
  const [kind, setKind] = useState<"PHONE" | "METER" | "CABLE_ACCOUNT">("PHONE");
  const [label, setLabel] = useState("");
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleAdd() {
    setLoading(true);
    setError(null);
    const res = await safeFetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, label, value }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't save this favorite"));
      return;
    }
    if (data.id) setItems((prev) => [data, ...prev]);
    setLabel("");
    setValue("");
  }

  async function handleRemove(id: string) {
    const removed = items.find((i) => i.id === id);
    setItems((prev) => prev.filter((i) => i.id !== id));
    setError(null);
    const res = await safeFetch("/api/favorites", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      // Put it back so the screen never claims something is gone when it isn't.
      if (removed) setItems((prev) => [removed, ...prev]);
      setError(friendlyError(res.status, await res.json(), "We couldn't remove this favorite"));
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <GlassCard key={item.id} className="flex items-center justify-between py-3">
          <div>
            <p className="text-[14px] font-medium">{item.label}</p>
            <p className="text-[12px] text-ink-faint">
              {KIND_LABELS[item.kind] ?? item.kind} · {item.value}
            </p>
          </div>
          <button onClick={() => handleRemove(item.id)} className="tap-scale rounded-pill p-2 text-ink-faint hover:text-danger">
            <X size={16} />
          </button>
        </GlassCard>
      ))}

      <GlassCard className="flex flex-col gap-3">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as typeof kind)}
          className="appearance-none bg-transparent text-[14px] text-ink outline-none"
        >
          {Object.entries(KIND_LABELS).map(([k, l]) => (
            <option key={k} value={k} className="bg-bg-elevated">
              {l}
            </option>
          ))}
        </select>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Label (e.g. Mum)"
          className="border-t border-border bg-transparent pt-3 text-[14px] text-ink outline-none placeholder:text-ink-faint"
        />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Number"
          className="border-t border-border bg-transparent pt-3 text-[14px] text-ink outline-none placeholder:text-ink-faint"
        />
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <Button onClick={handleAdd} disabled={loading || !label || !value}>
          {loading ? "Saving…" : "Save favorite"}
        </Button>
      </GlassCard>
    </div>
  );
}
