"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";

export default function SignupPage() {
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phoneNumber: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    let res: Response;
    try {
      res = await fetch("/api/auth/signup", {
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
      const fieldErrors = data?.details && typeof data.details === "object"
        ? (Object.values(data.details) as string[][]).flat().filter(Boolean)
        : [];
      const base = typeof data.error === "string" ? data.error : "Couldn't create your account. Check your details and try again.";
      setError(
        fieldErrors.length
          ? `${base}: ${fieldErrors.join("; ")}`
          : res.status >= 500
            ? `${base} (server error ${res.status} — check the server logs / database migrations / env vars)`
            : base
      );
      setLoading(false);
      return;
    }

    const result = await signIn("credentials", { email: form.email, password: form.password, redirect: false });
    if (!result || result.error) {
      // Account exists but auto sign-in failed: say why instead of
      // silently bouncing to /login.
      setError(`Account created, but automatic sign-in failed (${result?.error ?? "no response"}). Please sign in manually.`);
      setLoading(false);
      return;
    }
    window.location.assign("/dashboard");
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-[420px] flex-col justify-center px-6 py-10">
      <p className="font-display text-[28px] font-semibold">Create your account</p>
      <p className="mt-1 text-[14px] text-ink-muted">Buy data, airtime and bills — and send to everyone at once.</p>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
        <GlassCard className="flex flex-col gap-4">
          <div className="flex gap-3">
            <input
              required
              placeholder="First name"
              value={form.firstName}
              onChange={(e) => update("firstName", e.target.value)}
              className="w-1/2 bg-transparent text-[15px] text-ink outline-none"
            />
            <input
              required
              placeholder="Last name"
              value={form.lastName}
              onChange={(e) => update("lastName", e.target.value)}
              className="w-1/2 border-l border-border pl-3 bg-transparent text-[15px] text-ink outline-none"
            />
          </div>
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            className="border-t border-border bg-transparent pt-4 text-[15px] text-ink outline-none"
          />
          <input
            required
            type="tel"
            placeholder="+2348012345678"
            value={form.phoneNumber}
            onChange={(e) => update("phoneNumber", e.target.value)}
            className="border-t border-border bg-transparent pt-4 text-[15px] text-ink outline-none"
          />
          <input
            required
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
            className="border-t border-border bg-transparent pt-4 text-[15px] text-ink outline-none"
          />
        </GlassCard>

        {error && <p className="text-[13px] text-danger">{error}</p>}

        <Button type="submit" fullWidth disabled={loading}>
          {loading ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-[13px] text-ink-muted">
        Already have an account?{" "}
        <Link href="/login" className="text-accent">
          Sign in
        </Link>
      </p>
    </div>
  );
}
