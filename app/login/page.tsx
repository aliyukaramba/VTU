"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Field, FormNotice } from "@/components/ui/Field";
import { friendlySignInError, TWO_FACTOR_REQUIRED } from "@/lib/errors/friendly";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  // The identifier the 2FA check last ran for, so a changed identifier is checked again before sign-in.
  const [checkedFor, setCheckedFor] = useState<string | null>(null);

  // Asks the server whether this account has two-factor on, so the code field can show before the password is sent.
  async function checkTwoFactor(id: string): Promise<boolean> {
    try {
      const res = await fetch("/api/auth/two-factor-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: id }),
      });
      if (!res.ok) return needsCode; // Sign-in still asks for the code if the account needs it.
      const data = await res.json();
      const required = Boolean(data.twoFactorRequired);
      setNeedsCode(required);
      setCheckedFor(id);
      if (!required) setCode("");
      return required;
    } catch {
      return needsCode;
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError("Enter your email or phone number and password to sign in.");
      return;
    }
    const id = identifier.trim();
    setLoading(true);
    setError(null);
    const requiresCode = checkedFor === id ? needsCode : await checkTwoFactor(id);
    if (requiresCode && !code.trim()) {
      setLoading(false);
      setError("Enter the 6-digit code from your authenticator app.");
      return;
    }

    let result: Awaited<ReturnType<typeof signIn>>;
    try {
      result = await signIn("credentials", { identifier: identifier.trim(), password, totp: code.trim(), redirect: false });
    } catch {
      setError("We couldn't reach the server. Check your internet connection and try again.");
      setLoading(false);
      return;
    }

    if (result?.error === TWO_FACTOR_REQUIRED) {
      setNeedsCode(true);
      setError("Enter the 6-digit code from your authenticator app to continue.");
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
          <Field
            label="Email or phone number"
            type="text"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            onBlur={() => {
              if (identifier.trim()) checkTwoFactor(identifier.trim());
            }}
            placeholder="Email or phone"
          />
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
              label="Authenticator code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="6-digit code"
            />
          )}
        </GlassCard>

        {error && <FormNotice kind="error">{error}</FormNotice>}

        <Button type="submit" fullWidth disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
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
