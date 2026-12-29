import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { Building2, ChevronDown, ChevronRight, Code2, FileText, KeyRound, Settings, ShieldCheck, Check, Store, Trash2, type LucideIcon } from "lucide-react";
import { db } from "@/lib/db";
import { merchants, profiles, users } from "@/lib/db/schema";
import { MerchantBadge } from "@/components/merchant/MerchantBadge";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { GlassCard } from "@/components/ui/GlassCard";
import { IconTile, type TileTone } from "@/components/ui/IconTile";
import { Avatar } from "@/components/ui/Avatar";
import { VerificationCard } from "@/components/profile/VerificationCard";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { PasswordForm } from "@/components/profile/PasswordForm";
import { TwoFactorCard } from "@/components/profile/TwoFactorCard";
import { getPlatformPermissionKeys } from "@/lib/auth/rbac";
import { getTwoFactorStatus } from "@/lib/security/two-factor";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

/** A collapsible card. Closed by default unless `open` is set, so the page stays short. */
function Panel({ title, hint, open, children }: { title: string; hint?: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="glass-card group overflow-hidden">
      <summary className="tap-scale flex cursor-pointer list-none items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-display text-[16px] font-bold tracking-tight">{title}</span>
          {hint ? <span className="text-[12px] text-ink-faint">{hint}</span> : null}
        </span>
        <ChevronDown size={18} className="shrink-0 text-ink-faint transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-border px-5 py-5">{children}</div>
    </details>
  );
}

/** A link row for the workspace group. */
function NavRow({ href, label, hint, icon: Icon, tone, danger = false }: { href: string; label: string; hint: string; icon: LucideIcon; tone: TileTone; danger?: boolean }) {
  return (
    <Link href={href} className="tap-scale flex items-center gap-3 px-5 py-3.5">
      <IconTile icon={Icon} tone={tone} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`text-[14px] font-semibold ${danger ? "text-danger" : ""}`}>{label}</span>
        <span className="text-[12px] text-ink-faint">{hint}</span>
      </span>
      <ChevronRight size={16} className="text-ink-faint" />
    </Link>
  );
}

function Chip({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={
        ok
          ? "inline-flex items-center gap-1 rounded-pill bg-emerald-soft px-2.5 py-1 text-[12px] font-semibold text-emerald"
          : "inline-flex items-center gap-1 rounded-pill bg-warn-soft px-2.5 py-1 text-[12px] font-semibold text-warn"
      }
    >
      {ok ? <Check size={13} strokeWidth={2.4} /> : null}
      {label}
    </span>
  );
}

export default async function ProfilePage(props: { searchParams: Promise<{ verify?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await requirePageSession();

  const [user, profile, twoFactor, platformPermissions, approvedMerchant] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, session.user.id) }),
    db.query.profiles.findFirst({ where: eq(profiles.userId, session.user.id) }),
    getTwoFactorStatus(session.user.id),
    getPlatformPermissionKeys(session.user.id),
    db.query.merchants.findFirst({ where: and(eq(merchants.userId, session.user.id), eq(merchants.status, "APPROVED")) }),
  ]);
  if (!user) {
    // Session points at an account that no longer exists.
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Profile" backHref="/more" />
        <GlassCard>
          <p className="text-[14px] font-semibold">We couldn&apos;t load your profile</p>
          <p className="mt-1 text-[13px] text-ink-muted">Please sign out and sign in again. If this keeps happening, contact support.</p>
        </GlassCard>
      </div>
    );
  }

  const fullName = `${profile?.firstName ?? ""} ${profile?.lastName ?? ""}`.trim();
  const emailVerified = !!user.emailVerifiedAt;
  const phoneVerified = !!user.phoneVerifiedAt;
  const allVerified = emailVerified && phoneVerified;
  const isStaff = platformPermissions.length > 0;
  const memberSince = new Date(user.createdAt).toLocaleDateString("en-NG", { month: "long", year: "numeric", timeZone: "Africa/Lagos" });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Profile" backHref="/more" />

      <GlassCard className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={fullName || user.email} className="!h-14 !w-14 !text-[18px]" />
          <div className="min-w-0 flex-1">
            <p className="font-display truncate text-[18px] font-bold tracking-tight">{fullName || "Your account"}</p>
            {approvedMerchant ? <div className="mt-1"><MerchantBadge /></div> : null}
            <p className="truncate text-[13px] text-ink-muted">{user.email}</p>
            <p className="mt-0.5 text-[12px] text-ink-faint">Member since {memberSince}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip ok={emailVerified} label={emailVerified ? "Email verified" : "Email not verified"} />
          <Chip ok={phoneVerified} label={phoneVerified ? "Phone verified" : "Phone not verified"} />
        </div>
      </GlassCard>

      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[13px] font-semibold uppercase tracking-wide text-ink-muted">Account</h2>

        <Panel
          title="Verification"
          hint={allVerified ? "Email and phone are verified" : "Verify to keep your account secure"}
          open={!allVerified || searchParams.verify === "1"}
        >
          <div id="verify" className="scroll-mt-6">
            <VerificationCard
              email={user.email}
              emailVerified={emailVerified}
              phone={user.phoneNumber ?? ""}
              phoneVerified={phoneVerified}
              autoOpenEmail={searchParams.verify === "1"}
            />
          </div>
        </Panel>

        <Panel title="Personal details" hint="Name, date of birth and address">
          <ProfileForm
            initial={{
              firstName: profile?.firstName ?? "",
              lastName: profile?.lastName ?? "",
              dateOfBirth: profile?.dateOfBirth ?? "",
              line1: profile?.address?.line1 ?? "",
              city: profile?.address?.city ?? "",
              state: profile?.address?.state ?? "",
            }}
          />
        </Panel>

        <Panel title="Security" hint="Password, two-factor and transaction PIN">
          <div className="flex flex-col gap-3">
            <TwoFactorCard
              enabled={twoFactor.enabled}
              recoveryCodesLeft={twoFactor.recoveryCodesLeft}
              isStaff={isStaff}
              requiredForStaff={env.REQUIRE_ADMIN_2FA}
            />
            <PasswordForm />
            <Link href="/settings" className="tap-scale flex items-center gap-3 rounded-tile bg-surface-strong/60 px-4 py-3.5">
              <IconTile icon={KeyRound} tone="violet" size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold">Transaction PIN</span>
                <span className="block text-[12px] text-ink-faint">{user.transactionPinHash ? "Set. Tap to change it." : "Not set yet. Add one to protect big sends."}</span>
              </span>
              <ChevronRight size={16} className="text-ink-faint" />
            </Link>
            <p className="inline-flex items-center gap-2 px-1 text-[12px] text-ink-faint">
              <ShieldCheck size={14} /> We never show or email your password or PIN.
            </p>
          </div>
        </Panel>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[13px] font-semibold uppercase tracking-wide text-ink-muted">Workspace</h2>
        <GlassCard className="divide-y divide-border overflow-hidden p-0">
          <NavRow href="/business" label="Business mode" hint="Team access and business accounts" icon={Building2} tone="mint" />
          <NavRow href="/merchant" label="Merchant account" hint="Buy data at merchant prices" icon={Store} tone="mint" />
          <NavRow href="/developers" label="Developer API" hint="Keys and integration docs" icon={Code2} tone="sky" />
          <NavRow href="/settings" label="Settings" hint="Preferences and app settings" icon={Settings} tone="blue" />
          {isStaff ? <NavRow href="/admin" label="Admin panel" hint="Staff tools and reports" icon={ShieldCheck} tone="violet" /> : null}
        </GlassCard>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[13px] font-semibold uppercase tracking-wide text-ink-muted">Legal & account</h2>
        <GlassCard className="divide-y divide-border overflow-hidden p-0">
          <NavRow href="/privacy" label="Privacy policy" hint="How we use and protect your data" icon={ShieldCheck} tone="mint" />
          <NavRow href="/terms" label="Terms of use" hint="The rules for using SC Data" icon={FileText} tone="violet" />
          <NavRow href="/profile/delete" label="Delete account" hint="Remove your account after a 30-day grace period" icon={Trash2} tone="rose" danger />
        </GlassCard>
      </section>
      <SignOutButton />
    </div>
  );
}
