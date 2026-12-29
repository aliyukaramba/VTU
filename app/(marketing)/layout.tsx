import Link from "next/link";
import Image from "next/image";
import { Menu } from "lucide-react";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-[960px] items-center justify-between px-6 py-3">
          <Link href="/" aria-label="Home" className="flex shrink-0 items-center">
            <Image src="/brand/logo.svg" alt="Logo" width={120} height={34} priority className="logo-day h-auto w-[88px] sm:w-[110px]" />
            <Image src="/brand/logo-dark.svg" alt="" aria-hidden width={120} height={34} priority className="logo-night h-auto w-[88px] sm:w-[110px]" />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-3 text-[14px] text-ink-muted sm:gap-5">
            <Link href="/services" className="hidden hover:text-ink sm:inline">Services</Link>
            <Link href="/pricing" className="hidden hover:text-ink sm:inline">Pricing</Link>
            <Link href="/about" className="hidden hover:text-ink sm:inline">About</Link>
            <Link href="/login" className="rounded-pill bg-accent px-4 py-2 font-semibold text-white">
              Sign in
            </Link>
            <details className="relative sm:hidden [&_summary::-webkit-details-marker]:hidden">
              <summary aria-label="Open menu" className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-pill border border-border-strong text-ink">
                <Menu size={18} strokeWidth={1.9} aria-hidden />
              </summary>
              <div className="absolute right-0 top-full z-50 mt-2 w-44 rounded-card border border-border bg-surface p-2 shadow-card">
                <Link href="/services" className="block rounded-tile px-3 py-2.5 text-ink hover:bg-surface-strong">Services</Link>
                <Link href="/pricing" className="block rounded-tile px-3 py-2.5 text-ink hover:bg-surface-strong">Pricing</Link>
                <Link href="/about" className="block rounded-tile px-3 py-2.5 text-ink hover:bg-surface-strong">About</Link>
                <Link href="/contact" className="block rounded-tile px-3 py-2.5 text-ink hover:bg-surface-strong">Contact</Link>
              </div>
            </details>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-[960px] px-6">
      <main>{children}</main>

      <footer className="mt-24 border-t border-border py-8 text-[13px] text-ink-faint">
        <div className="flex flex-wrap justify-between gap-4">
          <span>© {new Date().getFullYear()} SC Data. All rights reserved.</span>
          <div className="flex gap-5">
            <Link href="/about">About</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/login">Sign in</Link>
          </div>
        </div>
        <p className="mt-6 text-center">Powered by SentinelCore Technologies</p>
      </footer>
      </div>
    </div>
  );
}
