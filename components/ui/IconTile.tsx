import { clsx } from "clsx";
import type { LucideIcon } from "lucide-react";

export type TileTone = "blue" | "violet" | "mint" | "amber" | "rose" | "sky";

// Pastel fill + a deeper glyph colour from the same hue family.
const TONES: Record<TileTone, string> = {
  blue: "bg-tint-blue text-[#2f6bff]",
  violet: "bg-tint-violet text-[#7a4dff]",
  mint: "bg-tint-mint text-[#0f9d6b]",
  amber: "bg-tint-amber text-[#d98200]",
  rose: "bg-tint-rose text-[#e5484d]",
  sky: "bg-tint-sky text-[#0b8fbf]",
};

const SIZES = {
  sm: { box: "h-9 w-9", icon: 18 },
  md: { box: "h-12 w-12", icon: 22 },
  lg: { box: "h-14 w-14", icon: 26 },
} as const;

/** Soft squircle icon tile used for service shortcuts and list rows. */
export function IconTile({
  icon: Icon,
  tone = "blue",
  size = "md",
  className,
}: {
  icon: LucideIcon;
  tone?: TileTone;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const s = SIZES[size];
  return (
    <span
      aria-hidden="true"
      className={clsx("inline-flex shrink-0 items-center justify-center rounded-tile", s.box, TONES[tone], className)}
    >
      <Icon size={s.icon} strokeWidth={1.9} />
    </span>
  );
}
