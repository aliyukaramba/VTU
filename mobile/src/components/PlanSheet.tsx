import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { CheckCircle2, Wifi, X } from "lucide-react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import type { UseQueryResult } from "@tanstack/react-query";
import { SkeletonCard } from "@/components/Skeleton";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { formatKobo } from "@/utils/money";
import { GROUP_ORDER, PLAN_GROUP_LABEL, PLAN_KIND_LABEL, PLAN_KIND_ORDER, groupOf, planKind, type GroupKey, type PlanKind } from "@/utils/plan-groups";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import type { DataPlan, Network } from "@/types/api";

type PlanQuery = Pick<UseQueryResult<DataPlan[]>, "data" | "isLoading" | "isError" | "error" | "refetch">;

type Props = {
  visible: boolean;
  onClose: () => void;
  network: Network | null;
  plans: PlanQuery;
  selectedId: string;
  onSelect: (id: string) => void;
  error?: string;
};

/** The "Choose a plan" bottom sheet: plan kind, duration chips and the plan list. Shared by Buy data and Send to many. */
export function PlanSheet({ visible, onClose, network, plans, selectedId, onSelect, error }: Props) {
  const { colors } = useTheme();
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

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Animated.View entering={FadeIn.duration(220)} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close plans" />
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>Choose a plan</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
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
                <Animated.View
                  key={`${activeKind}-${activeGroup ?? "none"}`}
                  entering={FadeIn.duration(240)}
                  layout={LinearTransition.duration(220)}
                  style={{ gap: spacing.sm }}
                >
                  {shown.map((p) => {
                    const active = selectedId === p.id;
                    return (
                      <Pressable
                        key={p.id}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`${p.name}, ${p.validity}, ${formatKobo(p.priceKobo)}`}
                        onPress={() => {
                          onSelect(p.id);
                          onClose();
                        }}
                        style={[styles.plan, { backgroundColor: colors.surface, borderColor: active ? colors.primary : colors.border, borderWidth: active ? 2 : StyleSheet.hairlineWidth }]}
                      >
                        <View style={{ flex: 1, gap: spacing.xxs }}>
                          <Text style={[styles.planName, { color: colors.text }]}>{p.name}</Text>
                          <Text style={[styles.planSub, { color: colors.textMuted }]}>{[p.capacity, p.validity].filter(Boolean).join(" · ")}</Text>
                          {p.isPromotional ? <Text style={[styles.promo, { color: colors.success }]}>Promo</Text> : null}
                          {p.merchantPrice ? <Text style={[styles.promo, { color: colors.primary }]}>Merchant price</Text> : null}
                        </View>
                        <Text style={[styles.price, { color: colors.primary }]}>{formatKobo(p.priceKobo)}</Text>
                        {active ? <CheckCircle2 size={20} color={colors.primary} /> : null}
                      </Pressable>
                    );
                  })}
                  {error ? <Text style={{ color: colors.danger, fontSize: fontSize.caption }}>{error}</Text> : null}
                </Animated.View>
              </>
            )}
          </ScrollView>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  plan: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, minHeight: 64 },
  planName: { fontSize: fontSize.body, fontWeight: "700" },
  planSub: { fontSize: fontSize.caption },
  promo: { fontSize: fontSize.caption, fontWeight: "700" },
  price: { fontSize: fontSize.body, fontWeight: "800" },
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
