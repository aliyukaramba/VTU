import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { favorites } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { FavoritesManager } from "@/components/favorites/FavoritesManager";

export default async function FavoritesPage() {
  const session = await requirePageSession();

  const rows = await db.select().from(favorites).where(eq(favorites.userId, session.user.id)).orderBy(desc(favorites.createdAt));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Favorites" backHref="/more" />

      {rows.length === 0 && (
        <GlassCard className="text-center text-[14px] text-ink-muted">
          Save numbers, meters and smartcards you use often.
        </GlassCard>
      )}

      <FavoritesManager initial={rows.map((r) => ({ id: r.id, kind: r.kind, label: r.label, value: r.value }))} />
    </div>
  );
}
