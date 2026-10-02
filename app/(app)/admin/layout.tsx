import { notFound } from "next/navigation";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { getPlatformPermissionKeys } from "@/lib/auth/rbac";
import { AdminTabs } from "@/components/admin/AdminTabs";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePageSession("/admin-login");
  const permissions = await getPlatformPermissionKeys(session.user.id);

  // 404 rather than 403 — don't confirm to a non-admin that an admin
  // section exists at this path.
  if (permissions.length === 0) notFound();

  return (
    <>
      <AdminTabs permissions={permissions} />
      {children}
    </>
  );
}
