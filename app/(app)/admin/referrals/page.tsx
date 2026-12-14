import { PageHeader } from "@/components/ui/PageHeader";
import { getSettings } from "@/lib/settings/service";
import { adminListReferrals } from "@/lib/referrals/service";
import { requirePagePermission } from "@/lib/auth/page-permission";
import { ReferralAdmin } from "@/components/admin/ReferralAdmin";

export const dynamic = "force-dynamic";

export default async function AdminReferralsPage() {
  await requirePagePermission("MANAGE_USERS");
  const [settings, referrals] = await Promise.all([getSettings(), adminListReferrals(100)]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Referrals & SC" backHref="/admin" />
      <ReferralAdmin
        initialProgram={settings.referrals}
        initialReferrals={referrals.map((r) => ({ ...r, rewardedAt: r.rewardedAt ? r.rewardedAt.toISOString() : null, createdAt: r.createdAt.toISOString() }))}
      />
    </div>
  );
}
