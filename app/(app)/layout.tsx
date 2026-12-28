import { requirePageSession } from "@/lib/auth/require-page-session";
import { getPlatformPermissionKeys } from "@/lib/auth/rbac";
import { AppShell } from "@/components/ui/AppShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePageSession();

  // Only used to decide whether to show the Admin link in the desktop sidebar;
  // the admin pages enforce access themselves.
  let isAdmin = false;
  try {
    isAdmin = (await getPlatformPermissionKeys(session.user.id)).length > 0;
  } catch {
    isAdmin = false;
  }

  return <AppShell isAdmin={isAdmin}>{children}</AppShell>;
}
