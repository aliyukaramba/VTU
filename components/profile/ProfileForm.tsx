"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Field, FormNotice } from "@/components/ui/Field";
import { friendlyError, safeFetch } from "@/lib/errors/client";

interface Initial {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  line1: string;
  city: string;
  state: string;
}

export function ProfileForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const dirty = (Object.keys(initial) as (keyof Initial)[]).some((k) => form[k] !== initial[k]);

  function update<K extends keyof Initial>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    setNotice(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) {
      setNotice({ kind: "error", text: "Enter both your first and last name." });
      return;
    }
    setSaving(true);
    setNotice(null);
    const res = await safeFetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: form.firstName,
        lastName: form.lastName,
        dateOfBirth: form.dateOfBirth || undefined,
        address: { line1: form.line1, city: form.city, state: form.state },
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setNotice({ kind: "error", text: friendlyError(res.status, data, "We couldn't save your details") });
      return;
    }
    setNotice({ kind: "success", text: "Your details are saved." });
    router.refresh();
  }

  return (
    <form onSubmit={save}>
      <GlassCard className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" autoComplete="given-name" value={form.firstName} onChange={(e) => update("firstName", e.target.value)} />
          <Field label="Last name" autoComplete="family-name" value={form.lastName} onChange={(e) => update("lastName", e.target.value)} />
        </div>
        <Field
          label="Date of birth (optional)"
          type="date"
          autoComplete="bday"
          value={form.dateOfBirth}
          max={new Date().toISOString().slice(0, 10)}
          onChange={(e) => update("dateOfBirth", e.target.value)}
        />
        <Field label="Address (optional)" autoComplete="address-line1" value={form.line1} onChange={(e) => update("line1", e.target.value)} placeholder="House number and street" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="City" autoComplete="address-level2" value={form.city} onChange={(e) => update("city", e.target.value)} />
          <Field label="State" autoComplete="address-level1" value={form.state} onChange={(e) => update("state", e.target.value)} />
        </div>

        {notice && <FormNotice kind={notice.kind}>{notice.text}</FormNotice>}

        <Button type="submit" fullWidth disabled={saving || !dirty}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </GlassCard>
    </form>
  );
}
