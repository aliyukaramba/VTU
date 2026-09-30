"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await signIn("credentials", { email, password, redirect: false });

    if (!result || result.error) {
      // "CredentialsSignin" = wrong email/password. Anything else is a
      // real server-side message (rate limit, suspended, config error).
      setError(
        !result || result.error === "CredentialsSignin" || result.error === "Configuration"
          ? result?.error === "Configuration"
            ? "Server auth is misconfigured (check NEXTAUTH_SECRET / NEXTAUTH_URL)."
            : "Incorrect email or password."
          : result.error
      );
      setLoading(false);
      return;
    }
    // Hard navigation so the browser sends the fresh session cookie and
    // Next's client router cache can't replay an earlier redirect to /login.
    window.location.assign("/dashboard");
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-[420px] flex-col justify-center px-6">
      <p className="font-display text-[28px] font-semibold">Welcome back</p>
      <p className="mt-1 text-[14px] text-ink-muted">Sign in to your wallet.</p>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
        <GlassCard className="flex flex-col gap-4">
          <div>
            <label className="text-[13px] text-ink-muted">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full bg-transparent text-[16px] text-ink outline-none"
              placeholder="you@example.com"
            />
          </div>
          <div className="border-t border-border pt-4">
            <label className="text-[13px] text-ink-muted">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full bg-transparent text-[16px] text-ink outline-none"
              placeholder="••••••••"
            />
          </div>
        </GlassCard>

        {error && <p className="text-[13px] text-danger">{error}</p>}

        <Button type="submit" fullWidth disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-[13px] text-ink-muted">
        New here?{" "}
        <Link href="/signup" className="text-accent">
          Create an account
        </Link>
      </p>
    </div>
  );
}
