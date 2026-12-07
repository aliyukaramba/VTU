import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { LucideIcon } from "lucide-react-native";
import { useTheme, radius, fontSize, spacing } from "@/theme";

type Props = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  description?: string;
  tone?: "accent" | "success" | "warning";
  /** "brand" draws the navy-to-cyan gradient used by the wallet and referral headers. */
  variant?: "plain" | "brand";
};

export function ServiceTile({ label, icon: Icon, onPress, description, tone = "accent", variant = "plain" }: Props) {
  const { colors } = useTheme();
  if (variant === "brand") {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={description ? `${label}. ${description}` : label}
        onPress={onPress}
        style={({ pressed }) => [styles.tile, styles.brandTile, { opacity: pressed ? 0.85 : 1 }]}
      >
        <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={styles.ring} />
        <View style={styles.brandIcon}>
          <Icon size={22} color="#FFFFFF" />
        </View>
        <Text style={styles.brandLabel} numberOfLines={1}>{label}</Text>
        {description ? <Text style={styles.brandDesc} numberOfLines={2}>{description}</Text> : null}
      </Pressable>
    );
  }
  const iconBg = tone === "success" ? colors.successSoft : tone === "warning" ? colors.warningSoft : colors.accentSoft;
  const iconFg = tone === "success" ? colors.success : tone === "warning" ? colors.warning : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={description ? `${label}. ${description}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { backgroundColor: colors.surface, opacity: pressed ? 0.6 : 1 }]}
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
  tile: { flex: 1, minWidth: "45%", padding: spacing.md, borderRadius: radius.md, gap: spacing.xs, minHeight: 100 },
  iconWrap: { width: 36, height: 36, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  label: { fontSize: fontSize.body, fontWeight: "600", marginTop: spacing.xxs },
  desc: { fontSize: fontSize.caption, lineHeight: 16 },
  brandTile: { minHeight: 130, overflow: "hidden", shadowColor: "#123F78", shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  brandIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.2)" },
  brandLabel: { fontSize: fontSize.body, fontWeight: "700", color: "#FFFFFF", marginTop: spacing.xxs },
  brandDesc: { fontSize: fontSize.caption, lineHeight: 16, color: "rgba(255,255,255,0.82)" },
  ring: { position: "absolute", width: 150, height: 150, borderRadius: 75, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.12)", top: -60, right: -50 },
});
