import { Share, StyleSheet, Text, View } from "react-native";
import { Share2 } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { useReferrals } from "@/query/hooks";
import { useTheme, spacing, fontSize } from "@/theme";

export default function ReferralsScreen() {
  const { colors } = useTheme();
  const q = useReferrals();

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
        <ErrorState error={q.error} onRetry={() => q.refetch()} title="Couldn't load referrals" />
      </Screen>
    );
  }

  const d = q.data;
  const share = () =>
    Share.share({ message: `Use my referral code ${d.code} when you sign up for VTU.` }).catch(() => {});

  return (
    <Screen>
      <View style={[styles.balance, { backgroundColor: colors.primary }]}>
        <Text style={[styles.balanceLabel, { color: colors.primaryText }]}>Your SC balance</Text>
        <Text style={[styles.balanceValue, { color: colors.primaryText }]}>{d.sc.balanceSc} SC</Text>
        <Text style={[styles.balanceNote, { color: colors.primaryText }]}>1 SC = ₦1. Use SC to pay for airtime and data.</Text>
        {d.sc.isFrozen ? <Text style={[styles.balanceNote, { color: colors.primaryText, fontWeight: "700" }]}>SC spending is paused on your account.</Text> : null}
      </View>

      <Card style={{ marginTop: spacing.md, gap: spacing.sm }}>
        <Text style={[styles.heading, { color: colors.text }]}>Refer a friend</Text>
        {d.program.enabled && d.program.rewardSc > 0 ? (
          <Text style={[styles.body, { color: colors.text }]}>
            Earn {d.program.rewardSc} SC for every friend who signs up with your code and makes their first purchase.
          </Text>
        ) : (
          <Text style={[styles.body, { color: colors.textMuted }]}>The referral program is paused right now. Check back soon.</Text>
        )}

        <Text style={[styles.label, { color: colors.textMuted }]}>Your referral code</Text>
        <Text selectable style={[styles.code, { color: colors.text }]}>{d.code}</Text>

        <Button title="Share my code" icon={Share2} onPress={share} />
      </Card>

      <Card style={{ marginTop: spacing.md, flexDirection: "row", justifyContent: "space-between" }}>
        <Stat label="Signed up" value={d.stats.referredCount} colors={colors} />
        <Stat label="Rewarded" value={d.stats.rewardedCount} colors={colors} />
        <Stat label="SC earned" value={d.stats.totalEarnedSc} colors={colors} />
      </Card>
    </Screen>
  );
}

function Stat({ label, value, colors }: { label: string; value: number; colors: { text: string; textMuted: string } }) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
      <Text style={{ color: colors.text, fontSize: fontSize.title, fontWeight: "800" }}>{value}</Text>
      <Text style={{ color: colors.textMuted, fontSize: fontSize.caption }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  balance: { borderRadius: 20, padding: spacing.lg, marginTop: spacing.md, gap: spacing.xxs },
  balanceLabel: { fontSize: fontSize.caption, opacity: 0.85 },
  balanceValue: { fontSize: fontSize.display, fontWeight: "800", letterSpacing: -0.5 },
  balanceNote: { fontSize: fontSize.caption, opacity: 0.85, marginTop: spacing.xxs },
  heading: { fontSize: fontSize.subtitle, fontWeight: "800" },
  body: { fontSize: fontSize.body, lineHeight: 21 },
  label: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.3, textTransform: "uppercase", marginTop: spacing.xs },
  code: { fontSize: 26, fontWeight: "800", letterSpacing: 3 },
});
