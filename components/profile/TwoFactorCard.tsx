"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, ShieldCheck, ShieldOff, Smartphone } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { IconTile } from "@/components/ui/IconTile";
import { Field, FormNotice } from "@/components/ui/Field";
import { friendlyError, safeFetch } from "@/lib/errors/client";

type Step = "idle" | "password" | "scan" | "codes" | "disable" | "regenerate";

interface Setup {
  secret: string;
  secretDisplay: string;
  otpauthUrl: string;
  qrDataUrl: string | null;
  setupToken: string;
}

export function TwoFactorCard({
  enabled,
  recoveryCodesLeft,
  isStaff,
  requiredForStaff,
}: {
  enabled: boolean;
  recoveryCodesLeft: number;
  isStaff: boolean;
  requiredForStaff: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("idle");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function reset(next: Step = "idle") {
    setStep(next);
    setPassword("");
    setCode("");
    setError(null);
  }

  async function call(url: string, body: unknown, fallback: string) {
    setBusy(true);
    setError(null);
    const res = await safeFetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, fallback));
      return null;
    }
    return data;
  }

  async function startSetup(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return setError("Enter your password to continue.");
    const data = await call("/api/profile/two-factor/setup", { password }, "We couldn't start the setup");
    if (!data) return;
    setSetup(data as Setup);
    setPassword("");
    setStep("scan");
  }

  async function confirmSetup(e: React.FormEvent) {
    e.preventDefault();
    if (code.replace(/\s/g, "").length !== 6) return setError("Enter the 6-digit code from your authenticator app.");
    const data = await call("/api/profile/two-factor/enable", { setupToken: setup?.setupToken, code }, "We couldn't check that code");
    if (!data) return;
    setCodes(data.recoveryCodes);
    setSetup(null);
    setCode("");
    setStep("codes");
  }

  async function turnOff(e: React.FormEvent) {
    e.preventDefault();
    if (!password || !code.trim()) return setError("Enter your password and a code to turn this off.");
    const data = await call("/api/profile/two-factor/disable", { password, code }, "We couldn't turn two-factor off");
    if (!data) return;
    reset();
    router.refresh();
  }

  async function regenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!password || !code.trim()) return setError("Enter your password and a code from your authenticator app.");
    const data = await call("/api/profile/two-factor/recovery-codes", { password, code }, "We couldn't make new recovery codes");
    if (!data) return;
    setCodes(data.recoveryCodes);
    setPassword("");
    setCode("");
    setStep("codes");
  }

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
    } catch {
      setError("We couldn't copy them. Select the codes and copy them by hand instead.");
    }
  }

  return (
    <GlassCard id="two-factor" className="flex scroll-mt-6 flex-col gap-4">
      <div className="flex items-center gap-3">
        <IconTile icon={enabled ? ShieldCheck : ShieldOff} tone={enabled ? "mint" : "amber"} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold">Two-factor sign-in</p>
          <p className="text-[12px] text-ink-faint">
            {enabled ? `On. ${recoveryCodesLeft} recovery code${recoveryCodesLeft === 1 ? "" : "s"} left.` : "Off. Adds a code from your phone to every sign-in."}
          </p>
        </div>
      </div>

      {!enabled && isStaff && (
        <FormNotice kind={requiredForStaff ? "error" : "info"}>
          {requiredForStaff ? "Staff accounts must turn this on before using the admin area." : "Staff accounts should turn this on. It protects everyone's wallets."}
        </FormNotice>
      )}

      {step === "idle" && !enabled && (
        <Button fullWidth onClick={() => reset("password")}>
          <Smartphone size={16} />
          Turn on two-factor
        </Button>
      )}

      {step === "idle" && enabled && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="secondary" fullWidth onClick={() => reset("regenerate")}>
            New recovery codes
          </Button>
          <Button variant="danger" fullWidth onClick={() => reset("disable")} disabled={isStaff && requiredForStaff}>
            Turn off
          </Button>
        </div>
      )}

      {step === "password" && (
        <form onSubmit={startSetup} className="flex flex-col gap-3">
          <p className="text-[13px] text-ink-muted">First, confirm it&apos;s you.</p>
          <Field label="Your password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <FormNotice kind="error">{error}</FormNotice>}
          <div className="grid grid-cols-2 gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Checking…" : "Continue"}
            </Button>
            <Button type="button" variant="secondary" onClick={() => reset()} disabled={busy}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {step === "scan" && setup && (
        <form onSubmit={confirmSetup} className="flex flex-col gap-4">
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-[13px] text-ink-muted">
            <li>Install an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, Authy or 1Password).</li>
            <li>
              {setup.qrDataUrl ? "On a computer, open the app and scan this code with your phone&apos;s camera. " : ""}
              On this phone, tap{" "}
              <a href={setup.otpauthUrl} className="font-semibold text-accent underline">
                Add to my authenticator app
              </a>
              .
            </li>
          </ol>
          {setup.qrDataUrl && (
            <div className="flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- a generated data URL; next/image can't optimise it */}
              <img
                src={setup.qrDataUrl}
                alt="QR code to add this account to your authenticator app"
                width={200}
                height={200}
                className="rounded-tile border border-border-strong bg-surface p-1"
              />
            </div>
          )}
          <div>
            <p className="mb-1.5 text-[12px] text-ink-faint">Can&apos;t scan? Choose &ldquo;enter a setup key&rdquo; in your app and type:</p>
            <p className="break-all rounded-tile bg-surface-strong px-3.5 py-3 text-center font-mono text-[15px] font-semibold tracking-wider">{setup.secretDisplay}</p>
          </div>
          <Field
            label="3. Type the 6-digit code your app shows"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            placeholder="123456"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/[^\d\s]/g, ""));
              setError(null);
            }}
            className="text-center text-[20px] tracking-[0.35em]"
          />
          {error && <FormNotice kind="error">{error}</FormNotice>}
          <div className="grid grid-cols-2 gap-2">
            <Button type="submit" disabled={busy || code.replace(/\s/g, "").length < 6}>
              {busy ? "Checking…" : "Turn on"}
            </Button>
            <Button type="button" variant="secondary" onClick={() => reset()} disabled={busy}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {step === "codes" && (
        <div className="flex flex-col gap-3">
          <FormNotice kind="success">Two-factor sign-in is on. Save these recovery codes now. They&apos;re shown only once.</FormNotice>
          <p className="text-[13px] text-ink-muted">
            If you lose your phone, each code lets you sign in one time. Keep them somewhere safe, like a password manager, and not on the phone itself.
          </p>
          <ul className="grid grid-cols-2 gap-2 rounded-tile bg-surface-strong px-3.5 py-3 font-mono text-[14px] font-semibold">
            {codes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          {error && <FormNotice kind="error">{error}</FormNotice>}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={copyCodes}>
              <Copy size={15} />
              {copied ? "Copied" : "Copy codes"}
            </Button>
            <Button
              onClick={() => {
                setCodes([]);
                setCopied(false);
                reset();
                router.refresh();
              }}
            >
              I&apos;ve saved them
            </Button>
          </div>
        </div>
      )}

      {(step === "disable" || step === "regenerate") && (
        <form onSubmit={step === "disable" ? turnOff : regenerate} className="flex flex-col gap-3">
          <p className="text-[13px] text-ink-muted">
            {step === "disable" ? "Turning this off makes your account easier to break into." : "Your old recovery codes will stop working."}
          </p>
          <Field label="Your password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
          <Field
            label={step === "disable" ? "Code from your app (or a recovery code)" : "Code from your app"}
            autoComplete="one-time-code"
            placeholder="123456"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(null);
            }}
          />
          {error && <FormNotice kind="error">{error}</FormNotice>}
          <div className="grid grid-cols-2 gap-2">
            <Button type="submit" variant={step === "disable" ? "danger" : "primary"} disabled={busy}>
              {busy ? "Working…" : step === "disable" ? "Turn off" : "Make new codes"}
            </Button>
            <Button type="button" variant="secondary" onClick={() => reset()} disabled={busy}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </GlassCard>
  );
}
