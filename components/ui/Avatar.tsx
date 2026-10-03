import { clsx } from "clsx";

/** Round initials badge in the brand gradient, used wherever we show a person or business. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials =
    name
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?";
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#123f78] to-[#16bac6] text-[15px] font-bold text-white",
        className
      )}
    >
      {initials}
    </span>
  );
}
