"use client";

import { Suspense, useState } from "react";
import { signIn, signOut } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { AdminAuthShell } from "@/components/auth/AdminAuthShell";
import { friendlySignInError, TWO_FACTOR_REQUIRED } from "@/lib/errors/friendly";
import { safeFetch } from "@/lib/errors/client";

function AdminLoginForm() {
  const params = useSearchParams();
  const rawNext = params.get("next") ?? "";
  // Only ever return to an admin page — never an arbitrary URL.
  const next = /^\/admin(\/[A-Za-z0-9\-_/]*)?$/.test(rawNext) ? rawNext : "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await signIn("credentials", { email, password, totp: code.trim(), redirect: false });
    if (result?.error === TWO_FACTOR_REQUIRED) {
      setNeedsCode(true);
      setLoading(false);
      return;
    }
    if (!result || result.error) {
      if (result?.error === "Configuration") console.error("[admin-login] NextAuth reported a configuration error (check NEXTAUTH_SECRET / NEXTAUTH_URL)");
      setError(friendlySignInError(result?.error));
      setLoading(false);
      return;
    }

    // Signed in — but only staff may stay in this area.
    const check = await safeFetch("/api/admin/auth/check").then((r) => r.json()).catch(() => null);
    if (!check?.admin) {
      await signOut({ redirect: false });
      setError("This account doesn't have admin access. If you're a customer, use the regular sign-in page instead.");
      setLoading(false);
      return;
    }

    window.location.assign(next);
  }

  return (
    <AdminAuthShell title="Admin sign in" subtitle="Staff access only. Customers sign in on the main page.">
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
        <GlassCard className="flex flex-col gap-4">
          <div>
            <label htmlFor="email" className="text-[13px] text-ink-muted">Work email</label>
            <input
              id="email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full bg-transparent text-[16px] text-ink outline-none"
              placeholder="you@company.com"
            />
          </div>
          <div className="border-t border-border pt-4">
            <label htmlFor="password" className="text-[13px] text-ink-muted">Password</label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full bg-transparent text-[16px] text-ink outline-none"
              placeholder="••••••••••••"
            />
          </div>
          {needsCode && (
            <div className="border-t border-border pt-4">
              <label htmlFor="code" className="text-[13px] text-ink-muted">Authentication code</label>
              <input
                id="code"
                required
                autoFocus
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="mt-1 w-full bg-transparent text-[16px] text-ink outline-none"
                placeholder="123456"
              />
              <p className="mt-1 text-[12px] text-ink-faint">The 6-digit code from your authenticator app, or a recovery code.</p>
            </div>
          )}
        </GlassCard>

        {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}

        <Button type="submit" fullWidth disabled={loading}>
          {loading ? "Signing in…" : needsCode ? "Verify and sign in" : "Sign in to admin"}
        </Button>
        <p className="text-center text-[13px] text-ink-muted">
          <a href="/forgot-password" className="text-accent">Forgot your password?</a>
        </p>
      </form>
    </AdminAuthShell>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense>
      <AdminLoginForm />
    </Suspense>
  );
}
