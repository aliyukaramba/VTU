import { PageHeader } from "@/components/ui/PageHeader";
import { AnalyticsDashboard } from "@/components/admin/AnalyticsDashboard";

export default function AdminAnalyticsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Analytics" backHref="/admin" />
      <AnalyticsDashboard />
    </div>
  );
}
