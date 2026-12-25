import { useMemo, useState } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { View, StyleSheet } from "react-native";
import { Text } from "@/components/Text";
import { Zap, Search } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { SelectChips } from "@/components/SelectChips";
import { VerifiedCard } from "@/components/VerifiedCard";
import { BuyAgainList } from "@/components/BuyAgainList";
import type { RenewalItem } from "@/api/renewals.api";
import { useMe } from "@/query/hooks";
import { servicesApi } from "@/api/services.api";
import { toApiError } from "@/api/errors";
import { electricitySchema, type ElectricityInput } from "@/validation/schemas";
import { usePurchase } from "@/hooks/usePurchase";
import { useToast } from "@/components/Toast";
import { DISCO_OPTIONS } from "@/constants/discos";
import { formatKobo, formatNaira } from "@/utils/money";
import { useTheme, spacing, fontSize } from "@/theme";
import type { ElectricityVerifyResponse, MeterType } from "@/types/api";

export default function ElectricityScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const me = useMe();
  const purchase = usePurchase();
  const [verified, setVerified] = useState<{ key: string; data: ElectricityVerifyResponse } | null>(null);
  const [verifying, setVerifying] = useState(false);

  const { control, handleSubmit, watch, trigger, setValue } = useForm<ElectricityInput>({
    resolver: zodResolver(electricitySchema) as Resolver<ElectricityInput>,
    defaultValues: { discoCode: "", meterType: undefined, meterNumber: "", amountNaira: "" as unknown as number, phoneNumber: "" },
  });
  const v = watch();
  // A verified name only counts while the meter details are unchanged. Editing them requires a new check.
  const currentKey = `${v.discoCode}|${v.meterType}|${v.meterNumber}`;
  const isVerified = !!verified && verified.key === currentKey;
  const amount = Number(v.amountNaira) || 0;
  const balanceKobo = me.data?.wallet?.balanceKobo ?? null;
  const belowMinimum = isVerified && verified?.data.minPurchaseNaira != null && amount > 0 && amount < verified.data.minPurchaseNaira;
  const lowBalance = balanceKobo !== null && amount > 0 && amount * 100 > balanceKobo;

  const onVerify = async () => {
    const ok = await trigger(["discoCode", "meterType", "meterNumber"]);
    if (!ok) return;
    setVerifying(true);
    try {
      const data = await servicesApi.electricityVerify({
        discoCode: v.discoCode,
        meterType: v.meterType as MeterType,
        meterNumber: v.meterNumber,
      });
      setVerified({ key: currentKey, data });
    } catch (err) {
      toast.show(toApiError(err).message, "error");
    } finally {
      setVerifying(false);
    }
  };

  // Fills the form from a previous purchase. The meter still has to be checked before paying.
  const pickRenewal = (item: RenewalItem) => {
    const d = item.details as { discoCode?: string; meterType?: MeterType; meterNumber?: string };
    if (!d.discoCode || !d.meterType || !d.meterNumber) return;
    setValue("discoCode", d.discoCode, { shouldValidate: true });
    setValue("meterType", d.meterType, { shouldValidate: true });
    setValue("meterNumber", d.meterNumber, { shouldValidate: true });
    setValue("amountNaira", item.lastAmountKobo / 100, { shouldValidate: true });
    toast.show("Meter filled in. Check it to continue.", "success");
  };

  const onPay = handleSubmit((form) => {
    if (!isVerified || !verified) return;
    const disco = DISCO_OPTIONS.find((d) => d.value === form.discoCode)?.label ?? form.discoCode;
    purchase.submit(
      `${formatNaira(Number(form.amountNaira))} electricity for meter ${form.meterNumber} (${verified.data.customerName}). ${disco}. You pay ${formatNaira(Number(form.amountNaira))}.`,
      (transactionPin, idempotencyKey) =>
        servicesApi.electricityPurchase(
          {
            discoCode: form.discoCode,
            meterNumber: form.meterNumber,
            meterType: form.meterType as MeterType,
            amountNaira: Number(form.amountNaira),
            phoneNumber: form.phoneNumber,
            transactionPin,
          },
          idempotencyKey
        )
    );
  });

  const verifiedRows = useMemo(
    () =>
      verified && isVerified
        ? [
            { label: "Customer", value: verified.data.customerName },
            ...(verified.data.address ? [{ label: "Address", value: verified.data.address }] : []),
            ...(verified.data.minPurchaseNaira ? [{ label: "Minimum", value: formatNaira(verified.data.minPurchaseNaira) }] : []),
          ]
        : [],
    [verified, isVerified]
  );

  return (
    <Screen>
      <BuyAgainList kind="ELECTRICITY" onPick={pickRenewal} />
      <Text style={[styles.label, { color: colors.textMuted }]}>Electricity company</Text>
      <Controller
        control={control}
        name="discoCode"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <View>
            <SelectChips label="Electricity company" options={DISCO_OPTIONS} value={value || null} onChange={onChange} />
            {error ? <Text style={[styles.error, { color: colors.danger }]}>{error.message}</Text> : null}
          </View>
        )}
      />

      <Text style={[styles.label, { color: colors.textMuted, marginTop: spacing.lg }]}>Meter type</Text>
      <Controller
        control={control}
        name="meterType"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <View>
            <SelectChips
              label="Meter type"
              options={[{ value: "PREPAID" as const, label: "Prepaid" }, { value: "POSTPAID" as const, label: "Postpaid" }]}
              value={(value as MeterType) ?? null}
              onChange={onChange}
            />
            {error ? <Text style={[styles.error, { color: colors.danger }]}>{error.message}</Text> : null}
          </View>
        )}
      />

      <View style={{ height: spacing.md }} />
      <FormField control={control} name="meterNumber" label="Meter number" keyboardType="number-pad" placeholder="e.g. 04012345678" />
      <Button title="Check meter" icon={Search} variant="secondary" onPress={onVerify} loading={verifying} />

      {isVerified ? <VerifiedCard title="Meter confirmed" rows={verifiedRows} /> : null}
      {verified && !isVerified ? (
        <Text style={[styles.note, { color: colors.warning }]}>You changed the meter details. Check the meter again before paying.</Text>
      ) : null}

      <View style={{ height: spacing.md }} />
      <FormField control={control} name="amountNaira" label="Amount (₦)" keyboardType="number-pad" placeholder="Enter amount" hint="Between ₦500 and ₦500,000" />
      <FormField control={control} name="phoneNumber" label="Phone number for receipt" keyboardType="phone-pad" textContentType="telephoneNumber" placeholder="08012345678" />

      {belowMinimum ? <Text style={[styles.error, { color: colors.danger }]}>The minimum for this meter is {formatNaira(verified!.data.minPurchaseNaira!)}.</Text> : null}
      {balanceKobo !== null ? (
        <Text style={[styles.balance, { color: lowBalance ? colors.danger : colors.textMuted }]}>
          Wallet balance: {formatKobo(balanceKobo)}
          {lowBalance ? ". Not enough for this amount. Fund your wallet first." : ""}
        </Text>
      ) : null}

      <View style={{ height: spacing.md }} />
      <Button
        title="Review and pay"
        icon={Zap}
        onPress={onPay}
        loading={purchase.submitting}
        disabled={!isVerified || belowMinimum || lowBalance}
        accessibilityHint={isVerified ? undefined : "Check the meter first"}
      />
      {purchase.pinModal}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.3, textTransform: "uppercase", marginBottom: spacing.xs },
  error: { fontSize: fontSize.caption, marginTop: spacing.xs },
  note: { fontSize: fontSize.caption, marginTop: spacing.sm },
  balance: { fontSize: fontSize.caption, marginTop: spacing.xs },
});
