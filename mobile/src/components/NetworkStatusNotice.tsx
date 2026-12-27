import { useQuery } from "@tanstack/react-query";
import { View, StyleSheet } from "react-native";
import { AlertTriangle } from "lucide-react-native";
import { Text } from "@/components/Text";
import { networkApi } from "@/api/network.api";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import type { Network } from "@/types/api";

export function NetworkStatusNotice({ network }: { network: Network | null | undefined }) {
  const { colors } = useTheme();
  const { data } = useQuery({
    queryKey: ["network-status"],
    queryFn: () => networkApi.status(),
    staleTime: 60_000,
  });

  if (!network) return null;
  const slow = data?.data.find((s) => s.network === network)?.status === "SLOW";
  if (!slow) return null;

  return (
    <View
      accessibilityRole="alert"
      style={[styles.box, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}
    >
      <AlertTriangle size={18} color={colors.warning} />
      <Text style={[styles.text, { color: colors.text }]}>
        {network} is slow right now. Some purchases are failing. If one fails, your wallet is refunded automatically.
      </Text>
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
  text: { flex: 1, fontSize: fontSize.caption, lineHeight: 20 },
});
