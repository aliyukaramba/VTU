import { StyleSheet, View } from "react-native";
import { ScalePressable } from "@/components/motion";
import { Text } from "@/components/Text";
import type { LucideIcon } from "lucide-react-native";
import { useTheme, radius, fontSize, spacing } from "@/theme";

/** Each service keeps its own hue, as on the web dashboard. */
export type Tint = "blue" | "sky" | "amber" | "violet" | "rose" | "mint";

export const TINT_COLORS: Record<Tint, string> = {
  blue: "#123F78",
  sky: "#0D8F9A",
  amber: "#C97800",
  violet: "#6D44F0",
  rose: "#D93A46",
  mint: "#0C8F61",
};

/** The icon sits on a light tint of its own colour (about 14% opacity), which works in light and dark mode. */
export function tintBackground(tint: Tint): string {
  return `${TINT_COLORS[tint]}24`;
}

type Props = { label: string; icon: LucideIcon; onPress: () => void; description?: string; tint?: Tint };

export function ServiceTile({ label, icon: Icon, onPress, description, tint = "blue" }: Props) {
  const { colors } = useTheme();
  const fg = TINT_COLORS[tint];
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={description ? `${label}. ${description}` : label}
      onPress={onPress}
      style={[styles.tile, { backgroundColor: colors.surface }]}
    >
      <View style={[styles.iconWrap, { backgroundColor: tintBackground(tint) }]}>
        <Icon size={22} color={fg} />
      </View>
      <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>{label}</Text>
      {description ? <Text style={[styles.desc, { color: colors.textMuted }]} numberOfLines={2}>{description}</Text> : null}
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: "45%", padding: spacing.md, borderRadius: radius.md, gap: spacing.xs, minHeight: 100 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  label: { fontSize: fontSize.body, fontWeight: "600", marginTop: spacing.xxs },
  desc: { fontSize: fontSize.caption, lineHeight: 16 },
});
