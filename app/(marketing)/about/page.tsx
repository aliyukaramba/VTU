import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description: "How the platform works: one wallet, real receipts, and honest handling of failed purchases.",
};

export default function AboutPage() {
  return (
    <article className="max-w-[640px] pt-10">
      <h1 className="font-display text-[34px] font-semibold">About</h1>
      <p className="mt-5 text-[16px] leading-relaxed text-ink-muted">
        This is a wallet-based platform for Nigerian digital services. You fund a wallet, spend it on data,
        airtime, electricity and cable, and every movement of money is recorded in an append-only ledger.
      </p>
      <h2 className="font-display mt-8 text-[20px] font-semibold">When something goes wrong</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        If a network provider is slow to respond, we don&apos;t guess. The purchase is held as &ldquo;confirming&rdquo;
        while we ask the provider what actually happened, and you&apos;re refunded only when it&apos;s confirmed the
        purchase didn&apos;t go through.
      </p>
    </article>
  );
}
