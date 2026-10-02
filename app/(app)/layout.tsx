import Link from "next/link";
import Image from "next/image";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { getPlatformPermissionKeys } from "@/lib/auth/rbac";
import { BottomNav } from "@/components/ui/BottomNav";
import { Sidebar } from "@/components/ui/Sidebar";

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

  return (
    <div className="min-h-screen lg:pl-64">
      <Sidebar isAdmin={isAdmin} />
      <div className="mx-auto min-h-screen w-full max-w-[480px] md:max-w-[680px] lg:max-w-[960px]">
        <header className="flex items-center px-5 pt-[calc(env(safe-area-inset-top,0px)+16px)] md:px-8 lg:hidden">
          <Link href="/dashboard" aria-label="Home" className="flex shrink-0 items-center">
            <Image src="/brand/logo.svg" alt="Logo" width={140} height={39} priority className="h-auto w-[140px]" />
          </Link>
        </header>
        <main className="px-5 pb-32 pt-6 md:px-8 lg:px-10 lg:pb-16 lg:pt-10">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
