import { useRef } from "react";
import { Share, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import * as Sharing from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CheckCircle2, Clock, Share2, XCircle } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { Button } from "@/components/Button";
import { StatusBadge } from "@/components/StatusBadge";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { useTransaction } from "@/query/hooks";
import { formatKobo } from "@/utils/money";
import { formatDateTime } from "@/utils/format";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import { SuccessPop } from "@/components/motion";
import type { TransactionDetail } from "@/types/api";

export default function ReceiptScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const txn = useTransaction(String(id));

  const receiptRef = useRef<View>(null);

  /** Shares the receipt as a PNG image. Falls back to plain text if images cannot be shared on this device. */
  const shareReceipt = async (t: TransactionDetail) => {
    try {
      if (receiptRef.current && (await Sharing.isAvailableAsync())) {
        const uri = await captureRef(receiptRef, { format: "png", quality: 1, result: "tmpfile" });
        await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Share receipt", UTI: "public.png" });
        return;
      }
    } catch {
      // Fall through to the text version below.
    }
    await Share.share({
      message: [
        "SC Data — Transaction receipt",
        "",
        `Service: ${t.serviceName}`,
        ...(t.recipient ? [`Sent to: ${t.recipient}`] : []),
        `Amount: ${formatKobo(t.amountKobo)}`,
        `Status: ${statusWord(t.status)}`,
        `Date: ${formatDateTime(t.createdAt)}`,
        `Reference: ${t.clientReference}`,
      ].join("\n"),
    }).catch(() => {});
  };

  // Opens a support ticket with this receipt's reference filled in.
  const report = (t: TransactionDetail) => router.push({ pathname: "/support", params: { reference: t.clientReference } });

  return (
    <Screen refreshing={txn.isRefetching} onRefresh={() => txn.refetch()}>
      {txn.isLoading ? (
        <SkeletonCard lines={6} />
      ) : txn.isError ? (
        <ErrorState error={txn.error} onRetry={() => txn.refetch()} title="Couldn't load this receipt" />
      ) : txn.data ? (
        <>
          <View ref={receiptRef} collapsable={false} style={[styles.capture, { backgroundColor: colors.background }]}>
            <Text style={[styles.brand, { color: colors.textMuted }]}>SC DATA · RECEIPT</Text>

            <View style={styles.hero}>
              <View style={[styles.iconWrap, { backgroundColor: toneSoft(txn.data.status, colors) }]}>
                {txn.data.status === "SUCCESS" ? (
                  <SuccessPop>
                    <CheckCircle2 size={34} color={colors.success} />
                  </SuccessPop>
                ) : txn.data.status === "FAILED" || txn.data.status === "REFUNDED" || txn.data.status === "CANCELLED" ? (
                  <XCircle size={34} color={colors.danger} />
                ) : (
                  <Clock size={34} color={colors.warning} />
                )}
              </View>
              <Text style={[styles.title, { color: colors.text }]}>{txn.data.serviceName}</Text>
              <Text style={[styles.amount, { color: colors.text }]}>{formatKobo(txn.data.amountKobo)}</Text>
              <StatusBadge status={txn.data.status} />
              <Text style={[styles.statusNote, { color: colors.textMuted }]}>{statusNote(txn.data)}</Text>
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              {txn.data.recipient ? <Detail label="Sent to" value={txn.data.recipient} colors={colors} /> : null}
              <Detail label="Reference" value={txn.data.clientReference} colors={colors} />
              {txn.data.providerReference ? <Detail label="Provider reference" value={txn.data.providerReference} colors={colors} /> : null}
              {txn.data.status === "FAILED" && txn.data.failureReason ? <Detail label="Why it failed" value={txn.data.failureReason} colors={colors} /> : null}
              <Detail label="Date" value={formatDateTime(txn.data.createdAt)} colors={colors} />
              <Detail label="Completed" value={formatDateTime(txn.data.completedAt)} colors={colors} />
              <Detail label="Currency" value={txn.data.currency} colors={colors} last />
            </View>
          </View>

          <View style={styles.actions}>
            {txn.data.status === "SUCCESS" ? (
              <Button title="Share receipt" icon={Share2} onPress={() => shareReceipt(txn.data!)} />
            ) : null}
            <Button title="Report a problem" variant="secondary" onPress={() => report(txn.data!)} />
            <Button title="Back to history" variant="ghost" onPress={() => router.replace("/(tabs)/transactions")} />
          </View>
          <Text style={[styles.help, { color: colors.textMuted }]}>
            Something not right? Contact SC Data support and quote the reference above.
          </Text>
        </>
      ) : null}
    </Screen>
  );
}

function toneSoft(status: string, colors: { success: string; successSoft: string; danger: string; dangerSoft: string; warning: string; warningSoft: string }): string {
  if (status === "SUCCESS") return colors.successSoft;
  if (status === "FAILED" || status === "REFUNDED" || status === "CANCELLED") return colors.dangerSoft;
  return colors.warningSoft;
}

function statusWord(status: string): string {
  switch (status) {
    case "SUCCESS":
      return "Successful";
    case "FAILED":
      return "Failed";
    default:
      return "Processing";
  }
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

function Detail({ label, value, colors, last }: { label: string; value: string; colors: { text: string; textMuted: string; border: string }; last?: boolean }) {
  return (
    <View style={[styles.detailRow, !last && { borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <Text style={{ color: colors.textMuted, fontSize: fontSize.caption }}>{label}</Text>
      <Text selectable style={{ color: colors.text, fontSize: fontSize.body, fontWeight: "600", flexShrink: 1, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.xs },
  iconWrap: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", marginBottom: spacing.xs },
  title: { fontSize: fontSize.subtitle, fontWeight: "600", textAlign: "center" },
  amount: { fontSize: 36, fontWeight: "700", letterSpacing: -0.8, marginTop: -2 },
  statusNote: { fontSize: fontSize.caption, textAlign: "center", lineHeight: 19, paddingHorizontal: spacing.lg, marginTop: spacing.xs },
  card: { borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  detailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm + 2 },
  actions: { gap: spacing.sm, marginTop: spacing.lg },
  help: { fontSize: fontSize.caption, textAlign: "center", marginTop: spacing.md, lineHeight: 18 },
  capture: { padding: spacing.md, gap: spacing.sm },
  brand: { fontSize: 11, fontWeight: "700", textAlign: "center", letterSpacing: 1.2, marginTop: spacing.xs },
});
