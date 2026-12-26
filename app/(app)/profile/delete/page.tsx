import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { wallets } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { DeleteAccountForm } from "@/components/profile/DeleteAccountForm";

export const dynamic = "force-dynamic";

export default async function DeleteAccountPage() {
  const session = await requirePageSession();
  const wallet = await db.query.wallets.findFirst({
    where: and(eq(wallets.ownerType, "USER"), eq(wallets.ownerId, session.user.id)),
  });

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <PageHeader title="Delete account" backHref="/profile" />
      <DeleteAccountForm balanceKobo={wallet?.balanceKobo ?? 0} />
    </div>
  );
}
