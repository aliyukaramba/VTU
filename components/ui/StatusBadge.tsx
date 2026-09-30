import { clsx } from "clsx";

const STYLES: Record<string, string> = {
  SUCCESS: "bg-emerald-soft text-emerald",
  COMPLETED: "bg-emerald-soft text-emerald",
  PENDING: "bg-warn-soft text-warn",
  PROCESSING: "bg-warn-soft text-warn",
  PENDING_RECONCILIATION: "bg-warn-soft text-warn",
  PARTIALLY_COMPLETED: "bg-warn-soft text-warn",
  FAILED: "bg-danger-soft text-danger",
  CANCELLED: "bg-danger-soft text-danger",
  REFUNDED: "bg-surface-strong text-ink-muted",
  OPEN: "bg-warn-soft text-warn",
  IN_PROGRESS: "bg-warn-soft text-warn",
  AWAITING_CUSTOMER: "bg-warn-soft text-warn",
  RESOLVED: "bg-emerald-soft text-emerald",
  CLOSED: "bg-surface-strong text-ink-muted",
  LOW: "bg-surface-strong text-ink-muted",
  MEDIUM: "bg-warn-soft text-warn",
  HIGH: "bg-danger-soft text-danger",
  CRITICAL: "bg-danger-soft text-danger",
  ACTIVE: "bg-emerald-soft text-emerald",
  SUSPENDED: "bg-danger-soft text-danger",
  PENDING_VERIFICATION: "bg-warn-soft text-warn",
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
