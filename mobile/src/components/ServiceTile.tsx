import { Pressable, StyleSheet, Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { useTheme, radius, fontSize, spacing } from "@/theme";

type Props = { label: string; icon: LucideIcon; onPress: () => void; description?: string; tone?: "accent" | "success" | "warning" };

export function ServiceTile({ label, icon: Icon, onPress, description, tone = "accent" }: Props) {
  const { colors } = useTheme();
  const iconBg = tone === "success" ? colors.successSoft : tone === "warning" ? colors.warningSoft : colors.accentSoft;
  const iconFg = tone === "success" ? colors.success : tone === "warning" ? colors.warning : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={description ? `${label}. ${description}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.9 : 1 }]}
    >
      <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
        <Icon size={22} color={iconFg} />
      </View>
      <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>{label}</Text>
      {description ? <Text style={[styles.desc, { color: colors.textMuted }]} numberOfLines={2}>{description}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: "45%", padding: spacing.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, gap: spacing.xs, minHeight: 92 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  label: { fontSize: fontSize.body, fontWeight: "700", marginTop: spacing.xxs },
  desc: { fontSize: fontSize.caption, lineHeight: 16 },
});
