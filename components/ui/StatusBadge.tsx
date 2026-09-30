import { clsx } from "clsx";

const STYLES: Record<string, string> = {
  SUCCESS: "bg-emerald-soft text-emerald",
  COMPLETED: "bg-emerald-soft text-emerald",
  PENDING: "bg-gold-soft text-gold",
  PROCESSING: "bg-gold-soft text-gold",
  PENDING_RECONCILIATION: "bg-gold-soft text-gold",
  PARTIALLY_COMPLETED: "bg-gold-soft text-gold",
  FAILED: "bg-danger-soft text-danger",
  CANCELLED: "bg-danger-soft text-danger",
  REFUNDED: "bg-surface-strong text-ink-muted",
  OPEN: "bg-gold-soft text-gold",
  IN_PROGRESS: "bg-gold-soft text-gold",
  AWAITING_CUSTOMER: "bg-gold-soft text-gold",
  RESOLVED: "bg-emerald-soft text-emerald",
  CLOSED: "bg-surface-strong text-ink-muted",
  LOW: "bg-surface-strong text-ink-muted",
  MEDIUM: "bg-gold-soft text-gold",
  HIGH: "bg-danger-soft text-danger",
  CRITICAL: "bg-danger-soft text-danger",
  ACTIVE: "bg-emerald-soft text-emerald",
  SUSPENDED: "bg-danger-soft text-danger",
  PENDING_VERIFICATION: "bg-gold-soft text-gold",
  DEACTIVATED: "bg-surface-strong text-ink-muted",
};

const LABELS: Record<string, string> = {
  SUCCESS: "Delivered",
  COMPLETED: "Completed",
  PENDING: "Pending",
  PROCESSING: "Processing",
  PENDING_RECONCILIATION: "Confirming",
  PARTIALLY_COMPLETED: "Partially completed",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  AWAITING_CUSTOMER: "Awaiting your reply",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={clsx("rounded-pill px-2.5 py-1 text-[11px] font-semibold", STYLES[status] ?? "bg-surface-strong text-ink-muted")}>
      {LABELS[status] ?? status}
    </span>
  );
}
