"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { safeFetch, friendlyError } from "@/lib/errors/client";

interface ReferralMe {
  code: string;
  sc: { balanceSc: number; isFrozen: boolean };
  stats: { referredCount: number; rewardedCount: number; totalEarnedSc: number };
  program: { enabled: boolean; rewardSc: number };
}

export default function ReferralsPage() {
  const [data, setData] = useState<ReferralMe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    safeFetch("/api/referrals/me")
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) return setError(friendlyError(r.status, body, "Couldn't load your referral details"));
        setData(body);
      })
      .catch(() => setError("Couldn't load your referral details. Check your connection and try again."));
  }, []);

  const link = data && typeof window !== "undefined" ? `${window.location.origin}/signup?ref=${data.code}` : "";

  async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Refer & earn" backHref="/settings" />

      {error && <p className="text-[13px] text-danger">{error}</p>}
      {!data && !error && <p className="text-[13px] text-ink-muted">Loading…</p>}

      {data && (
        <>
          <GlassCard className="flex flex-col gap-1">
            <p className="text-[13px] text-ink-muted">Your SC balance</p>
            <p className="font-display text-[32px] font-bold tracking-tight">{data.sc.balanceSc} SC</p>
            <p className="text-[12px] text-ink-faint">1 SC = ₦1. SC can be used to pay for airtime and data.</p>
            {data.sc.isFrozen && <p className="mt-2 text-[12px] text-danger">SC spending is paused on your account.</p>}
          </GlassCard>

          <GlassCard className="flex flex-col gap-3">
            {data.program.enabled && data.program.rewardSc > 0 ? (
              <p className="text-[14px]">
                Earn <span className="font-semibold">{data.program.rewardSc} SC</span> for every friend who signs up with your code and makes their first purchase.
              </p>
            ) : (
              <p className="text-[14px] text-ink-muted">The referral program is paused right now. Check back soon.</p>
            )}

            <div className="flex flex-col gap-1">
              <p className="text-[12px] text-ink-faint">Your referral code</p>
              <p className="font-display text-[24px] font-bold tracking-widest">{data.code}</p>
            </div>

            <div className="flex gap-2">
              <Button fullWidth onClick={() => copy(data.code)}>
                {copied ? "Copied" : "Copy code"}
              </Button>
              <Button fullWidth variant="secondary" onClick={() => copy(link)}>
                Copy link
              </Button>
            </div>
          </GlassCard>

          <GlassCard className="grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="font-display text-[20px] font-bold">{data.stats.referredCount}</p>
              <p className="text-[12px] text-ink-faint">Signed up</p>
            </div>
            <div>
              <p className="font-display text-[20px] font-bold">{data.stats.rewardedCount}</p>
              <p className="text-[12px] text-ink-faint">Rewarded</p>
            </div>
            <div>
              <p className="font-display text-[20px] font-bold">{data.stats.totalEarnedSc}</p>
              <p className="text-[12px] text-ink-faint">SC earned</p>
            </div>
          </GlassCard>
        </>
      )}
    </div>
  );
}
