import { BadgeCheck } from "lucide-react";

/** Shown next to an approved merchant's name. */
export function MerchantBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-pill bg-emerald-soft px-2.5 py-1 text-[12px] font-semibold text-emerald">
      <BadgeCheck size={14} aria-hidden="true" />
      Approved merchant
    </span>
  );
}
