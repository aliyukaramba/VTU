import { useRef } from "react";
import { Share, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import * as Sharing from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CheckCircle2, Receipt, Share2 } from "lucide-react-native";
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
            <Text style={[styles.brand, { color: colors.primary }]}>SC Data · Transaction receipt</Text>
            <View style={styles.hero}>
              <View style={[styles.badge, { backgroundColor: txn.data.status === "SUCCESS" ? colors.primary : colors.accentSoft }]}>
                {txn.data.status === "SUCCESS" ? (
                  <SuccessPop>
                    <CheckCircle2 size={40} color="#FFFFFF" />
                  </SuccessPop>
                ) : (
                  <Receipt size={36} color={colors.primary} />
                )}
              </View>
              <Text style={[styles.title, { color: colors.text }]}>
                {txn.data.status === "SUCCESS" ? `${txn.data.serviceName} successful` : txn.data.serviceName}
              </Text>
              <Text style={[styles.amount, { color: colors.text }]}>{formatKobo(txn.data.amountKobo)}</Text>
              <StatusBadge status={txn.data.status} />
              <Text style={[styles.statusNote, { color: colors.textMuted }]}>{statusNote(txn.data)}</Text>
            </View>

            <View style={[styles.details, { backgroundColor: colors.surface }]}>
              <Text style={[styles.detailsTitle, { color: colors.text }]}>Transaction details</Text>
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
            <Button title="Report" variant="secondary" onPress={() => report(txn.data!)} style={{ flex: 1 }} />
            {txn.data.status === "SUCCESS" ? (
              <Button title="Share receipt" icon={Share2} onPress={() => shareReceipt(txn.data!)} style={{ flex: 1 }} />
            ) : null}
          </View>
          <Text style={[styles.help, { color: colors.textMuted }]}>
            If something doesn't look right, contact SC Data support and quote the reference above.
          </Text>
          <Button title="Back to history" variant="ghost" onPress={() => router.replace("/(tabs)/transactions")} style={{ marginTop: spacing.md }} />
        </>
      ) : null}
    </Screen>
  );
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
      <Text style={{ color: colors.textMuted, fontSize: fontSize.body }}>{label}</Text>
      <Text selectable style={{ color: colors.text, fontSize: fontSize.body, fontWeight: "600", flexShrink: 1, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", paddingVertical: spacing.xl, gap: spacing.sm },
  badge: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", marginBottom: spacing.xs },
  title: { fontSize: fontSize.title, fontWeight: "700", textAlign: "center" },
  amount: { fontSize: 30, fontWeight: "600", letterSpacing: -0.5 },
  statusNote: { fontSize: fontSize.body, textAlign: "center", lineHeight: 21, paddingHorizontal: spacing.md },
  details: { borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  detailsTitle: { fontSize: fontSize.subtitle, fontWeight: "700", marginBottom: spacing.xs },
  detailRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.sm },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  help: { fontSize: fontSize.caption, textAlign: "center", marginTop: spacing.md, lineHeight: 18 },
  capture: { padding: spacing.md, gap: spacing.sm },
  brand: { fontSize: fontSize.caption, fontWeight: "800", textAlign: "center", letterSpacing: 0.5 },
});
