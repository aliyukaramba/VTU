import Link from "next/link";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-screen max-w-[960px] px-6">
      <header className="flex items-center justify-between py-6">
        <Link href="/" className="font-display text-[18px] font-semibold text-accent">
          SC Flow
        </Link>
        <nav className="flex items-center gap-5 text-[14px] text-ink-muted">
          <Link href="/services">Services</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/about">About</Link>
          <Link href="/login" className="rounded-pill bg-accent px-4 py-2 font-semibold text-white">
            Sign in
          </Link>
        </nav>
      </header>

      <main>{children}</main>

      <footer className="mt-24 flex flex-wrap justify-between gap-4 border-t border-border py-8 text-[13px] text-ink-faint">
        <span>© {new Date().getFullYear()}</span>
        <div className="flex gap-5">
          <Link href="/about">About</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/login">Sign in</Link>
        </div>
      </footer>
    </div>
  );
}
