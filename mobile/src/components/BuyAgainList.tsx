import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { RotateCcw } from "lucide-react-native";
import { useRenewals } from "@/query/hooks";
import type { RenewalItem } from "@/api/renewals.api";
import { formatKobo } from "@/utils/money";
import { useTheme, spacing, fontSize, radius } from "@/theme";

/** Shows the user's recent meters or smartcards so one tap can fill in the purchase form. Hidden when there are none. */
export function BuyAgainList({ kind, onPick }: { kind: RenewalItem["kind"]; onPick: (item: RenewalItem) => void }) {
  const { colors } = useTheme();
  const q = useRenewals();
  const items = (q.data ?? []).filter((r) => r.kind === kind).slice(0, 3);
  if (items.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: colors.textMuted }]}>Buy again</Text>
      {items.map((item) => {
        const masked = item.reference.length > 4 ? `••••${item.reference.slice(-4)}` : item.reference;
        const name = kind === "ELECTRICITY" ? "Meter" : "Smartcard";
        return (
          <Pressable
            key={`${item.kind}-${item.reference}`}
            accessibilityRole="button"
            accessibilityLabel={`Buy again for ${name.toLowerCase()} ${masked}, last paid ${formatKobo(item.lastAmountKobo)}`}
            onPress={() => onPick(item)}
            style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
              <RotateCcw size={16} color={colors.primary} />
            </View>
            <View style={styles.middle}>
              <Text style={[styles.title, { color: colors.text }]}>{name} {masked}</Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>Last paid {formatKobo(item.lastAmountKobo)}</Text>
            </View>
            <Text style={[styles.action, { color: colors.primary }]}>Use</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, marginBottom: spacing.md },
  label: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.3, textTransform: "uppercase" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md },
  icon: { width: 32, height: 32, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  middle: { flex: 1 },
  title: { fontSize: fontSize.body, fontWeight: "600" },
  sub: { fontSize: fontSize.caption },
  action: { fontSize: fontSize.body, fontWeight: "700" },
});
