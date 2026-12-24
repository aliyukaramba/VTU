import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { PromotionsManager } from "@/components/admin/PromotionsManager";

export default function AdminPromotionsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Promotions" backHref="/admin" />
      <GlassCard>
        <PromotionsManager />
      </GlassCard>
    </div>
  );
}
