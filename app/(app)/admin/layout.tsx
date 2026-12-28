import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { env } from "@/lib/env";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { getPlatformPermissionKeys, hasTwoFactorEnabled } from "@/lib/auth/rbac";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { AdminSideNav } from "@/components/admin/AdminSideNav";
import { GlassCard } from "@/components/ui/GlassCard";
import { IconTile } from "@/components/ui/IconTile";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePageSession("/admin-login");
  const permissions = await getPlatformPermissionKeys(session.user.id);

  // 404 rather than 403 — don't confirm to a non-admin that an admin
  // section exists at this path.
  if (permissions.length === 0) notFound();

  const hasTwoFactor = await hasTwoFactorEnabled(session.user.id);

  // The business can require staff to use two-factor (REQUIRE_ADMIN_2FA=true).
  // Until they set it up there is nothing to show but how to do that, and the
  // admin API refuses them too (see requireAdminSession).
  if (env.REQUIRE_ADMIN_2FA && !hasTwoFactor) {
    return (
      <GlassCard className="mx-auto mt-10 flex max-w-[420px] flex-col items-center gap-3 text-center">
        <IconTile icon={ShieldAlert} tone="amber" />
        <p className="text-[16px] font-semibold">Turn on two-factor sign-in</p>
        <p className="text-[13px] text-ink-muted">
          Staff accounts need a code from an authenticator app to use the admin area. It takes about two minutes to set up.
        </p>
        <Link href="/profile#two-factor" className="tap-scale mt-1 inline-flex items-center justify-center rounded-pill bg-accent px-5 py-3 text-[15px] font-semibold text-white">
          Set it up now
        </Link>
      </GlassCard>
    );
  }

  return (
    <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <aside className="hidden lg:sticky lg:top-6 lg:block lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-2 slim-scroll">
        <AdminSideNav permissions={permissions} />
      </aside>
      <div className="min-w-0">
      <div className="lg:hidden">
        <AdminTabs permissions={permissions} />
      </div>
      {!hasTwoFactor && (
        <Link href="/profile#two-factor" className="tap-scale glass-card mb-5 flex items-center gap-3 px-4 py-3">
          <IconTile icon={ShieldAlert} tone="amber" size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold">Turn on two-factor sign-in</p>
            <p className="text-[12px] text-ink-faint">Admin accounts hold the keys to everyone&apos;s wallets. A code from your phone keeps them safe.</p>
          </div>
        </Link>
      )}
      {children}
      </div>
    </div>
  );
}
