import { useMemo, useState } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Tv, Search, CheckCircle2 } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { SelectChips } from "@/components/SelectChips";
import { VerifiedCard } from "@/components/VerifiedCard";
import { BuyAgainList } from "@/components/BuyAgainList";
import type { RenewalItem } from "@/api/renewals.api";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { useCablePackages, useMe } from "@/query/hooks";
import { servicesApi } from "@/api/services.api";
import { toApiError } from "@/api/errors";
import { cableSchema } from "@/validation/schemas";
import { usePurchase } from "@/hooks/usePurchase";
import { useToast } from "@/components/Toast";
import { formatKobo } from "@/utils/money";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import type { CablePackage, CableProvider, CableVerifyResponse } from "@/types/api";

type CableInput = { cableProvider: CableProvider; smartcardNumber: string; serviceProductId: string; phoneNumber: string };

const PROVIDERS: { value: CableProvider; label: string }[] = [
  { value: "DSTV", label: "DStv" },
  { value: "GOTV", label: "GOtv" },
  { value: "STARTIMES", label: "Startimes" },
];

export default function CableScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const me = useMe();
  const purchase = usePurchase();
  const [verified, setVerified] = useState<{ key: string; data: CableVerifyResponse } | null>(null);
  const [verifying, setVerifying] = useState(false);

  const { control, handleSubmit, watch, setValue, trigger } = useForm<CableInput>({
    resolver: zodResolver(cableSchema) as Resolver<CableInput>,
    defaultValues: { cableProvider: undefined as unknown as CableProvider, smartcardNumber: "", serviceProductId: "", phoneNumber: "" },
  });
  const v = watch();
  const provider = v.cableProvider || null;
  const packages = useCablePackages(provider);
  const selected: CablePackage | undefined = packages.data?.find((p) => p.id === v.serviceProductId);
  const currentKey = `${v.cableProvider}|${v.smartcardNumber}`;
  const isVerified = !!verified && verified.key === currentKey;
  const balanceKobo = me.data?.wallet?.balanceKobo ?? null;
  const lowBalance = !!selected && balanceKobo !== null && selected.priceKobo > balanceKobo;

  const onProvider = (p: CableProvider) => {
    setValue("cableProvider", p);
    setValue("serviceProductId", "");
  };

  const onVerify = async () => {
    const ok = await trigger(["cableProvider", "smartcardNumber"]);
    if (!ok) return;
    setVerifying(true);
    try {
      const data = await servicesApi.cableVerify({ cableProvider: v.cableProvider, smartcardNumber: v.smartcardNumber });
      setVerified({ key: currentKey, data });
    } catch (err) {
      toast.show(toApiError(err).message, "error");
    } finally {
      setVerifying(false);
    }
  };

  const onPay = handleSubmit((form) => {
    if (!isVerified || !selected || !verified) return;
    purchase.submit(
      `${selected.name} for smartcard ${form.smartcardNumber} (${verified.data.customerName}). You pay ${formatKobo(selected.priceKobo)}.`,
      (transactionPin, idempotencyKey) =>
        servicesApi.cablePurchase(
          {
            cableProvider: form.cableProvider,
            smartcardNumber: form.smartcardNumber,
            serviceProductId: form.serviceProductId,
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
            ...(verified.data.currentBouquet ? [{ label: "Current package", value: verified.data.currentBouquet }] : []),
            ...(verified.data.status ? [{ label: "Status", value: verified.data.status }] : []),
          ]
        : [],
    [verified, isVerified]
  );

  // Fills the form from a previous purchase. The smartcard still has to be checked before paying.
  const pickRenewal = (item: RenewalItem) => {
    const d = item.details as { cableProvider?: CableProvider; serviceProductId?: string; smartcardNumber?: string };
    if (!d.cableProvider || !d.smartcardNumber) return;
    setValue("cableProvider", d.cableProvider, { shouldValidate: true });
    setValue("smartcardNumber", d.smartcardNumber, { shouldValidate: true });
    setValue("serviceProductId", d.serviceProductId ?? "", { shouldValidate: true });
    toast.show("Smartcard filled in. Check it to continue.", "success");
  };

  return (
    <Screen>
      <BuyAgainList kind="CABLE" onPick={pickRenewal} />
      <Text style={[styles.label, { color: colors.textMuted }]}>Provider</Text>
      <Controller
        control={control}
        name="cableProvider"
        render={({ field: { value }, fieldState: { error } }) => (
          <View>
            <SelectChips label="Provider" options={PROVIDERS} value={(value as CableProvider) || null} onChange={onProvider} />
            {error ? <Text style={[styles.error, { color: colors.danger }]}>{error.message}</Text> : null}
          </View>
        )}
      />

      <View style={{ height: spacing.md }} />
      <FormField control={control} name="smartcardNumber" label="Smartcard or IUC number" keyboardType="number-pad" placeholder="e.g. 1234567890" />
      <Button title="Check smartcard" icon={Search} variant="secondary" onPress={onVerify} loading={verifying} />
      {isVerified ? <VerifiedCard title="Smartcard confirmed" rows={verifiedRows} /> : null}

      <Text style={[styles.label, { color: colors.textMuted, marginTop: spacing.lg }]}>Package</Text>
      {!provider ? (
        <EmptyState icon={Tv} title="Choose a provider" message="Packages and prices for your provider will appear here." />
      ) : packages.isLoading ? (
        <SkeletonCard lines={3} />
      ) : packages.isError ? (
        <ErrorState error={packages.error} onRetry={() => packages.refetch()} title="Couldn't load packages" />
      ) : (packages.data ?? []).length === 0 ? (
        <EmptyState icon={Tv} title="No packages right now" message="There are no packages available for this provider at the moment." />
      ) : (
        <Controller
          control={control}
          name="serviceProductId"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <View style={{ gap: spacing.sm }}>
              {packages.data!.map((p) => {
                const active = value === p.id;
                return (
                  <Pressable
                    key={p.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${p.name}, ${formatKobo(p.priceKobo)}`}
                    onPress={() => onChange(p.id)}
                    style={[styles.pkg, { backgroundColor: colors.surface, borderColor: active ? colors.primary : colors.border, borderWidth: active ? 2 : StyleSheet.hairlineWidth }]}
                  >
                    <Text style={[styles.pkgName, { color: colors.text }]}>{p.name}</Text>
                    <Text style={[styles.pkgPrice, { color: colors.primary }]}>{formatKobo(p.priceKobo)}</Text>
                    {active ? <CheckCircle2 size={20} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
              {error ? <Text style={{ color: colors.danger, fontSize: fontSize.caption }}>{error.message}</Text> : null}
            </View>
          )}
        />
      )}

      <View style={{ height: spacing.md }} />
      <FormField control={control} name="phoneNumber" label="Phone number" keyboardType="phone-pad" textContentType="telephoneNumber" placeholder="08012345678" />
      {selected ? (
        <Text style={[styles.balance, { color: lowBalance ? colors.danger : colors.textMuted }]}>
          Wallet balance: {balanceKobo !== null ? formatKobo(balanceKobo) : "—"}
          {lowBalance ? ". Not enough for this package. Fund your wallet first." : ""}
        </Text>
      ) : null}

      <View style={{ height: spacing.md }} />
      <Button
        title="Review and pay"
        icon={Tv}
        onPress={onPay}
        loading={purchase.submitting}
        disabled={!isVerified || !selected || lowBalance}
        accessibilityHint={isVerified ? undefined : "Check the smartcard first"}
      />
      {purchase.pinModal}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.3, textTransform: "uppercase", marginBottom: spacing.xs },
  error: { fontSize: fontSize.caption, marginTop: spacing.xs },
  pkg: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, minHeight: 56 },
  pkgName: { flex: 1, fontSize: fontSize.body, fontWeight: "600" },
  pkgPrice: { fontSize: fontSize.body, fontWeight: "800" },
  balance: { fontSize: fontSize.caption, marginTop: spacing.xs },
});
