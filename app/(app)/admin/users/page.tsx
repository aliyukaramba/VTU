import { PageHeader } from "@/components/ui/PageHeader";
import { UserSearch } from "@/components/admin/UserSearch";

export default function AdminUsersPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Users" backHref="/admin" />
      <UserSearch />
    </div>
  );
}
