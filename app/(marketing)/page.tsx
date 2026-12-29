import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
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

const SERVICES = [
  { name: "Airtime", body: "Top up MTN, Glo, Airtel and 9mobile numbers from your wallet." },
  { name: "Data", body: "Plans for each network, with the validity period shown before you pay." },
  { name: "Electricity", body: "Prepaid and postpaid meter payments for distribution companies across Nigeria." },
  { name: "Cable TV", body: "DSTV, GOtv and Startimes subscriptions and renewals." },
  { name: "Send to many", body: "Send airtime or data to a list of numbers in one transaction. Duplicates are removed and numbers are checked first." },
  { name: "Refer and earn", body: "Invite people to the app and earn SC credit for each referral." },
  { name: "Merchant accounts", body: "Approved shops buy data at merchant prices." },
  { name: "Business accounts", body: "A separate workspace for a business's purchases and records." },
  { name: "Developer API", body: "Resell airtime, data and bills from your own product with an API key." },
];

const STEPS = [
  { title: "Fund your wallet", body: "Add money by card or bank transfer. Your balance is kept in naira." },
  { title: "Choose a service", body: "Pick the network, plan, meter or subscription, and enter the number." },
  { title: "Keep the receipt", body: "Every transaction gets a receipt. A failed delivery is refunded to your wallet." },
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
            <li key={s.name} className="grid gap-1 py-4 md:grid-cols-[200px_minmax(0,1fr)] md:gap-6">
              <h3 className="text-[15px] font-semibold text-ink">{s.name}</h3>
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

      <section className="mt-16 border-t border-border pt-12">
        <h2 className="font-display text-[24px] font-semibold tracking-tight">Built to be checked</h2>
        <dl className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <dt className="text-[15px] font-semibold text-ink">Refunds on failed deliveries</dt>
            <dd className="mt-1 text-[15px] leading-relaxed text-ink-muted">
              If a purchase cannot be delivered, the amount goes back to your wallet.
            </dd>
          </div>
          <div>
            <dt className="text-[15px] font-semibold text-ink">A receipt for each recipient</dt>
            <dd className="mt-1 text-[15px] leading-relaxed text-ink-muted">
              A bulk send gives every number its own record, so you can see what was delivered.
            </dd>
          </div>
          <div>
            <dt className="text-[15px] font-semibold text-ink">Two-factor sign-in</dt>
            <dd className="mt-1 text-[15px] leading-relaxed text-ink-muted">
              Turn on a code from your phone to protect your account and wallet.
            </dd>
          </div>
          <div>
            <dt className="text-[15px] font-semibold text-ink">Support you can reach</dt>
            <dd className="mt-1 text-[15px] leading-relaxed text-ink-muted">
              Raise a ticket from inside the app, or contact us directly.
            </dd>
          </div>
        </dl>
      </section>

      <section className="mt-16 flex flex-col items-start gap-4 border-t border-border py-12">
        <h2 className="font-display text-[24px] font-semibold tracking-tight">Open an account in a minute</h2>
        <p className="max-w-[520px] text-[15px] text-ink-muted">
          Use the same details you use on the app. You can fund your wallet as soon as you sign in.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/signup" className="rounded-pill bg-accent px-6 py-3 text-[15px] font-semibold text-white">
            Create an account
          </Link>
          <Link href="/login" className="text-[15px] font-semibold text-ink-muted hover:text-ink">
            Sign in
          </Link>
        </div>
      </section>
    </>
  );
}
