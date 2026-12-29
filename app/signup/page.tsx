"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Field, FormNotice } from "@/components/ui/Field";
import { friendlyError, safeFetch } from "@/lib/errors/client";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks the form the way the server will, so people hear about a typo before they wait on a request. */
function checkForm(f: { firstName: string; lastName: string; email: string; phoneNumber: string; password: string }): string | null {
  if (!f.firstName.trim() || !f.lastName.trim()) return "Enter your first and last name.";
  if (!EMAIL_PATTERN.test(f.email.trim())) return "Enter a valid email address, like you@example.com.";
  if (f.phoneNumber.replace(/\D/g, "").length < 10) return "Enter your phone number, like 08012345678.";
  if (f.password.length < 10 || !/[a-zA-Z]/.test(f.password) || !/\d/.test(f.password)) {
    return "Choose a password with at least 10 characters, including a letter and a number.";
  }
  return null;
}

export default function SignupPage() {
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phoneNumber: "", password: "", referralCode: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-fill the referral code from a shared link, e.g. /signup?ref=ABCD2345.
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref) setForm((f) => ({ ...f, referralCode: ref.trim().toUpperCase() }));
  }, []);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const problem = checkForm(form);
    if (problem) {
      setError(problem);
      return;
    }
    setLoading(true);
    setError(null);

    const res = await safeFetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, referralCode: form.referralCode.trim() || undefined }),
    });
    const data = await res.json();

    if (!res.ok) {
      setError(friendlyError(res.status, data, "We couldn't create your account. Check your details and try again"));
      setLoading(false);
      return;
    }

    const result = await signIn("credentials", { email: form.email.trim(), password: form.password, redirect: false }).catch(() => null);
    if (!result || result.error) {
      // The account exists; only the automatic sign-in failed.
      setError("Your account is ready, but we couldn't sign you in automatically. Please sign in with your new email and password.");
      setLoading(false);
      return;
    }
    // Straight to verification: a code is already on its way to their email.
    window.location.assign("/profile?verify=1#verify");
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-[420px] flex-col justify-center px-6 py-10">
      <p className="font-display text-[28px] font-semibold">Create your account</p>
      <p className="mt-1 text-[14px] text-ink-muted">Buy data, airtime and bills, and send to everyone at once.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 flex flex-col gap-4">
        <GlassCard className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name" autoComplete="given-name" value={form.firstName} onChange={(e) => update("firstName", e.target.value)} />
            <Field label="Last name" autoComplete="family-name" value={form.lastName} onChange={(e) => update("lastName", e.target.value)} />
          </div>
          <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(e) => update("email", e.target.value)} />
          <Field
            label="Phone number"
            type="tel"
            autoComplete="tel"
            placeholder="08012345678"
            value={form.phoneNumber}
            onChange={(e) => update("phoneNumber", e.target.value)}
            hint="A Nigerian mobile number. We'll use it to help you recover your account."
          />
          <Field
            label="Password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
            hint="At least 10 characters, with a letter and a number."
          />
          <Field
            label="Referral code (optional)"
            autoComplete="off"
            placeholder="ABCD2345"
            value={form.referralCode}
            onChange={(e) => update("referralCode", e.target.value.toUpperCase())}
            hint="Got a code from a friend? Enter it here."
          />
        </GlassCard>

        {error && <FormNotice kind="error">{error}</FormNotice>}

        <Button type="submit" fullWidth disabled={loading}>
          {loading ? "Creating account…" : "Create account"}
        </Button>
        <p className="text-center text-[12px] leading-relaxed text-ink-muted">
          By registering, you agree to our{" "}
          <Link href="/terms" className="text-accent">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-accent">
            Privacy Policy
          </Link>
          .
        </p>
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
