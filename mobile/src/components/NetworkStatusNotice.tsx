import { useQuery } from "@tanstack/react-query";
import { View, StyleSheet } from "react-native";
import { AlertTriangle, CheckCircle2 } from "lucide-react-native";
import { Text } from "@/components/Text";
import { networkApi } from "@/api/network.api";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import type { Network } from "@/types/api";

const LABEL: Record<Network, string> = { MTN: "MTN", AIRTEL: "Airtel", GLO: "Glo", "9MOBILE": "9mobile" };

/**
 * A small "network working normally" line when the chosen network is healthy,
 * and a warning with the success rate when its recent purchases are failing.
 */
export function NetworkStatusNotice({ network }: { network: Network | null | undefined }) {
  const { colors } = useTheme();
  const { data } = useQuery({
    queryKey: ["network-status"],
    queryFn: () => networkApi.status(),
    staleTime: 60_000,
  });

  if (!network) return null;
  const current = data?.data.find((s) => s.network === network);
  if (!current) return null;

  if (current.status === "OK") {
    return (
      <View style={styles.ok}>
        <CheckCircle2 size={14} color={colors.success} />
        <Text style={[styles.okText, { color: colors.textMuted }]}>{LABEL[network]} network is working normally</Text>
      </View>
    );
  }

  const pct = current.successPct !== null ? ` (${current.successPct}% of recent purchases succeeded)` : "";
  return (
    <View
      accessibilityRole="alert"
      style={[styles.box, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}
    >
      <AlertTriangle size={18} color={colors.warning} />
      <View style={{ flex: 1, gap: spacing.xxs }}>
        <Text style={[styles.title, { color: colors.text }]}>
          {LABEL[network]} is slow right now{pct}
        </Text>
        <Text style={[styles.text, { color: colors.text }]}>
          Some purchases are failing. If one fails, your wallet is refunded automatically.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  title: { fontSize: fontSize.caption, fontWeight: "600" },
  text: { fontSize: fontSize.caption, lineHeight: 20 },
  ok: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginBottom: spacing.md },
  okText: { fontSize: fontSize.caption },
});
