import { PageHeader } from "@/components/ui/PageHeader";
import { AuditLogViewer } from "@/components/admin/AuditLogViewer";

export default function AdminAuditLogsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Audit log" backHref="/admin" />
      <AuditLogViewer />
    </div>
  );
}
