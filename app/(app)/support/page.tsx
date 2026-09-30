import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { supportTickets } from "@/lib/db/schema";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { NewTicketForm } from "@/components/support/NewTicketForm";

export default async function SupportPage() {
  const session = await requirePageSession();

  const tickets = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, session.user.id))
    .orderBy(desc(supportTickets.createdAt));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Support" backHref="/more" />

      <NewTicketForm />

      <section>
        <h2 className="font-display mb-3 text-[16px] font-semibold">Your tickets</h2>
        {tickets.length === 0 ? (
          <GlassCard className="text-center text-[14px] text-ink-muted">No support tickets yet.</GlassCard>
        ) : (
          <div className="flex flex-col gap-2">
            {tickets.map((t) => (
              <Link key={t.id} href={`/support/${t.id}`} className="tap-scale glass-card flex items-center justify-between py-3.5 px-4">
                <div>
                  <p className="text-[14px] font-medium">{t.subject}</p>
                  <p className="text-[12px] text-ink-faint">
                    {new Date(t.createdAt).toLocaleDateString("en-NG", { dateStyle: "medium" })}
                  </p>
                </div>
                <StatusBadge status={t.status} />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
