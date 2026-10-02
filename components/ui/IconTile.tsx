import { clsx } from "clsx";
import { Code2, Users, Wifi, ArrowUpRight, ArrowDownLeft, type LucideIcon } from "lucide-react";

export type TileTone = "blue" | "violet" | "mint" | "amber" | "rose" | "sky";

// Tint behind the glyph + a deeper glyph colour from the same hue family.
const TONES: Record<TileTone, { bg: string; fg: string }> = {
  blue: { bg: "var(--tint-blue)", fg: "#123f78" },
  violet: { bg: "var(--tint-violet)", fg: "#6d44f0" },
  mint: { bg: "var(--tint-mint)", fg: "#0c8f61" },
  amber: { bg: "var(--tint-amber)", fg: "#c97800" },
  rose: { bg: "var(--tint-rose)", fg: "#d93a46" },
  sky: { bg: "var(--tint-sky)", fg: "#0d8f9a" },
};

const SIZES = {
  sm: { box: "h-9 w-9", icon: 18 },
  md: { box: "h-12 w-12", icon: 22 },
  lg: { box: "h-14 w-14", icon: 26 },
} as const;

// Icons made of open strokes: filling them would tint odd slivers, so they stay line-only.
const LINE_ONLY: ReadonlySet<LucideIcon> = new Set([Wifi, Code2, Users, ArrowUpRight, ArrowDownLeft]);

/**
 * Soft squircle icon tile. Closed-shape icons get a duotone look (translucent
 * fill under the stroke); the tile itself has a light gradient, hairline ring
 * and a faint tone-coloured shadow.
 */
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
  const t = TONES[tone];
  const duotone = !LINE_ONLY.has(Icon);
  return (
    <span
      aria-hidden="true"
      className={clsx("icon-tile inline-flex shrink-0 items-center justify-center rounded-tile", s.box, className)}
      style={{ "--tile-bg": t.bg, "--tile-fg": t.fg, color: t.fg } as React.CSSProperties}
    >
      <Icon size={s.icon} strokeWidth={1.8} fill={duotone ? "currentColor" : "none"} fillOpacity={duotone ? 0.16 : 0} />
    </span>
  );
}
