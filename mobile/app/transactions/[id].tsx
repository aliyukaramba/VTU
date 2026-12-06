import { Share, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Share2, Receipt } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { StatusBadge } from "@/components/StatusBadge";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { useTransaction } from "@/query/hooks";
import { formatKobo } from "@/utils/money";
import { formatDateTime, serviceLabel } from "@/utils/format";
import { useTheme, spacing, fontSize } from "@/theme";
import type { TransactionDetail } from "@/types/api";

export default function ReceiptScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const txn = useTransaction(String(id));

  const shareReceipt = (t: TransactionDetail) =>
    Share.share({
      message: [
        "VTU receipt",
        `Service: ${serviceLabel(t.type, t.service)}`,
        `Amount: ${formatKobo(t.amountKobo)}`,
        `Status: ${t.status}`,
        `Date: ${formatDateTime(t.createdAt)}`,
        `Reference: ${t.clientReference}`,
      ].join("\n"),
    }).catch(() => {});

  return (
    <Screen refreshing={txn.isRefetching} onRefresh={() => txn.refetch()}>
      {txn.isLoading ? (
        <SkeletonCard lines={6} />
      ) : txn.isError ? (
        <ErrorState error={txn.error} onRetry={() => txn.refetch()} title="Couldn't load this receipt" />
      ) : txn.data ? (
        <>
          <Card style={{ alignItems: "center", paddingVertical: spacing.xl, gap: spacing.sm }}>
            <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
              <Receipt size={26} color={colors.primary} />
            </View>
            <Text style={[styles.service, { color: colors.text }]}>{serviceLabel(txn.data.type, txn.data.service)}</Text>
            <Text style={[styles.amount, { color: colors.text }]}>{formatKobo(txn.data.amountKobo)}</Text>
            <StatusBadge status={txn.data.status} />
            <Text style={[styles.statusNote, { color: colors.textMuted }]}>{statusNote(txn.data)}</Text>
          </Card>

          <Card style={{ marginTop: spacing.md, gap: spacing.sm }}>
            <Detail label="Reference" value={txn.data.clientReference} colors={colors} />
            {txn.data.providerReference ? <Detail label="Provider reference" value={txn.data.providerReference} colors={colors} /> : null}
            <Detail label="Date" value={formatDateTime(txn.data.createdAt)} colors={colors} />
            <Detail label="Completed" value={formatDateTime(txn.data.completedAt)} colors={colors} />
            <Detail label="Currency" value={txn.data.currency} colors={colors} />
          </Card>

          <Button title="Share receipt" icon={Share2} variant="secondary" onPress={() => shareReceipt(txn.data!)} style={{ marginTop: spacing.lg }} />
          <Text style={[styles.help, { color: colors.textMuted }]}>
            If something doesn't look right, contact VTU support and quote the reference above.
          </Text>
          <Button title="Back to history" variant="ghost" onPress={() => router.replace("/(tabs)/transactions")} style={{ marginTop: spacing.sm }} />
        </>
      ) : null}
    </Screen>
  );
}

function statusNote(t: TransactionDetail): string {
  switch (t.status) {
    case "SUCCESS":
      return "Completed successfully.";
    case "FAILED":
      return "This didn't go through. Any money taken has been returned to your wallet.";
    case "REFUNDED":
      return "This was refunded to your wallet.";
    case "CANCELLED":
      return "This was cancelled.";
    case "PENDING_RECONCILIATION":
      return "We're confirming this with the provider. Your wallet is only charged once the outcome is known.";
    default:
      return "This is still in progress. Pull down to refresh.";
  }
}

function Detail({ label, value, colors }: { label: string; value: string; colors: { text: string; textMuted: string } }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.md }}>
      <Text style={{ color: colors.textMuted, fontSize: fontSize.body }}>{label}</Text>
      <Text selectable style={{ color: colors.text, fontSize: fontSize.body, fontWeight: "600", flexShrink: 1, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  iconWrap: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  service: { fontSize: fontSize.subtitle, fontWeight: "700" },
  amount: { fontSize: fontSize.display, fontWeight: "800" },
  statusNote: { fontSize: fontSize.body, textAlign: "center", lineHeight: 21, paddingHorizontal: spacing.md },
  help: { fontSize: fontSize.caption, textAlign: "center", marginTop: spacing.md, lineHeight: 18 },
});
