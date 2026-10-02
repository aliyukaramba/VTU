import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Minus, Plus, Scale } from "lucide-react";
import { requirePageSession } from "@/lib/auth/require-page-session";
import { userHasPlatformPermission } from "@/lib/auth/rbac";
import { listWalletAdjustments } from "@/lib/admin/wallet-adjustments";
import { PageHeader } from "@/components/ui/PageHeader";
import { IconTile } from "@/components/ui/IconTile";
import { formatNaira } from "@/lib/wallet/money";
import { EmptyState, RowGroup, formatDateTime } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminAdjustmentsPage() {
  const session = await requirePageSession("/admin-login");
  if (!(await userHasPlatformPermission(session.user.id, "ADJUST_WALLETS"))) notFound();

  const rows = await listWalletAdjustments();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Wallet adjustments" backHref="/admin" />
      <p className="-mt-3 text-[13px] text-ink-muted">
        Manual credits and debits. To make one, open a user or business and use “Adjust wallet”.
      </p>

      {rows.length === 0 ? (
        <EmptyState icon={Scale} title="No adjustments yet" hint="Manual wallet corrections will be listed here with who made them and why." />
      ) : (
        <RowGroup>
          {rows.map((r) => {
            const credit = r.direction === "CREDIT";
            return (
              <Link
                key={r.id}
                href={r.ownerType === "USER" ? `/admin/users/${r.ownerId}` : `/admin/businesses/${r.ownerId}`}
                className="tap-scale flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-black/[0.03]"
              >
                <IconTile icon={credit ? Plus : Minus} tone={credit ? "mint" : "rose"} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{r.ownerName}</p>
                  <p className="break-words text-[12px] text-ink-muted">{r.reason}</p>
                  <p className="mt-0.5 truncate text-[11px] text-ink-faint">
                    {r.adminEmail ?? "Unknown admin"} · {formatDateTime(r.createdAt)}
                  </p>
                </div>
                <span className={`font-display shrink-0 text-[14px] font-semibold ${credit ? "text-emerald" : "text-danger"}`}>
                  {credit ? "+" : "−"}
                  {formatNaira(r.amountKobo)}
                </span>
                <ChevronRight size={16} className="mt-1 shrink-0 text-ink-faint" />
              </Link>
            );
          })}
        </RowGroup>
      )}
    </div>
  );
}
