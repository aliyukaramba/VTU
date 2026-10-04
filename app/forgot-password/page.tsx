"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Field, FormNotice } from "@/components/ui/Field";
import { friendlyError, safeFetch } from "@/lib/errors/client";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<"email" | "reset" | "done">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "error" | "success" | "info"; text: string } | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval>>();

  useEffect(() => {
    if (cooldown <= 0) return;
    timer.current = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer.current);
  }, [cooldown > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    if (!EMAIL_PATTERN.test(email.trim())) {
      setNotice({ kind: "error", text: "Enter the email address you signed up with, like you@example.com." });
      return;
    }
    setBusy(true);
    setNotice(null);
    const res = await safeFetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim() }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setNotice({ kind: "error", text: friendlyError(res.status, data, "We couldn't send a code just now") });
      return;
    }
    setStep("reset");
    setCooldown(60);
    setNotice({ kind: "info", text: data.message ?? "If there's an account for that email, we've sent a 6-digit code to it." });
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    if (code.replace(/\s/g, "").length !== 6) {
      setNotice({ kind: "error", text: "Enter the 6-digit code we emailed you." });
      return;
    }
    if (password.length < 10 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      setNotice({ kind: "error", text: "Choose a password with at least 10 characters, including a letter and a number." });
      return;
    }
    if (password !== again) {
      setNotice({ kind: "error", text: "The two passwords don't match. Type the same one in both boxes." });
      return;
    }
    setBusy(true);
    setNotice(null);
    const res = await safeFetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), code, newPassword: password }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setNotice({ kind: "error", text: friendlyError(res.status, data, "We couldn't reset your password") });
      return;
    }
    setStep("done");
    setNotice(null);
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-[420px] flex-col justify-center px-6 py-10">
      <p className="font-display text-[28px] font-semibold">{step === "done" ? "Password changed" : "Reset your password"}</p>
      <p className="mt-1 text-[14px] text-ink-muted">
        {step === "email" && "Enter your email and we'll send you a 6-digit code."}
        {step === "reset" && "Type the code from your email and choose a new password."}
        {step === "done" && "You can sign in with your new password now."}
      </p>

      {step === "email" && (
        <form onSubmit={sendCode} noValidate className="mt-8 flex flex-col gap-4">
          <GlassCard>
            <Field label="Email" type="email" autoComplete="email" autoFocus placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </GlassCard>
          {notice && <FormNotice kind={notice.kind}>{notice.text}</FormNotice>}
          <Button type="submit" fullWidth disabled={busy}>
            {busy ? "Sending…" : "Send me a code"}
          </Button>
        </form>
      )}

      {step === "reset" && (
        <form onSubmit={reset} noValidate className="mt-8 flex flex-col gap-4">
          <GlassCard className="flex flex-col gap-4">
            <Field
              label="6-digit code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={7}
              placeholder="123456"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/[^\d\s]/g, ""));
                setNotice(null);
              }}
              className="text-center text-[20px] tracking-[0.35em]"
              hint={`Sent to ${email.trim()}. Check your spam folder if you can't see it.`}
            />
            <Field
              label="New password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint="At least 10 characters, with a letter and a number."
            />
            <Field label="Type the new password again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </GlassCard>
          {notice && <FormNotice kind={notice.kind}>{notice.text}</FormNotice>}
          <Button type="submit" fullWidth disabled={busy}>
            {busy ? "Changing…" : "Change password"}
          </Button>
          <button
            type="button"
            onClick={() => void sendCode()}
            disabled={busy || cooldown > 0}
            className="text-center text-[13px] font-medium text-accent disabled:text-ink-faint"
          >
            {cooldown > 0 ? `Send another code in ${cooldown}s` : "Send another code"}
          </button>
        </form>
      )}

      {step === "done" && (
        <div className="mt-8 flex flex-col gap-4">
          <FormNotice kind="success">Your password has been changed. If you use two-factor sign-in, you&apos;ll still need your authenticator code.</FormNotice>
          <Link
            href="/login"
            className="tap-scale inline-flex items-center justify-center rounded-pill bg-accent px-5 py-3.5 text-[15px] font-semibold text-white"
          >
            Go to sign in
          </Link>
        </div>
      )}

      {step !== "done" && (
        <p className="mt-6 text-center text-[13px] text-ink-muted">
          Remembered it?{" "}
          <Link href="/login" className="text-accent">
            Sign in
          </Link>
        </p>
      )}
    </div>
  );
}
