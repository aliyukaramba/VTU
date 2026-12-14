"use client";

import { useState } from "react";
import { Check, ShieldCheck } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

export type LiveStatus = "NONE" | "PENDING" | "APPROVED" | "REJECTED";

export interface LiveApplicationView {
  useCase: string;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

const COPY: Record<LiveStatus, { title: string; tone: string }> = {
  NONE: { title: "Not applied", tone: "bg-surface-strong text-ink-muted" },
  PENDING: { title: "Under review", tone: "bg-warn-soft text-warn" },
  APPROVED: { title: "Approved", tone: "bg-emerald-soft text-emerald" },
  REJECTED: { title: "Not approved", tone: "bg-danger-soft text-danger" },
};

/** Live keys are issued only after an application is approved. Test keys need no approval. */
export function LiveAccessCard({
  businessId,
  initialStatus,
  initialApplication,
}: {
  businessId: string;
  initialStatus: LiveStatus;
  initialApplication: LiveApplicationView | null;
}) {
  const [status, setStatus] = useState<LiveStatus>(initialStatus);
  const [application, setApplication] = useState(initialApplication);
  const [useCase, setUseCase] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function apply() {
    setBusy(true);
    setError(null);
    const res = await safeFetch(`/api/business/${businessId}/live-access`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ useCase }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(friendlyError(res.status, data, "Couldn't send your application"));
      return;
    }
    setStatus("PENDING");
    setApplication({ useCase: useCase.trim(), reviewNote: null, createdAt: new Date().toISOString(), reviewedAt: null });
    setUseCase("");
  }

  const copy = COPY[status];
  const canApply = status === "NONE" || status === "REJECTED";

  return (
    <GlassCard className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck size={18} className="text-ink-muted" />
          <p className="text-[15px] font-semibold">Live access</p>
        </div>
        <span className={`rounded-pill px-2.5 py-0.5 text-[12px] font-medium ${copy.tone}`}>{copy.title}</span>
      </div>

      {status === "NONE" && (
        <p className="text-[13px] text-ink-muted">
          Test keys work straight away. To move real money through the API, apply for live access. We review each
          application before live keys are issued.
        </p>
      )}

      {status === "PENDING" && (
        <p className="text-[13px] text-ink-muted">
          Thanks, we&apos;ve received your application and will notify you once it&apos;s decided.
        </p>
      )}

      {status === "APPROVED" && (
        <p className="flex items-center gap-2 text-[13px] text-ink-muted">
          <Check size={16} className="text-emerald" /> Live keys are enabled for this business.
        </p>
      )}

      {status === "REJECTED" && application?.reviewNote && (
        <div className="rounded-tile bg-danger-soft px-3.5 py-3 text-[13px] text-danger">
          Reason: {application.reviewNote}
        </div>
      )}

      {canApply && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`use-case-${businessId}`} className="text-[13px] text-ink-muted">
            How will you use the API? Include what you will buy, roughly how often, and your website or app.
          </label>
          <textarea
            id={`use-case-${businessId}`}
            value={useCase}
            onChange={(e) => setUseCase(e.target.value)}
            maxLength={1000}
            rows={4}
            className="w-full rounded-tile border border-border-strong bg-surface-strong/60 px-3.5 py-3 text-[15px] text-ink outline-none placeholder:text-ink-faint focus:border-[#16bac6] focus:ring-2 focus:ring-[#16bac6]/30"
            placeholder="e.g. We resell airtime and data on our website to customers across Lagos, about 300 orders a month."
          />
          {error && <p className="text-[13px] text-danger">{error}</p>}
          <Button className="self-start" onClick={apply} disabled={busy || useCase.trim().length < 20}>
            {status === "REJECTED" ? "Apply again" : "Apply for live access"}
          </Button>
        </div>
      )}
    </GlassCard>
  );
}
