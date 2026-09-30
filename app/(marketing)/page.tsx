import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Gift, Wifi, Zap } from "lucide-react";
import { getCurrentSession } from "@/lib/auth/session";
import { GlassCard } from "@/components/ui/GlassCard";
import { IconTile } from "@/components/ui/IconTile";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Data, airtime & bills — and Giveaway for everyone at once",
  description:
    "Buy mobile data, airtime, electricity and cable TV in seconds, or send airtime and data to a whole list of people in one go with Giveaway.",
  openGraph: {
    title: "Data, airtime & bills — and Giveaway for everyone at once",
    description: "Buy data, airtime, electricity and cable, or send to a whole list at once with Giveaway.",
    type: "website",
    url: env.NEXT_PUBLIC_APP_URL,
  },
  twitter: { card: "summary_large_image", title: "Data, airtime & bills, sorted" },
};

export default async function LandingPage() {
  const session = await getCurrentSession();
  if (session?.user?.id) redirect("/dashboard");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    url: env.NEXT_PUBLIC_APP_URL,
    description: "Nigerian data, airtime, electricity and cable payments with bulk Giveaway.",
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="pt-16 pb-12">
        <h1 className="font-display max-w-[640px] text-[44px] font-bold leading-[1.05] tracking-tight">
          Send data or airtime to everyone at once.
        </h1>
        <p className="mt-5 max-w-[520px] text-[17px] text-ink-muted">
          Paste a list of numbers, pick a network and an amount, and we deliver to each one — with a receipt for
          every recipient. Also: data, airtime, electricity and cable, from one wallet.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/signup" className="rounded-pill bg-accent px-6 py-3.5 text-[15px] font-semibold text-white">
            Create account
          </Link>
          <Link href="/services" className="rounded-pill bg-white px-6 py-3.5 text-[15px] font-semibold text-ink shadow-card">
            See services
          </Link>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <GlassCard>
          <IconTile icon={Gift} tone="rose" />
          <h2 className="font-display mt-3 text-[18px] font-semibold">Giveaway</h2>
          <p className="mt-1 text-[14px] text-ink-muted">
            Duplicates removed, numbers checked, failed sends refunded automatically.
          </p>
        </GlassCard>
        <GlassCard>
          <IconTile icon={Wifi} tone="blue" />
          <h2 className="font-display mt-3 text-[18px] font-semibold">Data &amp; airtime</h2>
          <p className="mt-1 text-[14px] text-ink-muted">MTN, Glo, Airtel and 9mobile from one balance.</p>
        </GlassCard>
        <GlassCard>
          <IconTile icon={Zap} tone="amber" />
          <h2 className="font-display mt-3 text-[18px] font-semibold">Bills</h2>
          <p className="mt-1 text-[14px] text-ink-muted">Electricity tokens and cable subscriptions without the queue.</p>
        </GlassCard>
      </section>
    </>
  );
}
