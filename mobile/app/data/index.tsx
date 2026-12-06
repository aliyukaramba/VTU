import { useState } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Wifi, CheckCircle2 } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { NetworkPicker } from "@/components/NetworkPicker";
import { ScPaymentField } from "@/components/ScPaymentField";
import { SkeletonCard } from "@/components/Skeleton";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { useDataPlans, useMe } from "@/query/hooks";
import { servicesApi } from "@/api/services.api";
import { dataSchema } from "@/validation/schemas";
import { usePurchase } from "@/hooks/usePurchase";
import { formatKobo } from "@/utils/money";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import type { DataPlan, Network } from "@/types/api";

type DataInput = { serviceProductId: string; phoneNumber: string };

export default function DataScreen() {
  const { colors } = useTheme();
  const [network, setNetwork] = useState<Network | null>(null);
  const plans = useDataPlans(network);
  const me = useMe();
  const purchase = usePurchase();
  const { control, handleSubmit, watch, setValue } = useForm<DataInput>({
    resolver: zodResolver(dataSchema) as Resolver<DataInput>,
    defaultValues: { serviceProductId: "", phoneNumber: "" },
  });
  const selectedId = watch("serviceProductId");
  const selected: DataPlan | undefined = plans.data?.find((p) => p.id === selectedId);
  const balanceKobo = me.data?.wallet?.balanceKobo ?? null;
  const [scUse, setScUse] = useState(0);
  const payKobo = selected ? Math.max(0, selected.priceKobo - scUse * 100) : 0;
  const lowBalance = !!selected && balanceKobo !== null && payKobo > balanceKobo;

  const onNetwork = (n: Network) => {
    setNetwork(n);
    setValue("serviceProductId", "");
  };

  const onPay = handleSubmit((v) => {
    if (!selected) return;
    const walletKobo = Math.max(0, selected.priceKobo - scUse * 100);
    purchase.submit(
      `${selected.name} (${selected.validity}) for ${v.phoneNumber}. You pay ${formatKobo(walletKobo)}${scUse ? ` and ${scUse} SC` : ""}.`,
      (transactionPin) => servicesApi.dataPurchase({ serviceProductId: v.serviceProductId, phoneNumber: v.phoneNumber, transactionPin, scAmount: scUse })
    );
  });

  return (
    <Screen>
      <Text style={[styles.label, { color: colors.textMuted }]}>Network</Text>
      <NetworkPicker label="Network" value={network} onChange={onNetwork} />

      <Text style={[styles.label, { color: colors.textMuted, marginTop: spacing.lg }]}>Plan</Text>
      {!network ? (
        <EmptyState icon={Wifi} title="Choose a network" message="Plans and prices for your network will appear here." />
      ) : plans.isLoading ? (
        <SkeletonCard lines={4} />
      ) : plans.isError ? (
        <ErrorState error={plans.error} onRetry={() => plans.refetch()} title="Couldn't load plans" />
      ) : (plans.data ?? []).length === 0 ? (
        <EmptyState icon={Wifi} title="No plans right now" message="There are no data plans available on this network at the moment. Try another network." />
      ) : (
        <Controller
          control={control}
          name="serviceProductId"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <View style={{ gap: spacing.sm }}>
              {plans.data!.map((p) => {
                const active = value === p.id;
                return (
                  <Pressable
                    key={p.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${p.name}, ${p.validity}, ${formatKobo(p.priceKobo)}`}
                    onPress={() => onChange(p.id)}
                    style={[styles.plan, { backgroundColor: colors.surface, borderColor: active ? colors.primary : colors.border, borderWidth: active ? 2 : StyleSheet.hairlineWidth }]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.planName, { color: colors.text }]}>{p.name}</Text>
                      <Text style={[styles.planSub, { color: colors.textMuted }]}>{[p.capacity, p.validity].filter(Boolean).join(" · ")}</Text>
                      {p.isPromotional ? <Text style={[styles.promo, { color: colors.success }]}>Promo</Text> : null}
                    </View>
                    <Text style={[styles.price, { color: colors.primary }]}>{formatKobo(p.priceKobo)}</Text>
                    {active ? <CheckCircle2 size={20} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
              {error ? <Text style={{ color: colors.danger, fontSize: fontSize.caption }}>{error.message}</Text> : null}
            </View>
          )}
        />
      )}

      <View style={{ height: spacing.lg }} />
      <FormField control={control} name="phoneNumber" label="Phone number" keyboardType="phone-pad" textContentType="telephoneNumber" placeholder="08012345678" />

      {selected ? (
        <View style={{ marginTop: spacing.sm }}>
          <ScPaymentField priceNaira={Math.floor(selected.priceKobo / 100)} onChange={setScUse} />
        </View>
      ) : null}

      {selected ? (
        <Text style={[styles.balance, { color: lowBalance ? colors.danger : colors.textMuted }]}>
          Wallet balance: {balanceKobo !== null ? formatKobo(balanceKobo) : "—"}
          {lowBalance ? ". Not enough for this plan. Fund your wallet first." : ""}
        </Text>
      ) : null}

      <View style={{ height: spacing.md }} />
      <Button title="Review and pay" icon={Wifi} onPress={onPay} loading={purchase.submitting} disabled={!selected || lowBalance} />
      {purchase.pinModal}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.3, textTransform: "uppercase", marginBottom: spacing.xs },
  plan: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, minHeight: 64 },
  planName: { fontSize: fontSize.body, fontWeight: "700" },
  planSub: { fontSize: fontSize.caption },
  promo: { fontSize: fontSize.caption, fontWeight: "700" },
  price: { fontSize: fontSize.body, fontWeight: "800" },
  balance: { fontSize: fontSize.caption, marginTop: spacing.sm },
});
