import { clsx } from "clsx";

export interface PlanTabOption<T extends string> {
  value: T;
  label: string;
  count: number;
}

/**
 * Tabs for choosing one group of plans at a time. "segment" is the wide two-way switch used for
 * plan type; "pill" is the scrollable row used for duration.
 */
export function PlanTabs<T extends string>({
  label,
  options,
  value,
  onChange,
  variant = "pill",
}: {
  label: string;
  options: PlanTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: "segment" | "pill";
}) {
  const segment = variant === "segment";
  return (
    <div
      role="tablist"
      aria-label={label}
      className={clsx(
        "flex gap-2",
        segment ? "rounded-pill bg-white/5 p-1" : "-mx-1 overflow-x-auto px-1 pb-1"
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={clsx(
              "tap-scale whitespace-nowrap text-[12px] font-semibold transition",
              segment ? "flex-1 rounded-pill px-3 py-2" : "shrink-0 rounded-pill px-3.5 py-1.5",
              active
                ? "bg-accent text-white"
                : segment
                  ? "text-ink-muted"
                  : "border border-accent/40 text-ink-muted"
            )}
          >
            {o.label}
            <span className={clsx("ml-1.5 font-normal", active ? "text-white/80" : "text-ink-faint")}>{o.count}</span>
          </button>
        );
      })}
    </div>
  );
}
