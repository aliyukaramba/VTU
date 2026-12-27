import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { MerchantsManager } from "@/components/admin/MerchantsManager";

export default function AdminMerchantsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Merchants" backHref="/admin" />
      <GlassCard>
        <MerchantsManager />
      </GlassCard>
    </div>
  );
}
