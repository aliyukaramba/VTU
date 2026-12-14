import { notFound } from "next/navigation";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";

/**
 * Admin pages read data directly, so they need the same permission check as the API that
 * backs them. Missing permission returns 404, matching the admin layout, so the page's
 * existence isn't confirmed to someone without access.
 */
export async function requirePagePermission(permissionKey: string): Promise<void> {
  const session = await requirePageSession("/admin-login");
  if (!(await userHasPlatformPermission(session.user.id, permissionKey))) notFound();
}
