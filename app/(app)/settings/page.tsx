import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles, users } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { PinForm } from "@/components/settings/PinForm";
import { ThemeToggle } from "@/components/settings/ThemeToggle";

export default async function SettingsPage() {
  const session = await requirePageSession();

  const [user, profile] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, session.user.id) }),
    db.query.profiles.findFirst({ where: eq(profiles.userId, session.user.id) }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" backHref="/more" />

      <GlassCard>
        <p className="text-[13px] text-ink-muted">Name</p>
        <p className="mt-1 text-[15px] font-medium">
          {profile?.firstName} {profile?.lastName}
        </p>
        <div className="mt-3 border-t border-border pt-3">
          <p className="text-[13px] text-ink-muted">Email</p>
          <p className="mt-1 text-[15px] font-medium">{user?.email}</p>
        </div>
        <div className="mt-3 border-t border-border pt-3">
          <p className="text-[13px] text-ink-muted">Phone</p>
          <p className="mt-1 text-[15px] font-medium">{user?.phoneNumber}</p>
        </div>
        <Link href="/profile" className="mt-3 flex items-center justify-between border-t border-border pt-3 text-[14px] font-medium text-accent">
          Edit details and verify your account
          <ChevronRight size={16} />
        </Link>
      </GlassCard>

      <GlassCard className="flex flex-col gap-3">
        <div>
          <p className="text-[15px] font-semibold">Appearance</p>
          <p className="mt-0.5 text-[13px] text-ink-muted">Choose light or dark, or follow your device. This applies to this browser.</p>
        </div>
        <ThemeToggle />
      </GlassCard>

      <Link href="/referrals" className="tap-scale glass-card flex items-center justify-between px-4 py-3.5 text-[14px] font-medium">
        Refer a friend and earn SC
        <ChevronRight size={16} />
      </Link>

      <div>
        <h2 className="font-display mb-3 text-[16px] font-semibold">Transaction PIN</h2>
        <PinForm hasPinSet={!!user?.transactionPinHash} />
      </div>
    </div>
  );
}
