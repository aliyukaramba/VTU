import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { giveaways, giveawayRecipients } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { GiveawayProgress } from "@/components/giveaway/GiveawayProgress";
import { formatNaira } from "@/lib/wallet/money";

export default async function GiveawayDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requirePageSession();

  const giveaway = await db.query.giveaways.findFirst({ where: eq(giveaways.id, params.id) });
  if (!giveaway || giveaway.userId !== session.user.id) notFound();

  const recipients = await db
    .select()
    .from(giveawayRecipients)
    .where(eq(giveawayRecipients.giveawayId, params.id));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Giveaway" backHref="/dashboard" />

      <GiveawayProgress
        giveawayId={giveaway.id}
        initialStatus={giveaway.status}
        recipientCount={giveaway.recipientCount}
        totalAmountKobo={giveaway.totalAmountKobo}
      />

      <section>
        <h2 className="font-display mb-3 text-[16px] font-semibold">Recipients</h2>
        <div className="flex flex-col gap-2">
          {recipients.map((r) => (
            <GlassCard key={r.id} className="flex items-center justify-between py-3">
              <div>
                <p className="text-[14px] font-medium">{r.phoneNumber}</p>
                <p className="text-[12px] text-ink-faint">{formatNaira(r.amountKobo)}</p>
              </div>
              <StatusBadge status={r.status} />
            </GlassCard>
          ))}
        </div>
      </section>
    </div>
  );
}
