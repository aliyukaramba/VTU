"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";

const FIELDS = [
  { key: "inviteCode", placeholder: "Invite code", type: "password", autoComplete: "off" },
  { key: "email", placeholder: "Work email", type: "email", autoComplete: "username" },
  { key: "phoneNumber", placeholder: "+2348012345678", type: "tel", autoComplete: "tel" },
  { key: "password", placeholder: "Password (12+ characters)", type: "password", autoComplete: "new-password" },
] as const;

export function AdminSignupForm() {
  const [form, setForm] = useState({ inviteCode: "", firstName: "", lastName: "", email: "", phoneNumber: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    let res: Response;
    try {
      res = await fetch("/api/admin/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
      setLoading(false);
      return;
    }
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const fieldErrors =
        data?.details && typeof data.details === "object"
          ? (Object.values(data.details) as string[][]).flat().filter(Boolean)
          : [];
      const base = typeof data.error === "string" ? data.error : "Couldn't create the account.";
      setError(fieldErrors.length ? `${base}: ${fieldErrors.join("; ")}` : base);
      setLoading(false);
      return;
    }

    const result = await signIn("credentials", { email: form.email, password: form.password, redirect: false });
    if (!result || result.error) {
      setError("Account created, but automatic sign-in failed. Please sign in.");
      setLoading(false);
      return;
    }
    window.location.assign("/admin");
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
        <GlassCard className="flex flex-col gap-4">
          <div className="flex gap-3">
            <input
              required
              placeholder="First name"
              autoComplete="given-name"
              value={form.firstName}
              onChange={(e) => update("firstName", e.target.value)}
              className="w-1/2 bg-transparent text-[15px] text-ink outline-none"
            />
            <input
              required
              placeholder="Last name"
              autoComplete="family-name"
              value={form.lastName}
              onChange={(e) => update("lastName", e.target.value)}
              className="w-1/2 border-l border-border bg-transparent pl-3 text-[15px] text-ink outline-none"
            />
          </div>
          {FIELDS.map((f) => (
            <input
              key={f.key}
              required
              type={f.type}
              placeholder={f.placeholder}
              autoComplete={f.autoComplete}
              value={form[f.key]}
              onChange={(e) => update(f.key, e.target.value)}
              className="border-t border-border bg-transparent pt-4 text-[15px] text-ink outline-none"
            />
          ))}
        </GlassCard>

        {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}

        <Button type="submit" fullWidth disabled={loading}>
          {loading ? "Creating account…" : "Create admin account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-[13px] text-ink-muted">
        Already have access?{" "}
        <Link href="/admin-login" className="text-accent">
          Sign in
        </Link>
      </p>
    </>
  );
}
