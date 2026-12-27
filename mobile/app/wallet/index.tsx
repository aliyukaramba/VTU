import { useEffect, useRef, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { Alert } from "react-native";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Wallet, Info, Eye, EyeOff } from "lucide-react-native";
import { useHideBalance } from "@/storage/privacy";
import { CheckoutWebView } from "@/components/CheckoutWebView";
import { env } from "@/config/env";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { GradientHeader } from "@/components/GradientHeader";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { TransactionRow } from "@/components/TransactionRow";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { useInvalidateAfterMoney, useMe, useTransactions, useFundWallet, useVerifyFunding, useOpenFunding, useCancelFunding } from "@/query/hooks";
import { fundSchema, type FundInput } from "@/validation/schemas";
import { toApiError } from "@/api/errors";
import { useToast } from "@/components/Toast";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { formatKobo, formatNaira } from "@/utils/money";
import { useTheme, spacing, fontSize } from "@/theme";
import { Enter, FadeValue } from "@/components/motion";
import { useRouter } from "expo-router";

const POLL_INTERVAL_MS = 3_000;
const POLL_LIMIT_MS = 120_000;

/**
 * Funding flow: the server creates a payment and returns the gateway's hosted page. We open it,
 * then poll the server to learn the outcome. The app never marks money as received on its own.
 * Credit comes from the server, and webhooks also credit independently.
 */
export default function WalletScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const me = useMe();
  const [hideBalance, toggleHideBalance] = useHideBalance();
  const history = useTransactions({ type: "WALLET_FUNDING", limit: 10 });
  const fund = useFundWallet();
  const verify = useVerifyFunding();
  const openFunding = useOpenFunding();
  const cancelFunding = useCancelFunding();
  const invalidate = useInvalidateAfterMoney();
  const { submitting, run } = useSubmitGuard();
  const [pendingRef, setPendingRef] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "checking" | "success" | "failed" | "timeout">("idle");
  const startedAt = useRef(0);

  const { control, handleSubmit } = useForm<FundInput>({ resolver: zodResolver(fundSchema) as Resolver<FundInput>, defaultValues: { amountNaira: "" as unknown as number } });

  const onFund = handleSubmit((v) =>
    run(async () => {
      try {
        const res = await fund.mutateAsync(Number(v.amountNaira));
        setPendingRef(res.internalReference);
        setStatus("checking");
        startedAt.current = Date.now();
        // Payment page opens inside the app. Polling below decides the outcome, whichever way the page closes.
        setCheckoutUrl(res.authorizationUrl);
      } catch (err) {
        toast.show(toApiError(err).message, "error");
        // A 409 means there is already an unfinished top-up; show it so it can be continued or cancelled.
        openFunding.refetch();
      }
    })
  );

  /** Reopens the customer's unfinished top-up at the same payment page. */
  const continueFunding = (pending: { internalReference: string; authorizationUrl: string }) => {
    setPendingRef(pending.internalReference);
    setStatus("checking");
    startedAt.current = Date.now();
    setCheckoutUrl(pending.authorizationUrl);
  };

  const confirmCancel = (internalReference: string) => {
    Alert.alert("Cancel this top-up?", "Nothing has been charged to your wallet. You can start a new top-up after.", [
      { text: "Keep it", style: "cancel" },
      {
        text: "Cancel top-up",
        style: "destructive",
        onPress: async () => {
          try {
            await cancelFunding.mutateAsync(internalReference);
            setPendingRef(null);
            setStatus("idle");
            toast.show("Top-up cancelled.", "success");
          } catch (err) {
            toast.show(toApiError(err).message, "error");
          }
          openFunding.refetch();
        },
      },
    ]);
  };

  // After the browser closes (or while it's open), poll for the outcome until it's final or times out.
  useEffect(() => {
    if (!pendingRef || status !== "checking") return;
    let cancelled = false;
    const tick = async () => {
      if (cancelled) return;
      if (Date.now() - startedAt.current > POLL_LIMIT_MS) {
        setStatus("timeout");
        setPendingRef(null);
        return;
      }
      try {
        const res = await verify.mutateAsync(pendingRef);
        if (res.status === "SUCCESS") {
          setStatus("success");
          setPendingRef(null);
          toast.show(`${formatNaira(res.amountKobo / 100)} added to your wallet.`, "success");
          await invalidate();
          openFunding.refetch();
          return;
        }
        if (res.status === "FAILED") {
          setStatus("failed");
          setPendingRef(null);
          toast.show("Your payment didn't go through. You have not been charged.", "error");
          openFunding.refetch();
          return;
        }
      } catch {
        // Transient errors are retried on the next tick.
      }
      if (!cancelled) setTimeout(tick, POLL_INTERVAL_MS);
    };
    tick();
    return () => {
      cancelled = true;
    };
    // verify and invalidate are stable mutation/callback references.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingRef, status]);

  const balance = me.data?.wallet;

  return (
    <Screen>
      <GradientHeader watermark="₦">
        <View style={styles.labelRow}>
          <Text style={styles.balanceLabel}>Available balance</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hideBalance ? "Show balance" : "Hide balance"}
            onPress={toggleHideBalance}
            hitSlop={10}
          >
            {hideBalance ? <EyeOff size={16} color="rgba(255,255,255,0.8)" /> : <Eye size={16} color="rgba(255,255,255,0.8)" />}
          </Pressable>
        </View>
        <FadeValue value={`${hideBalance}-${balance?.balanceKobo ?? ""}`}>
          <Text style={styles.balance}>
            {hideBalance ? "₦ ••••••" : balance ? formatKobo(balance.balanceKobo) : me.isLoading ? "…" : "—"}
          </Text>
        </FadeValue>
        {balance && balance.reservedKobo > 0 ? <Text style={styles.reserved}>{formatKobo(balance.reservedKobo)} held for pending services</Text> : null}
      </GradientHeader>

      <Enter index={1}>
      <Card style={{ marginTop: spacing.md, gap: spacing.xs }}>
        <View style={{ flexDirection: "row", gap: spacing.xs, alignItems: "center" }}>
          <Info size={16} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>How funding works</Text>
        </View>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          Enter an amount, then pay on our secure payment page. Your balance updates once payment is confirmed, usually within a minute.
        </Text>
      </Card>
      </Enter>

      {openFunding.data?.pending && !checkoutUrl ? (
        <Card style={{ marginTop: spacing.md, gap: spacing.sm }}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Unfinished top-up</Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            You started a top-up of {formatKobo(openFunding.data.pending.amountKobo)} but didn't finish paying. Continue it, or cancel it to start over.
          </Text>
          <Button title="Continue payment" icon={Wallet} onPress={() => continueFunding(openFunding.data!.pending!)} />
          <Button title="Cancel top-up" variant="secondary" onPress={() => confirmCancel(openFunding.data!.pending!.internalReference)} loading={cancelFunding.isPending} />
        </Card>
      ) : null}

      <Text style={[styles.section, { color: colors.text }]}>Add money</Text>
      <FormField control={control} name="amountNaira" label="Amount (₦)" keyboardType="number-pad" placeholder="e.g. 5000" hint="Between ₦100 and ₦10,000,000" />
      {status === "checking" ? <Text style={[styles.body, { color: colors.primary, marginBottom: spacing.sm }]}>Waiting for payment confirmation…</Text> : null}
      <CheckoutWebView
        url={checkoutUrl}
        doneUrlPrefix={`${env.apiBaseUrl}/wallet/fund/callback`}
        onDone={() => setCheckoutUrl(null)}
        onClose={() => setCheckoutUrl(null)}
      />
      {status === "timeout" ? (
        <Text style={[styles.body, { color: colors.warning, marginBottom: spacing.sm }]}>
          We haven't heard back yet. Your payment will still be credited if it succeeds. Check your history shortly.
        </Text>
      ) : null}
      <Button title="Continue to payment" icon={Wallet} onPress={onFund} loading={submitting || fund.isPending} />

      <Text style={[styles.section, { color: colors.text }]}>Funding history</Text>
      {history.isLoading ? (
        <SkeletonCard lines={3} />
      ) : history.isError ? (
        <ErrorState error={history.error} onRetry={() => history.refetch()} title="Couldn't load funding history" />
      ) : (history.data?.pages.flatMap((p) => p.data) ?? []).length === 0 ? (
        <EmptyState icon={Wallet} title="No funding yet" message="Money you add to your wallet will appear here." />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {history.data!.pages.flatMap((p) => p.data).map((t) => (
            <TransactionRow key={t.id} txn={t} onPress={() => router.push(`/transactions/${t.id}`)} />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  balanceLabel: { color: "rgba(255,255,255,0.7)", fontSize: fontSize.caption, fontWeight: "600", letterSpacing: 1, textTransform: "uppercase" },
  labelRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  balance: { color: "#FFFFFF", fontSize: 32, fontWeight: "500", letterSpacing: -0.5, marginTop: spacing.xs, fontVariant: ["tabular-nums"] },
  reserved: { color: "rgba(255,255,255,0.85)", fontSize: fontSize.caption, marginTop: spacing.xxs },
  cardTitle: { fontSize: fontSize.body, fontWeight: "700" },
  body: { fontSize: fontSize.body, lineHeight: 21 },
  section: { fontSize: fontSize.subtitle, fontWeight: "700", marginTop: spacing.xl, marginBottom: spacing.sm },
});
