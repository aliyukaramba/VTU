"use client";

import { useCallback, useEffect, useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

interface Member {
  id: string;
  role: string;
  acceptedAt: string | null;
  email: string;
}

const ROLES = ["ADMIN", "FINANCE", "DEVELOPER", "STAFF", "VIEWER"] as const;

export function TeamManager({ businessId }: { businessId: string }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number]>("STAFF");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const res = await safeFetch(`/api/business/${businessId}/members`);
    if (res.ok) setMembers((await res.json()).data);
  }, [businessId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleInvite() {
    setLoading(true);
    setError(null);
    const res = await safeFetch(`/api/business/${businessId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't send this invite"));
      return;
    }
    setEmail("");
    load();
  }

  return (
    <div className="flex flex-col gap-3">
      {members.map((m) => (
        <GlassCard key={m.id} className="flex items-center justify-between py-3">
          <div>
            <p className="text-[14px] font-medium">{m.email}</p>
            <p className="text-[12px] text-ink-faint">{m.role}</p>
          </div>
          {!m.acceptedAt && <span className="text-[11px] text-warn">Pending</span>}
        </GlassCard>
      ))}

      <GlassCard className="flex flex-col gap-3">
        <label className="text-[13px] text-ink-muted">Invite a teammate (they must already have an account)</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="teammate@example.com"
          className="bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as (typeof ROLES)[number])}
          className="appearance-none bg-transparent text-[14px] text-ink outline-none"
        >
          {ROLES.map((r) => (
            <option key={r} value={r} className="bg-bg-elevated">
              {r}
            </option>
          ))}
        </select>
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <Button onClick={handleInvite} disabled={loading || !email}>
          {loading ? "Inviting…" : "Send invite"}
        </Button>
      </GlassCard>
    </div>
  );
}
