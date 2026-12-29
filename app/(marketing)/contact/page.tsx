import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Mail, MessageCircle } from "lucide-react";
import { getSettings } from "@/lib/settings/service";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get help with a purchase or your account.",
};

export const dynamic = "force-dynamic";

const SUPPORT_EMAIL = "support@sentinelcore.com";

/* Brand marks are drawn inline, so they don't depend on the icon library shipping them. */
const brandIcons: Record<string, ReactNode> = {
  Instagram: (
    <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  ),
  Facebook: (
    <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <path d="M13.2 20v-6.4h2.1l.4-2.5h-2.5V9.6c0-.7.3-1.3 1.3-1.3h1.3V6.1c-.3 0-1.1-.1-2-.1-2 0-3.4 1.2-3.4 3.5v2.1H8.2v2.5h2.2V20" />
    </svg>
  ),
  X: (
    <svg viewBox="0 0 24 24" width={18} height={18} fill="currentColor" aria-hidden>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  ),
};

function ContactRow({ icon, label, href, external }: { icon: ReactNode; label: string; href: string; external?: boolean }) {
  return (
    <li>
      <a
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="flex items-center gap-3 py-3 text-[15px] font-semibold text-ink hover:text-accent"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-strong text-ink-muted">{icon}</span>
        {label}
      </a>
    </li>
  );
}

export default async function ContactPage() {
  const { social } = await getSettings();
  const socialRows = [
    { label: "WhatsApp", href: social.whatsapp, icon: <MessageCircle size={18} strokeWidth={1.8} aria-hidden /> },
    { label: "Instagram", href: social.instagram, icon: brandIcons.Instagram },
    { label: "Facebook", href: social.facebook, icon: brandIcons.Facebook },
    { label: "X", href: social.x, icon: brandIcons.X },
  ].filter((r) => r.href);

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
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Contact us</h2>
        <ul className="mt-3 divide-y divide-border">
          <ContactRow icon={<Mail size={18} strokeWidth={1.8} aria-hidden />} label={SUPPORT_EMAIL} href={`mailto:${SUPPORT_EMAIL}`} />
          {socialRows.map((r) => (
            <ContactRow key={r.label} icon={r.icon} label={r.label} href={r.href} external />
          ))}
        </ul>
      </section>
    </div>
  );
}
