import Link from "next/link";
import Image from "next/image";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-screen max-w-[960px] px-6">
      <header className="flex items-center justify-between py-6">
        <Link href="/" aria-label="Home" className="flex shrink-0 items-center">
          <Image src="/brand/logo.svg" alt="Logo" width={180} height={50} priority className="h-auto w-[130px] sm:w-[180px]" />
        </Link>
        <nav className="flex items-center gap-3 text-[14px] text-ink-muted sm:gap-5">
          <Link href="/services" className="hidden sm:inline">Services</Link>
          <Link href="/pricing" className="hidden sm:inline">Pricing</Link>
          <Link href="/about" className="hidden sm:inline">About</Link>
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
