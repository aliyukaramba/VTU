import Link from "next/link";
import Image from "next/image";
import { and, count, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { getPlatformPermissionKeys } from "@/lib/auth/rbac";
import { BottomNav } from "@/components/ui/BottomNav";
import { Sidebar } from "@/components/ui/Sidebar";
import { NotificationBell } from "@/components/notifications/NotificationBell";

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

  // Unread count for the bell dot in the top bar; a failure here must never break the page.
  let unread = 0;
  try {
    const [row] = await db
      .select({ n: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, session.user.id), isNull(notifications.readAt)));
    unread = Number(row?.n ?? 0);
  } catch {
    unread = 0;
  }

  return (
    <div className="min-h-screen lg:pl-64">
      <Sidebar isAdmin={isAdmin} />
      <div className="mx-auto min-h-screen w-full max-w-[480px] md:max-w-[680px] lg:max-w-[960px]">
        <header className="sticky top-0 z-30 flex items-center justify-between bg-bg/90 px-5 pb-2 pt-[calc(env(safe-area-inset-top,0px)+10px)] backdrop-blur md:px-8 lg:hidden">
          <Link href="/dashboard" aria-label="Home" className="flex shrink-0 items-center">
            <Image src="/brand/logo.svg" alt="Logo" width={88} height={25} priority className="h-auto w-[88px]" />
          </Link>
          <NotificationBell initial={unread} />
        </header>
        <main className="px-5 pb-32 pt-4 md:px-8 lg:px-10 lg:pb-16 lg:pt-10">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
