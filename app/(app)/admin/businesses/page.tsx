import { PageHeader } from "@/components/ui/PageHeader";
import { BusinessSearch } from "@/components/admin/BusinessSearch";

export default function AdminBusinessesPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Businesses" backHref="/admin" />
      <BusinessSearch />
    </div>
  );
}
