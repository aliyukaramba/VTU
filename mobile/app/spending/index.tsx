import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Phone, Wifi, Zap, Tv, Users, TrendingUp, type LucideIcon } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { useSpending } from "@/query/hooks";
import type { SpendType } from "@/api/spending.api";
import { formatKobo } from "@/utils/money";
import { useTheme, spacing, fontSize, radius } from "@/theme";

const SERVICES: { type: SpendType; label: string; icon: LucideIcon }[] = [
  { type: "AIRTIME", label: "Airtime", icon: Phone },
  { type: "DATA", label: "Data", icon: Wifi },
  { type: "ELECTRICITY", label: "Electricity", icon: Zap },
  { type: "CABLE", label: "Cable TV", icon: Tv },
  { type: "GIVEAWAY", label: "Send to many", icon: Users },
];

/** "2026-07" becomes "Jul". */
function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-NG", { month: "short" });
}

export default function SpendingScreen() {
  const { colors } = useTheme();
  const q = useSpending();

  if (q.isLoading) {
    return (
      <Screen>
        <SkeletonCard lines={4} />
      </Screen>
    );
  }

  if (q.isError || !q.data) {
    return (
      <Screen>
        <ErrorState error={q.error} onRetry={() => q.refetch()} title="Couldn't load your spending" />
      </Screen>
    );
  }

  const s = q.data;
  const thisTotal = SERVICES.reduce((sum, item) => sum + (s.currentMonthByType[item.type] ?? 0), 0);
  const thisCount = s.months.find((m) => m.month === s.currentMonth)?.count ?? 0;
  const maxMonth = Math.max(1, ...s.months.map((m) => m.totalKobo));
  const breakdown = SERVICES.map((item) => ({ ...item, amount: s.currentMonthByType[item.type] ?? 0 }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  return (
    <Screen>
      <Card style={styles.hero}>
        <Text style={[styles.heroLabel, { color: colors.textMuted }]}>Spent this month</Text>
        <Text style={[styles.heroValue, { color: colors.text }]}>{formatKobo(thisTotal)}</Text>
        <Text style={[styles.heroSub, { color: colors.textMuted }]}>
          {thisCount} {thisCount === 1 ? "purchase" : "purchases"}
        </Text>
      </Card>

      <Text style={[styles.section, { color: colors.textMuted }]}>Last 6 months</Text>
      <Card style={styles.chartCard}>
        <View style={styles.bars}>
          {s.months.map((m) => {
            const isNow = m.month === s.currentMonth;
            const height = Math.max(4, Math.round((m.totalKobo / maxMonth) * 120));
            return (
              <View key={m.month} style={styles.barCol}>
                <View style={[styles.bar, { height, backgroundColor: isNow ? colors.primary : colors.accentSoft }]} />
                <Text style={[styles.barLabel, { color: isNow ? colors.text : colors.textMuted, fontWeight: isNow ? "700" : "400" }]}>
                  {monthLabel(m.month)}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>

      <Text style={[styles.section, { color: colors.textMuted }]}>This month by service</Text>
      {breakdown.length === 0 ? (
        <EmptyState icon={TrendingUp} title="Nothing spent yet this month" message="Purchases you make will show here." />
      ) : (
        <Card style={styles.breakdown}>
          {breakdown.map((item) => {
            const Icon = item.icon;
            const pct = thisTotal > 0 ? Math.round((item.amount / thisTotal) * 100) : 0;
            return (
              <View key={item.type} style={styles.item}>
                <View style={styles.itemHead}>
                  <View style={[styles.itemIcon, { backgroundColor: colors.accentSoft }]}>
                    <Icon size={16} color={colors.primary} />
                  </View>
                  <Text style={[styles.itemLabel, { color: colors.text }]}>{item.label}</Text>
                  <Text style={[styles.itemAmount, { color: colors.text }]}>{formatKobo(item.amount)}</Text>
                </View>
                <View style={[styles.track, { backgroundColor: colors.border }]}>
                  <View style={[styles.fill, { width: `${pct}%`, backgroundColor: colors.primary }]} />
                </View>
              </View>
            );
          })}
        </Card>
      )}

      <Text style={[styles.note, { color: colors.textMuted }]}>Totals are the full value of successful purchases. Refunds and wallet funding are not counted.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.xxs, padding: spacing.lg },
  heroLabel: { fontSize: fontSize.caption, fontWeight: "600", opacity: 0.8 },
  heroValue: { fontSize: fontSize.display, fontWeight: "700", letterSpacing: -0.5 },
  heroSub: { fontSize: fontSize.caption, opacity: 0.7 },
  section: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.5, textTransform: "uppercase", marginTop: spacing.xl, marginBottom: spacing.sm },
  chartCard: { padding: spacing.md },
  bars: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", height: 150 },
  barCol: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: spacing.xs },
  bar: { width: 22, borderRadius: radius.sm },
  barLabel: { fontSize: fontSize.caption },
  breakdown: { gap: spacing.md, padding: spacing.md },
  item: { gap: spacing.xs },
  itemHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  itemIcon: { width: 28, height: 28, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  itemLabel: { flex: 1, fontSize: fontSize.body, fontWeight: "600" },
  itemAmount: { fontSize: fontSize.body, fontWeight: "700" },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  note: { fontSize: fontSize.caption, marginTop: spacing.lg, lineHeight: 18 },
});
