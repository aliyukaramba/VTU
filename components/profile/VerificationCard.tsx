"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Mail, Smartphone } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { IconTile } from "@/components/ui/IconTile";
import { Field, FormNotice } from "@/components/ui/Field";
import { friendlyError, safeFetch } from "@/lib/errors/client";

type Channel = "EMAIL" | "PHONE";

interface RowProps {
  channel: Channel;
  value: string;
  verified: boolean;
  /** Open the code box straight away (used when we've just sent one at signup). */
  autoOpen?: boolean;
}

function VerifyRow({ channel, value, verified, autoOpen }: RowProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"send" | "confirm" | null>(null);
  const [notice, setNotice] = useState<{ kind: "error" | "success" | "info"; text: string } | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [editing, setEditing] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const timer = useRef<ReturnType<typeof setInterval>>();

  const isEmail = channel === "EMAIL";
  const noun = isEmail ? "email" : "phone number";

  useEffect(() => {
    if (cooldown <= 0) return;
    timer.current = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer.current);
  }, [cooldown > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  async function sendCode() {
    setBusy("send");
    setNotice(null);
    const res = await safeFetch("/api/profile/verification/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel }),
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      if (typeof data.retryAfterSeconds === "number") {
        setCooldown(data.retryAfterSeconds);
        setOpen(true); // a code is already on its way; let them type it
      }
      setNotice({ kind: "error", text: friendlyError(res.status, data, `We couldn't send a code to your ${noun}`) });
      return;
    }
    setOpen(true);
    setSentTo(data.sentTo ?? null);
    setCooldown(data.retryAfterSeconds ?? 60);
    setNotice({ kind: "info", text: `We sent a 6-digit code to ${data.sentTo ?? `your ${noun}`}. It works for a few minutes.` });
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (code.replace(/\s/g, "").length !== 6) {
      setNotice({ kind: "error", text: "Enter the 6-digit code we sent you." });
      return;
    }
    setBusy("confirm");
    setNotice(null);
    const res = await safeFetch("/api/profile/verification/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel, code }),
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setNotice({ kind: "error", text: friendlyError(res.status, data, "We couldn't check that code") });
      return;
    }
    setOpen(false);
    setCode("");
    router.refresh();
  }

  async function savePhone(e: React.FormEvent) {
    e.preventDefault();
    if (!newPhone.trim()) {
      setNotice({ kind: "error", text: "Enter your phone number." });
      return;
    }
    setBusy("send");
    setNotice(null);
    const res = await safeFetch("/api/profile/phone", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneNumber: newPhone }),
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setNotice({ kind: "error", text: friendlyError(res.status, data, "We couldn't update your number") });
      return;
    }
    setEditing(false);
    setNewPhone("");
    setOpen(false);
    setNotice({ kind: "success", text: "Number updated. Tap Verify to get a code on it." });
    router.refresh();
  }

  useEffect(() => {
    if (autoOpen && !verified) setOpen(true);
  }, [autoOpen, verified]);

  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      <div className="flex items-center gap-3">
        <IconTile icon={isEmail ? Mail : Smartphone} tone={verified ? "mint" : "amber"} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-ink-faint">{isEmail ? "Email" : "Phone number"}</p>
          <p className="truncate text-[14px] font-medium">{value || "Not added yet"}</p>
        </div>
        {verified ? (
          <span className="inline-flex items-center gap-1 rounded-pill bg-emerald-soft px-2.5 py-1 text-[11px] font-semibold text-emerald">
            <BadgeCheck size={13} /> Verified
          </span>
        ) : (
          <Button variant="primary" className="!px-4 !py-2 !text-[13px]" onClick={sendCode} disabled={busy !== null || cooldown > 0 || !value}>
            {busy === "send" ? "Sending…" : open ? (cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code") : "Verify"}
          </Button>
        )}
      </div>

      {!verified && open && (
        <form onSubmit={confirm} className="flex flex-col gap-3">
          <Field
            label={sentTo ? `Code sent to ${sentTo}` : "6-digit code"}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            placeholder="123456"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/[^\d\s]/g, ""));
              setNotice(null);
            }}
            className="text-center text-[20px] tracking-[0.35em]"
          />
          <Button type="submit" fullWidth disabled={busy !== null || code.replace(/\s/g, "").length < 6}>
            {busy === "confirm" ? "Checking…" : `Verify ${noun}`}
          </Button>
        </form>
      )}

      {!verified && !isEmail && !editing && (
        <button type="button" onClick={() => setEditing(true)} className="self-start text-[13px] font-medium text-accent">
          Wrong number? Change it
        </button>
      )}
      {!verified && !isEmail && editing && (
        <form onSubmit={savePhone} className="flex flex-col gap-3 rounded-tile border border-border-strong p-3">
          <Field label="Correct phone number" type="tel" autoComplete="tel" placeholder="08012345678" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <Button type="submit" className="!py-2.5 !text-[14px]" disabled={busy !== null}>
              Save number
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="!py-2.5 !text-[14px]"
              onClick={() => {
                setEditing(false);
                setNewPhone("");
                setNotice(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {notice && <FormNotice kind={notice.kind}>{notice.text}</FormNotice>}
    </div>
  );
}

export function VerificationCard({
  email,
  emailVerified,
  phone,
  phoneVerified,
  autoOpenEmail,
}: {
  email: string;
  emailVerified: boolean;
  phone: string;
  phoneVerified: boolean;
  autoOpenEmail?: boolean;
}) {
  return (
    <GlassCard className="divide-y divide-border !p-0">
      <VerifyRow channel="EMAIL" value={email} verified={emailVerified} autoOpen={autoOpenEmail} />
      <VerifyRow channel="PHONE" value={phone} verified={phoneVerified} />
    </GlassCard>
  );
}
