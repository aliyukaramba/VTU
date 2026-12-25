import { useState } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Wifi, CheckCircle2, X } from "lucide-react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { NetworkPicker } from "@/components/NetworkPicker";
import { SavedNumbers } from "@/components/SavedNumbers";
import { ScPaymentField } from "@/components/ScPaymentField";
import { SkeletonCard } from "@/components/Skeleton";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { useDataPlans, useMe } from "@/query/hooks";
import { servicesApi } from "@/api/services.api";
import { dataSchema } from "@/validation/schemas";
import { usePurchase } from "@/hooks/usePurchase";
import { formatKobo } from "@/utils/money";
import { GROUP_ORDER, PLAN_GROUP_LABEL, PLAN_KIND_LABEL, PLAN_KIND_ORDER, groupOf, planKind, type GroupKey, type PlanKind } from "@/utils/plan-groups";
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
  const { control, handleSubmit, watch, setValue, trigger } = useForm<DataInput>({
    resolver: zodResolver(dataSchema) as Resolver<DataInput>,
    defaultValues: { serviceProductId: "", phoneNumber: "" },
  });
  const selectedId = watch("serviceProductId");
  const selected: DataPlan | undefined = plans.data?.find((p) => p.id === selectedId);
  const balanceKobo = me.data?.wallet?.balanceKobo ?? null;
  const [scUse, setScUse] = useState(0);
  const [kind, setKind] = useState<PlanKind>("gifting");
  const [group, setGroup] = useState<GroupKey | null>(null);

  // Only show the plan types and durations that have plans for this network.
  const allPlans = plans.data ?? [];
  const kinds = PLAN_KIND_ORDER.filter((k) => allPlans.some((p) => planKind(p.name) === k));
  const activeKind = kinds.includes(kind) ? kind : (kinds[0] ?? kind);
  const kindPlans = allPlans.filter((p) => planKind(p.name) === activeKind);
  const groups = GROUP_ORDER.filter((g) => kindPlans.some((p) => groupOf(p.validity) === g));
  const activeGroup = group && groups.includes(group) ? group : groups[0];
  const shown = kindPlans.filter((p) => groupOf(p.validity) === activeGroup);
  const payKobo = selected ? Math.max(0, selected.priceKobo - scUse * 100) : 0;
  const lowBalance = !!selected && balanceKobo !== null && payKobo > balanceKobo;

  const onNetwork = (n: Network) => {
    setNetwork(n);
    setGroup(null);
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
            <Text style={[styles.price, { color: colors.primary }]}>{formatKobo(selected.priceKobo)}</Text>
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

      <Modal visible={sheetOpen} animationType="slide" transparent onRequestClose={() => setSheetOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSheetOpen(false)} accessibilityLabel="Close plans" />
          <View style={[styles.sheet, { backgroundColor: colors.background }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Choose a plan</Text>
              <Pressable onPress={() => setSheetOpen(false)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
                <X size={22} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.lg }}>
              {!network ? null : plans.isLoading ? (
                <SkeletonCard lines={4} />
              ) : plans.isError ? (
                <ErrorState error={plans.error} onRetry={() => plans.refetch()} title="Couldn't load plans" />
              ) : allPlans.length === 0 ? (
                <EmptyState icon={Wifi} title="No plans right now" message="There are no data plans available on this network at the moment. Try another network." />
              ) : (
                <>
                  {kinds.length > 1 ? (
                    <View style={[styles.segment, { backgroundColor: colors.surface }]} accessibilityRole="tablist">
                      {kinds.map((k) => {
                        const on = activeKind === k;
                        return (
                          <Pressable
                            key={k}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: on }}
                            onPress={() => setKind(k)}
                            style={[styles.segmentItem, on && { backgroundColor: colors.primary }]}
                          >
                            <Text style={[styles.segmentText, { color: on ? "#FFFFFF" : colors.textMuted }]}>
                              {PLAN_KIND_LABEL[k]} · {allPlans.filter((p) => planKind(p.name) === k).length}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                  {groups.length > 0 ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }} accessibilityRole="tablist">
                      {groups.map((g) => {
                        const on = activeGroup === g;
                        return (
                          <Pressable
                            key={g}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: on }}
                            onPress={() => setGroup(g)}
                            style={[styles.chip, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : "transparent" }]}
                          >
                            <Text style={[styles.chipText, { color: on ? "#FFFFFF" : colors.textMuted }]}>
                              {PLAN_GROUP_LABEL[g]} · {kindPlans.filter((p) => groupOf(p.validity) === g).length}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  ) : null}
                  <Controller
                    control={control}
                    name="serviceProductId"
                    render={({ field: { value, onChange }, fieldState: { error } }) => (
                      <Animated.View
                        key={`${activeKind}-${activeGroup ?? "none"}`}
                        entering={FadeIn.duration(240)}
                        layout={LinearTransition.duration(220)}
                        style={{ gap: spacing.sm }}
                      >
                        {shown.map((p) => {
                          const active = value === p.id;
                          return (
                            <Pressable
                              key={p.id}
                              accessibilityRole="radio"
                              accessibilityState={{ selected: active }}
                              accessibilityLabel={`${p.name}, ${p.validity}, ${formatKobo(p.priceKobo)}`}
                              onPress={() => {
                                onChange(p.id);
                                setSheetOpen(false);
                              }}
                              style={[styles.plan, { backgroundColor: colors.surface, borderColor: active ? colors.primary : colors.border, borderWidth: active ? 2 : StyleSheet.hairlineWidth }]}
                            >
                              <View style={{ flex: 1, gap: spacing.xxs }}>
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
                      </Animated.View>
                    )}
                  />
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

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
  promo: { fontSize: fontSize.caption, fontWeight: "700" },
  price: { fontSize: fontSize.body, fontWeight: "800" },
  balance: { fontSize: fontSize.caption, marginTop: spacing.sm },
  segment: { flexDirection: "row", borderRadius: radius.pill, padding: 4 },
  segmentItem: { flex: 1, alignItems: "center", paddingVertical: spacing.sm, borderRadius: radius.pill },
  segmentText: { fontSize: fontSize.caption, fontWeight: "700" },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth },
  chipText: { fontSize: fontSize.caption, fontWeight: "700" },
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: { maxHeight: "80%", borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },
  sheetTitle: { fontSize: fontSize.title, fontWeight: "800" },
});
