import type { Metadata } from "next";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Prices are set live per plan and shown before you pay.",
};

/**
 * Deliberately no hardcoded prices: plan costs come from the provider's
 * live catalogue and our margin is admin-configurable, so any number
 * written here would go stale (spec §9, §68).
 */
export default function PricingPage() {
  return (
    <div className="max-w-[640px] pt-10">
      <h1 className="font-display text-[34px] font-semibold">Pricing</h1>
      <GlassCard className="mt-6">
        <p className="text-[15px] text-ink-muted">
          Data, cable and bill prices are live and shown in full before you confirm — there are no hidden charges at
          checkout. Business and API accounts get their own pricing tiers.
        </p>
      </GlassCard>
      <Link href="/signup" className="mt-6 inline-block rounded-pill bg-accent px-6 py-3 text-[15px] font-semibold text-white">
        Create an account to see live prices
      </Link>
    </div>
  );
}
