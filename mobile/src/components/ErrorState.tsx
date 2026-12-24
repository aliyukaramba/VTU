import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { WifiOff, AlertTriangle } from "lucide-react-native";
import { useTheme, spacing, fontSize } from "@/theme";
import { Button } from "./Button";
import type { ApiError } from "@/api/errors";

type Props = { error: unknown; onRetry?: () => void; title?: string };

export function ErrorState({ error, onRetry, title = "Something didn't load" }: Props) {
  const { colors } = useTheme();
  const isNetwork = (error as ApiError | undefined)?.isNetwork === true;
  const Icon = isNetwork ? WifiOff : AlertTriangle;
  const message = (error as { message?: string } | undefined)?.message ?? "Please try again.";
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <View style={[styles.iconWrap, { backgroundColor: colors.dangerSoft }]}>
        <Icon size={28} color={colors.danger} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.textMuted }]}>{message}</Text>
      {onRetry ? <Button title="Try again" onPress={onRetry} fullWidth={false} variant="secondary" style={{ marginTop: spacing.md }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg, gap: spacing.xs },
  iconWrap: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", marginBottom: spacing.xs },
  title: { fontSize: fontSize.subtitle, fontWeight: "700", textAlign: "center" },
  message: { fontSize: fontSize.body, textAlign: "center", lineHeight: 21 },
});
