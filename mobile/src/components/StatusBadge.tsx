import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useTheme, radius, fontSize } from "@/theme";
import type { TransactionStatus } from "@/types/api";

const LABELS: Record<TransactionStatus, string> = {
  SUCCESS: "Successful",
  FAILED: "Failed",
  PENDING: "Pending",
  PROCESSING: "Processing",
  PENDING_RECONCILIATION: "Confirming",
  REFUNDED: "Refunded",
  CANCELLED: "Cancelled",
};

export function StatusBadge({ status }: { status: TransactionStatus }) {
  const { colors } = useTheme();
  const tone =
    status === "SUCCESS"
      ? { bg: colors.successSoft, fg: colors.success }
      : status === "FAILED" || status === "CANCELLED"
        ? { bg: colors.dangerSoft, fg: colors.danger }
        : status === "REFUNDED"
          ? { bg: colors.accentSoft, fg: colors.primary }
          : { bg: colors.warningSoft, fg: colors.warning };
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]} accessibilityLabel={`Status: ${LABELS[status]}`}>
      <Text style={[styles.text, { color: tone.fg }]}>{LABELS[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  text: { fontSize: fontSize.caption, fontWeight: "700" },
});
