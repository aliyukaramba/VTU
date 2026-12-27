import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { MerchantApply } from "@/components/merchant/MerchantApply";
import { requirePageSession } from "@/lib/auth/require-page-session";

export default async function MerchantPage() {
  await requirePageSession();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Merchant account" backHref="/dashboard" />
      <GlassCard>
        <MerchantApply />
      </GlassCard>
    </div>
  );
}
