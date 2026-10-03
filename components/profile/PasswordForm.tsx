"use client";

import { useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Field, FormNotice } from "@/components/ui/Field";
import { friendlyError, safeFetch } from "@/lib/errors/client";

export function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const longEnough = next.length >= 10 && /[a-zA-Z]/.test(next) && /\d/.test(next);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!longEnough) {
      setNotice({ kind: "error", text: "Choose a password with at least 10 characters, including a letter and a number." });
      return;
    }
    if (next !== again) {
      setNotice({ kind: "error", text: "The two new passwords don't match. Type the same one in both boxes." });
      return;
    }
    setSaving(true);
    setNotice(null);
    const res = await safeFetch("/api/profile/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: current, newPassword: next }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setNotice({ kind: "error", text: friendlyError(res.status, data, "We couldn't change your password") });
      return;
    }
    setCurrent("");
    setNext("");
    setAgain("");
    setNotice({ kind: "success", text: "Password changed. Use the new one next time you sign in." });
  }

  return (
    <form onSubmit={submit}>
      <GlassCard className="flex flex-col gap-4">
        <Field label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <Field
          label="New password"
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          hint="At least 10 characters, with a letter and a number."
        />
        <Field label="Type the new password again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />

        {notice && <FormNotice kind={notice.kind}>{notice.text}</FormNotice>}

        <Button type="submit" fullWidth disabled={saving || !current || !next || !again}>
          {saving ? "Changing…" : "Change password"}
        </Button>
      </GlassCard>
    </form>
  );
}
