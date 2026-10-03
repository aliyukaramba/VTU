"use client";

import { useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { WebhookManager } from "@/components/business/WebhookManager";
import { safeFetch, friendlyError } from "@/lib/errors/client";

interface Client {
  id: string;
  name: string;
  isActive: boolean;
}

const KEY_PERMISSIONS = [
  { key: "MAKE_TRANSACTION", label: "Make purchases" },
  { key: "VIEW_TRANSACTIONS", label: "View transactions" },
  { key: "VIEW_WALLET", label: "View wallet balance" },
] as const;

export function ApiClientManager({ businessId, initialClients }: { businessId: string; initialClients: Client[] }) {
  const [clients, setClients] = useState(initialClients);
  const [newClientName, setNewClientName] = useState("");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(["VIEW_TRANSACTIONS"]);

  function togglePermission(key: string) {
    setSelectedPermissions((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  async function createClient() {
    if (!newClientName.trim()) return;
    setBusy(true);
    setError(null);

    const res = await safeFetch(`/api/business/${businessId}/api-clients`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newClientName }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't create this API client"));
      setBusy(false);
      return;
    }

    setClients((c) => [...c, { id: data.id, name: data.name, isActive: data.isActive }]);
    setNewClientName("");
    setBusy(false);
  }

  async function generateKey(clientId: string, environment: "TEST" | "LIVE") {
    setBusy(true);
    setError(null);

    const res = await safeFetch(`/api/business/${businessId}/api-clients/${clientId}/keys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ environment, permissions: selectedPermissions }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't generate a key"));
      setBusy(false);
      return;
    }

    setRevealedKey(data.fullKey);
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-3">
      {revealedKey && (
        <GlassCard className="border-accent">
          <p className="text-[13px] font-medium text-accent">Copy this key now — it won&apos;t be shown again</p>
          <p className="mt-2 break-all font-mono text-[13px]">{revealedKey}</p>
          <Button variant="secondary" className="mt-3" onClick={() => setRevealedKey(null)}>
            Done
          </Button>
        </GlassCard>
      )}

      <GlassCard className="flex flex-col gap-2">
        <p className="text-[13px] text-ink-muted">Permissions for newly generated keys</p>
        {KEY_PERMISSIONS.map(({ key, label }) => (
          <label key={key} className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={selectedPermissions.includes(key)} onChange={() => togglePermission(key)} />
            {label}
          </label>
        ))}
        {selectedPermissions.length === 0 && (
          <p className="text-[12px] text-danger">Select at least one permission to generate a key.</p>
        )}
      </GlassCard>

      {clients.map((client) => (
        <GlassCard key={client.id}>
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium">{client.name}</span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => generateKey(client.id, "TEST")} disabled={busy || selectedPermissions.length === 0}>
              Test key
            </Button>
            <Button onClick={() => generateKey(client.id, "LIVE")} disabled={busy || selectedPermissions.length === 0}>
              Live key
            </Button>
          </div>
        </div>
        <WebhookManager businessId={businessId} clientId={client.id} />
        </GlassCard>
      ))}

      <GlassCard className="flex flex-col gap-3">
        <label className="text-[13px] text-ink-muted">New API client name</label>
        <input
          value={newClientName}
          onChange={(e) => setNewClientName(e.target.value)}
          placeholder="e.g. Website integration"
          className="bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
        />
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <Button onClick={createClient} disabled={busy}>
          Add API client
        </Button>
      </GlassCard>
    </div>
  );
}
