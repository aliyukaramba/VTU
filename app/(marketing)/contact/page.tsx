import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/settings/service";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get help with a purchase or your account.",
};

export const dynamic = "force-dynamic";

const SUPPORT_EMAIL = "support@sentinelcore.com";

export default async function ContactPage() {
  const { social } = await getSettings();
  const links = [
    { label: "WhatsApp", href: social.whatsapp },
    { label: "Instagram", href: social.instagram },
    { label: "Facebook", href: social.facebook },
    { label: "X", href: social.x },
  ].filter((l) => l.href);

  return (
    <div className="max-w-[640px] pt-10 pb-6">
      <h1 className="font-display text-[34px] font-semibold tracking-tight">Contact</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">
        For a purchase or your account, the fastest route is a support ticket from inside the app. You can attach the
        exact transaction, and we can see its full provider history.
      </p>
      <Link href="/support" className="mt-4 inline-block text-[14px] font-semibold text-accent">
        Open Support
      </Link>

      <section className="mt-12 border-t border-border pt-8">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Email</h2>
        <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-2 inline-block text-[17px] font-semibold text-ink hover:text-accent">
          {SUPPORT_EMAIL}
        </a>
      </section>

      {links.length > 0 && (
        <section className="mt-8 border-t border-border pt-8">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Social</h2>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
            {links.map((l) => (
              <li key={l.label}>
                <a href={l.href} target="_blank" rel="noopener noreferrer" className="text-[15px] font-semibold text-ink hover:text-accent">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
