import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import type { LucideIcon } from "lucide-react-native";
import { useTheme, spacing, fontSize } from "@/theme";
import { Button } from "./Button";

type Props = { icon: LucideIcon; title: string; message: string; actionTitle?: string; onAction?: () => void };

export function EmptyState({ icon: Icon, title, message, actionTitle, onAction }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap} accessibilityRole="summary">
      <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
        <Icon size={28} color={colors.primary} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.textMuted }]}>{message}</Text>
      {actionTitle && onAction ? <Button title={actionTitle} onPress={onAction} fullWidth={false} style={{ marginTop: spacing.md }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg, gap: spacing.xs },
  iconWrap: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", marginBottom: spacing.xs },
  title: { fontSize: fontSize.subtitle, fontWeight: "700", textAlign: "center" },
  message: { fontSize: fontSize.body, textAlign: "center", lineHeight: 21 },
});
