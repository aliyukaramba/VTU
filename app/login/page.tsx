"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Field, FormNotice } from "@/components/ui/Field";
import { friendlySignInError, TWO_FACTOR_REQUIRED } from "@/lib/errors/friendly";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password to sign in.");
      return;
    }
    if (needsCode && !code.trim()) {
      setError("Enter the code from your authenticator app.");
      return;
    }
    setLoading(true);
    setError(null);

    let result: Awaited<ReturnType<typeof signIn>>;
    try {
      result = await signIn("credentials", { email: email.trim(), password, totp: code.trim(), redirect: false });
    } catch {
      setError("We couldn't reach the server. Check your internet connection and try again.");
      setLoading(false);
      return;
    }

    if (result?.error === TWO_FACTOR_REQUIRED) {
      setNeedsCode(true);
      setLoading(false);
      return;
    }
    if (!result || result.error) {
      if (result?.error === "Configuration") console.error("[login] NextAuth reported a configuration error (check NEXTAUTH_SECRET / NEXTAUTH_URL)");
      setError(friendlySignInError(result?.error));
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

      <form onSubmit={handleSubmit} noValidate className="mt-8 flex flex-col gap-4">
        <GlassCard className="flex flex-col gap-4">
          <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          <Field
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
          />
          {needsCode && (
            <Field
              label="Authentication code"
              inputMode="text"
              autoComplete="one-time-code"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              hint="Open your authenticator app and type the 6-digit code. Lost your phone? Use one of your recovery codes."
            />
          )}
        </GlassCard>

        {error && <FormNotice kind="error">{error}</FormNotice>}

        <Button type="submit" fullWidth disabled={loading}>
          {loading ? "Signing in…" : needsCode ? "Verify and sign in" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-[13px] text-ink-muted">
        <Link href="/forgot-password" className="text-accent">
          Forgot your password?
        </Link>
      </p>
      <p className="mt-3 text-center text-[13px] text-ink-muted">
        New here?{" "}
        <Link href="/signup" className="text-accent">
          Create an account
        </Link>
      </p>
    </div>
  );
}
