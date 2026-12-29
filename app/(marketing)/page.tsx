import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Briefcase, Code, Gift, Phone, Store, Tv, Users, Wifi, Zap, type LucideIcon } from "lucide-react";
import { IconTile, type TileTone } from "@/components/ui/IconTile";
import { getCurrentSession } from "@/lib/auth/session";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Airtime, data and bills",
  description:
    "Buy airtime and data for every major network, pay electricity and cable TV, and send to a whole list of numbers at once. One wallet, a receipt for every transaction.",
  openGraph: {
    title: "Airtime, data and bills",
    description: "Airtime, data, electricity and cable TV from one wallet, with bulk sending and a developer API.",
    type: "website",
    url: env.NEXT_PUBLIC_APP_URL,
  },
  twitter: { card: "summary_large_image", title: "Airtime, data and bills" },
};

const SERVICES: { name: string; body: string; icon: LucideIcon; tone: TileTone }[] = [
  { name: "Airtime", icon: Phone, tone: "sky", body: "Top up MTN, Glo, Airtel and 9mobile numbers from your wallet." },
  { name: "Data", icon: Wifi, tone: "blue", body: "Plans for each network, with the validity period shown before you pay." },
  { name: "Electricity", icon: Zap, tone: "amber", body: "Prepaid and postpaid meter payments for distribution companies across Nigeria." },
  { name: "Cable TV", icon: Tv, tone: "violet", body: "DSTV, GOtv and Startimes subscriptions and renewals." },
  { name: "Send to many", icon: Users, tone: "rose", body: "Send airtime or data to a list of numbers in one transaction. Duplicates are removed and numbers are checked first." },
  { name: "Refer and earn", icon: Gift, tone: "mint", body: "Invite people to the app and earn SC credit for each referral." },
  { name: "Merchant accounts", icon: Store, tone: "amber", body: "Approved shops buy data at merchant prices." },
  { name: "Business accounts", icon: Briefcase, tone: "blue", body: "A separate workspace for a business's purchases and records." },
  { name: "Developer API", icon: Code, tone: "sky", body: "Resell airtime, data and bills from your own product with an API key." },
];

const STEPS = [
  { title: "Fund your wallet", body: "By card or bank transfer." },
  { title: "Choose a service", body: "Pick the network, plan, meter or subscription." },
  { title: "Get a receipt", body: "Every transaction has one." },
];

export default async function LandingPage() {
  const session = await getCurrentSession();
  if (session?.user?.id) redirect("/dashboard");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    url: env.NEXT_PUBLIC_APP_URL,
    description: "Nigerian airtime, data, electricity and cable TV payments, with bulk sending and a developer API.",
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="pt-16 pb-16">
        <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Airtime, data and bills</p>
        <h1 className="font-display mt-4 max-w-[640px] text-[40px] font-bold leading-[1.1] tracking-tight sm:text-[48px]">
          Pay for airtime, data and bills from one wallet.
        </h1>
        <p className="mt-5 max-w-[540px] text-[17px] leading-relaxed text-ink-muted">
          Top up any network, pay electricity and cable TV, or send to a whole list of numbers at once. Every
          transaction gets a receipt.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/signup" className="rounded-pill bg-accent px-6 py-3 text-[15px] font-semibold text-white">
            Create an account
          </Link>
          <Link href="#services" className="text-[15px] font-semibold text-ink-muted hover:text-ink">
            View services
          </Link>
        </div>
      </section>

      <section id="services" className="scroll-mt-24 border-t border-border pt-12">
        <h2 className="font-display text-[24px] font-semibold tracking-tight">Services</h2>
        <ul className="mt-6 divide-y divide-border border-y border-border">
          {SERVICES.map((s) => (
            <li key={s.name} className="flex flex-col gap-3 py-5 md:grid md:grid-cols-[220px_minmax(0,1fr)] md:items-center md:gap-6">
              <div className="flex items-center gap-3">
                <IconTile icon={s.icon} tone={s.tone} size="sm" />
                <h3 className="text-[15px] font-semibold text-ink">{s.name}</h3>
              </div>
              <p className="text-[15px] leading-relaxed text-ink-muted">{s.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16 border-t border-border pt-12">
        <h2 className="font-display text-[24px] font-semibold tracking-tight">How it works</h2>
        <ol className="mt-6 grid gap-8 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <p className="text-[13px] font-semibold text-ink-faint">0{i + 1}</p>
              <h3 className="mt-2 text-[16px] font-semibold text-ink">{step.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

    </>
  );
}
