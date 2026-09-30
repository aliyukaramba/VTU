import type { Metadata } from "next";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get help with a purchase or your account.",
};

export default function ContactPage() {
  return (
    <div className="max-w-[640px] pt-10">
      <h1 className="font-display text-[34px] font-semibold">Contact</h1>
      <GlassCard className="mt-6">
        <p className="text-[15px] text-ink-muted">
          The fastest way to get help is a support ticket from inside the app — you can attach the exact
          transaction, and we can see its full provider history.
        </p>
        <Link href="/support" className="mt-4 inline-block text-[14px] text-accent">
          Open Support →
        </Link>
      </GlassCard>
    </div>
  );
}
