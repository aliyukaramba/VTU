import Link from "next/link";
import { eq } from "drizzle-orm";
import { ChevronRight, KeyRound, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { profiles, users } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { IconTile } from "@/components/ui/IconTile";
import { Avatar } from "@/components/ui/Avatar";
import { VerificationCard } from "@/components/profile/VerificationCard";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { PasswordForm } from "@/components/profile/PasswordForm";
import { TwoFactorCard } from "@/components/profile/TwoFactorCard";
import { getPlatformPermissionKeys } from "@/lib/auth/rbac";
import { getTwoFactorStatus } from "@/lib/security/two-factor";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

function Section({ id, title, hint, children }: { id?: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6">
      <h2 className="font-display text-[17px] font-bold tracking-tight">{title}</h2>
      {hint && <p className="mb-3 mt-0.5 text-[13px] text-ink-muted">{hint}</p>}
      <div className={hint ? "" : "mt-3"}>{children}</div>
    </section>
  );
}

export default async function ProfilePage(props: { searchParams: Promise<{ verify?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await requirePageSession();

  const [user, profile, twoFactor, platformPermissions] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, session.user.id) }),
    db.query.profiles.findFirst({ where: eq(profiles.userId, session.user.id) }),
    getTwoFactorStatus(session.user.id),
    getPlatformPermissionKeys(session.user.id),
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
  const memberSince = new Date(user.createdAt).toLocaleDateString("en-NG", { month: "long", year: "numeric", timeZone: "Africa/Lagos" });

  return (
    <div className="flex flex-col gap-7">
      <PageHeader title="Profile" backHref="/more" />

      <GlassCard className="flex items-center gap-4">
        <Avatar name={fullName || user.email} className="!h-16 !w-16 !text-[20px]" />
        <div className="min-w-0 flex-1">
          <p className="font-display truncate text-[20px] font-bold tracking-tight">{fullName || "Your account"}</p>
          <p className="truncate text-[13px] text-ink-muted">{user.email}</p>
          <p className="mt-1 text-[12px] text-ink-faint">Member since {memberSince}</p>
        </div>
      </GlassCard>

      <Section
        id="verify"
        title="Verification"
        hint={
          allVerified
            ? "Your email and phone number are both verified."
            : "Verify your email and phone number to keep your account secure and make sure you can always get back in."
        }
      >
        <VerificationCard
          email={user.email}
          emailVerified={emailVerified}
          phone={user.phoneNumber ?? ""}
          phoneVerified={phoneVerified}
          autoOpenEmail={searchParams.verify === "1"}
        />
      </Section>

      <Section title="Personal details">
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
      </Section>

      <Section title="Security">
        <div className="flex flex-col gap-3">
          <TwoFactorCard
            enabled={twoFactor.enabled}
            recoveryCodesLeft={twoFactor.recoveryCodesLeft}
            isStaff={platformPermissions.length > 0}
            requiredForStaff={env.REQUIRE_ADMIN_2FA}
          />
          <PasswordForm />
          <Link href="/settings" className="tap-scale glass-card flex items-center gap-3 px-4 py-3.5">
            <IconTile icon={KeyRound} tone="violet" size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold">Transaction PIN</p>
              <p className="text-[12px] text-ink-faint">{user.transactionPinHash ? "Set. Tap to change it." : "Not set yet. Add one to protect big Giveaways."}</p>
            </div>
            <ChevronRight size={16} className="text-ink-faint" />
          </Link>
          <p className="inline-flex items-center gap-2 px-1 text-[12px] text-ink-faint">
            <ShieldCheck size={14} /> We never show or email your password or PIN.
          </p>
        </div>
      </Section>
    </div>
  );
}
