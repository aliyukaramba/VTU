import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Wifi } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { NetworkPicker } from "@/components/NetworkPicker";
import { SavedNumbers } from "@/components/SavedNumbers";
import { ScPaymentField } from "@/components/ScPaymentField";
import { PlanSheet } from "@/components/PlanSheet";
import { NetworkStatusNotice } from "@/components/NetworkStatusNotice";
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
  const [sheetOpen, setSheetOpen] = useState(false);
  const plans = useDataPlans(network);
  const me = useMe();
  const purchase = usePurchase();
  const { control, handleSubmit, watch, setValue, trigger, formState: { errors } } = useForm<DataInput>({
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
    setSheetOpen(false);
    setValue("serviceProductId", "");
  };

  // Next checks the phone number, then slides the plans up. Nothing else is needed until a plan is picked.
  const onNext = async () => {
    if (!network) return;
    const ok = await trigger("phoneNumber");
    if (ok) setSheetOpen(true);
  };

  const onPay = handleSubmit((v) => {
    if (!selected) return;
    const walletKobo = Math.max(0, selected.priceKobo - scUse * 100);
    purchase.submit(
      `${selected.name} (${selected.validity}) for ${v.phoneNumber}. You pay ${formatKobo(walletKobo)}${scUse ? ` and ${scUse} SC` : ""}.`,
      (transactionPin, idempotencyKey) =>
        servicesApi.dataPurchase({ serviceProductId: v.serviceProductId, phoneNumber: v.phoneNumber, transactionPin, scAmount: scUse }, idempotencyKey)
    );
  });

  return (
    <Screen>
      <NetworkStatusNotice network={network} />
      <SavedNumbers
        onPick={(b) => {
          onNetwork(b.network);
          setValue("phoneNumber", b.phone, { shouldValidate: true });
        }}
      />
      <Text style={[styles.label, { color: colors.textMuted }]}>Network</Text>
      <NetworkPicker label="Network" value={network} onChange={onNetwork} />

      <View style={{ height: spacing.md }} />
      <FormField control={control} name="phoneNumber" label="Phone number" keyboardType="phone-pad" textContentType="telephoneNumber" placeholder="08012345678" />

      <View style={{ height: spacing.md }} />
      <Button title="Next" icon={Wifi} onPress={onNext} disabled={!network} />
      {!network ? (
        <Text style={[styles.hint, { color: colors.textMuted }]}>Choose a network to see its plans.</Text>
      ) : null}

      {selected ? (
        <>
          <Text style={[styles.label, { color: colors.textMuted, marginTop: spacing.lg }]}>Plan</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Change plan. Selected: ${selected.name}, ${selected.validity}`}
            onPress={() => setSheetOpen(true)}
            style={[styles.plan, { backgroundColor: colors.surface, borderColor: colors.primary, borderWidth: 2 }]}
          >
            <View style={{ flex: 1, gap: spacing.xxs }}>
              <Text style={[styles.planName, { color: colors.text }]}>{selected.name}</Text>
              <Text style={[styles.planSub, { color: colors.textMuted }]}>{[selected.capacity, selected.validity].filter(Boolean).join(" · ")}</Text>
            </View>
            <View style={{ alignItems: "flex-end", gap: spacing.xxs }}>
              <Text style={[styles.price, { color: colors.primary }]}>{formatKobo(selected.priceKobo)}</Text>
              {selected.merchantPrice ? <Text style={{ color: colors.primary, fontSize: fontSize.caption, fontWeight: "700" }}>Merchant price</Text> : null}
            </View>
          </Pressable>

          <View style={{ marginTop: spacing.sm }}>
            <ScPaymentField priceNaira={Math.floor(selected.priceKobo / 100)} onChange={setScUse} />
          </View>

          <Text style={[styles.balance, { color: lowBalance ? colors.danger : colors.textMuted }]}>
            Wallet balance: {balanceKobo !== null ? formatKobo(balanceKobo) : "—"}
            {lowBalance ? ". Not enough for this plan. Fund your wallet first." : ""}
          </Text>

          <View style={{ height: spacing.md }} />
          <Button title="Review and pay" icon={Wifi} onPress={onPay} loading={purchase.submitting} disabled={lowBalance} />
        </>
      ) : null}

      <PlanSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        network={network}
        plans={plans}
        selectedId={selectedId}
        error={errors.serviceProductId?.message}
        onSelect={(id) => setValue("serviceProductId", id, { shouldValidate: true })}
      />

      {purchase.pinModal}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.3, textTransform: "uppercase", marginBottom: spacing.xs },
  hint: { fontSize: fontSize.caption, marginTop: spacing.xs },
  plan: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, minHeight: 64 },
  planName: { fontSize: fontSize.body, fontWeight: "700" },
  planSub: { fontSize: fontSize.caption },
  price: { fontSize: fontSize.body, fontWeight: "800" },
  balance: { fontSize: fontSize.caption, marginTop: spacing.sm },
});
