import { requirePageSession } from "@/lib/auth/require-page-session";
import { BottomNav } from "@/components/ui/BottomNav";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requirePageSession();

  return (
    <div className="mx-auto min-h-screen max-w-[480px]">
      <main className="px-5 pb-32" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 24px)" }}>
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
