import { useMemo } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Text, View, Pressable, StyleSheet } from "react-native";
import { Phone } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { NetworkPicker } from "@/components/NetworkPicker";
import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";
import { useMe } from "@/query/hooks";
import { servicesApi } from "@/api/services.api";
import { airtimeSchema, type AirtimeInput } from "@/validation/schemas";
import { usePurchase } from "@/hooks/usePurchase";
import { NETWORKS } from "@/constants/networks";
import { formatKobo, formatNaira } from "@/utils/money";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import type { Network } from "@/types/api";

const QUICK_AMOUNTS = [100, 200, 500, 1000, 2000, 5000];

export default function AirtimeScreen() {
  const { colors } = useTheme();
  const me = useMe();
  const purchase = usePurchase();
  const { control, handleSubmit, watch, setValue } = useForm<AirtimeInput>({
    resolver: zodResolver(airtimeSchema) as Resolver<AirtimeInput>,
    defaultValues: { network: undefined, phoneNumber: "", amountNaira: "" as unknown as number },
  });
  const values = watch();
  const amount = Number(values.amountNaira) || 0;
  const balanceKobo = me.data?.wallet?.balanceKobo ?? null;
  const lowBalance = balanceKobo !== null && amount > 0 && amount * 100 > balanceKobo;

  const onPay = handleSubmit((v) => {
    const network = v.network as Network;
    const amountNaira = Number(v.amountNaira);
    purchase.submit(
      `${NETWORKS.find((n) => n.value === network)?.label} airtime of ${formatNaira(amountNaira)} to ${v.phoneNumber}. You pay ${formatNaira(amountNaira)}.`,
      (transactionPin) => servicesApi.airtimePurchase({ network, phoneNumber: v.phoneNumber, amountNaira, transactionPin })
    );
  });

  const summary = useMemo(() => {
    if (!values.network || !amount) return null;
    return { network: NETWORKS.find((n) => n.value === values.network)?.label ?? values.network, amount };
  }, [values.network, amount]);

  return (
    <Screen>
      <Text style={[styles.label, { color: colors.textMuted }]}>Network</Text>
      <Controller
        control={control}
        name="network"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <View>
            <NetworkPicker label="Network" value={(value as Network) ?? null} onChange={onChange} />
            {error ? <Text style={[styles.error, { color: colors.danger }]}>{error.message}</Text> : null}
          </View>
        )}
      />

      <View style={{ height: spacing.md }} />
      <FormField control={control} name="phoneNumber" label="Phone number" keyboardType="phone-pad" textContentType="telephoneNumber" placeholder="08012345678" />

      <Text style={[styles.label, { color: colors.textMuted }]}>Quick amounts</Text>
      <View style={styles.quick}>
        {QUICK_AMOUNTS.map((a) => (
          <Pressable
            key={a}
            accessibilityRole="button"
            accessibilityLabel={`Set amount to ${formatNaira(a)}`}
            onPress={() => setValue("amountNaira", a, { shouldValidate: true })}
            style={[styles.quickChip, { backgroundColor: amount === a ? colors.primary : colors.surface, borderColor: colors.border }]}
          >
            <Text style={{ color: amount === a ? colors.primaryText : colors.text, fontWeight: "700" }}>{formatNaira(a)}</Text>
          </Pressable>
        ))}
      </View>

      <FormField control={control} name="amountNaira" label="Amount (₦)" keyboardType="number-pad" placeholder="Enter amount" hint="Between ₦50 and ₦50,000. Airtime is charged at face value." />

      {summary ? (
        <Card style={{ marginTop: spacing.sm, gap: spacing.xs }}>
          <Text style={[styles.summaryTitle, { color: colors.text }]}>Summary</Text>
          <Row label="Network" value={summary.network} colors={colors} />
          <Row label="Recipient" value={values.phoneNumber || "—"} colors={colors} />
          <Row label="You pay" value={formatNaira(summary.amount)} colors={colors} strong />
        </Card>
      ) : null}

      {me.isLoading ? <Skeleton height={20} style={{ marginTop: spacing.md }} /> : null}
      {balanceKobo !== null ? (
        <Text style={[styles.balance, { color: lowBalance ? colors.danger : colors.textMuted }]}>
          Wallet balance: {formatKobo(balanceKobo)}
          {lowBalance ? ". Not enough for this amount. Fund your wallet first." : ""}
        </Text>
      ) : null}

      <View style={{ height: spacing.lg }} />
      <Button title="Review and pay" icon={Phone} onPress={onPay} loading={purchase.submitting} disabled={lowBalance} />
      {purchase.pinModal}
    </Screen>
  );
}

function Row({ label, value, colors, strong }: { label: string; value: string; colors: { text: string; textMuted: string }; strong?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Text style={{ color: colors.textMuted, fontSize: fontSize.body }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: fontSize.body, fontWeight: strong ? "800" : "600" }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.3, textTransform: "uppercase", marginBottom: spacing.xs },
  error: { fontSize: fontSize.caption, marginTop: spacing.xs },
  quick: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8, marginBottom: spacing.md },
  quickChip: { width: "31%", minHeight: 48, borderRadius: radius.pill, borderWidth: 1, justifyContent: "center", alignItems: "center" },
  summaryTitle: { fontSize: fontSize.subtitle, fontWeight: "800", marginBottom: spacing.xs },
  balance: { fontSize: fontSize.caption, marginTop: spacing.sm },
});
