import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Wifi, Phone, Zap, Tv, ArrowDownLeft, Undo2, Gift, type LucideIcon } from "lucide-react-native";
import { useTheme, radius, fontSize, spacing } from "@/theme";
import { formatKobo } from "@/utils/money";
import { formatDateTime, serviceLabel } from "@/utils/format";
import { StatusBadge } from "./StatusBadge";
import type { TransactionSummary, TransactionType } from "@/types/api";

const ICONS: Record<TransactionType, LucideIcon> = {
  DATA: Wifi,
  AIRTIME: Phone,
  ELECTRICITY: Zap,
  CABLE: Tv,
  GIVEAWAY: Gift,
  WALLET_FUNDING: ArrowDownLeft,
  REFUND: Undo2,
};

const CREDIT_TYPES: TransactionType[] = ["WALLET_FUNDING", "REFUND"];

export function TransactionRow({ txn, onPress }: { txn: TransactionSummary; onPress: () => void }) {
  const { colors } = useTheme();
  const Icon = ICONS[txn.type] ?? Wifi;
  const credit = CREDIT_TYPES.includes(txn.type);
  const label = serviceLabel(txn.type, txn.service);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${formatKobo(txn.amountKobo)}, ${txn.status}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={[styles.icon, { backgroundColor: credit ? colors.successSoft : colors.accentSoft }]}>
        <Icon size={18} color={credit ? colors.success : colors.primary} />
      </View>
      <View style={styles.middle}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{label}</Text>
        <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={1}>{formatDateTime(txn.createdAt)}</Text>
        <StatusBadge status={txn.status} />
      </View>
      <Text style={[styles.amount, { color: credit ? colors.success : colors.text }]}>
        {credit ? "+" : "-"}
        {formatKobo(txn.amountKobo)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, gap: spacing.sm },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  middle: { flex: 1, gap: spacing.xxs, alignItems: "flex-start" },
  title: { fontSize: fontSize.body, fontWeight: "400" },
  sub: { fontSize: fontSize.caption },
  amount: { fontSize: fontSize.body, fontWeight: "700" },
});
