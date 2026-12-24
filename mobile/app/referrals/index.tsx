import { useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import * as Clipboard from "expo-clipboard";
import { Copy, Check, Share2 } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { GradientHeader } from "@/components/GradientHeader";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { useReferrals } from "@/query/hooks";
import { env } from "@/config/env";
import { useTheme, spacing, radius, fontSize } from "@/theme";

export default function ReferralsScreen() {
  const { colors } = useTheme();
  const q = useReferrals();
  const [copied, setCopied] = useState(false);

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
  const programOn = d.program.enabled && d.program.rewardSc > 0;
  const copy = async () => {
    try {
      await Clipboard.setStringAsync(d.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable: the code stays selectable on screen.
    }
  };
  const signupLink = `${env.apiBaseUrl}/signup?ref=${d.code}`;
  const share = () =>
    Share.share({
      message: `Join SC Data with my referral code ${d.code} and get started here: ${signupLink}`,
      url: signupLink,
    }).catch(() => {});

  return (
    <Screen>
      <GradientHeader>
        <Text style={styles.heroLabel}>SC balance</Text>
        <Text style={styles.heroValue}>{d.sc.balanceSc} SC</Text>
        <Text style={styles.heroNote}>1 SC = ₦1. Spend it on airtime and data.</Text>
        {d.sc.isFrozen ? (
          <View style={styles.frozenPill}>
            <Text style={styles.frozenText}>SC spending is paused on your account</Text>
          </View>
        ) : null}
      </GradientHeader>

      <Text style={[styles.section, { color: colors.textMuted }]}>How it works</Text>
      <Card style={styles.stepsCard}>
        <Step n={1} title="Share your code" body="Send it to friends. They enter it when they sign up." colors={colors} />
        <Step n={2} title="They make a first purchase" body="Any airtime or data purchase counts." colors={colors} />
        <Step
          n={3}
          title="You earn SC"
          body={programOn ? `${d.program.rewardSc} SC is added to your balance.` : "The referral program is paused right now."}
          colors={colors}
          last
        />
      </Card>

      <Text style={[styles.section, { color: colors.textMuted }]}>Your code</Text>
      <Card style={styles.codeCard}>
        <Text selectable style={[styles.code, { color: colors.text }]}>{d.code}</Text>
        <View style={styles.actions}>
          <Button
            title={copied ? "Copied" : "Copy code"}
            icon={copied ? Check : Copy}
            variant="secondary"
            onPress={copy}
            style={styles.actionButton}
          />
          <Button title="Share" icon={Share2} onPress={share} style={styles.actionButton} />
        </View>
      </Card>

      <Text style={[styles.section, { color: colors.textMuted }]}>Your referrals</Text>
      <Card style={[styles.statsCard, { borderColor: colors.border }]}>
        <Stat label="Signed up" value={d.stats.referredCount} colors={colors} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Stat label="Rewarded" value={d.stats.rewardedCount} colors={colors} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Stat label="SC earned" value={d.stats.totalEarnedSc} colors={colors} />
      </Card>
    </Screen>
  );
}

type Colors = ReturnType<typeof useTheme>["colors"];

function Step({ n, title, body, colors, last }: { n: number; title: string; body: string; colors: Colors; last?: boolean }) {
  return (
    <View style={[styles.step, !last && styles.stepGap]}>
      <View style={[styles.stepNum, { backgroundColor: colors.accentSoft }]}>
        <Text style={[styles.stepNumText, { color: colors.accent }]}>{n}</Text>
      </View>
      <View style={styles.stepText}>
        <Text style={[styles.stepTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.stepBody, { color: colors.textMuted }]}>{body}</Text>
      </View>
    </View>
  );
}

function Stat({ label, value, colors }: { label: string; value: number; colors: Colors }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroLabel: { color: "rgba(255,255,255,0.8)", fontSize: fontSize.caption, fontWeight: "600" },
  heroValue: { color: "#FFFFFF", fontSize: fontSize.display, fontWeight: "700", letterSpacing: -0.5, marginTop: spacing.xxs },
  heroNote: { color: "rgba(255,255,255,0.8)", fontSize: fontSize.caption, marginTop: spacing.xxs },
  frozenPill: {
    alignSelf: "flex-start",
    marginTop: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  frozenText: { color: "#FFFFFF", fontSize: fontSize.caption, fontWeight: "700" },

  section: {
    fontSize: fontSize.caption,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },

  stepsCard: { gap: 0, padding: spacing.md },
  step: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  stepGap: { marginBottom: spacing.lg },
  stepNum: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  stepNumText: { fontSize: fontSize.caption, fontWeight: "800" },
  stepText: { flex: 1, gap: spacing.xxs },
  stepTitle: { fontSize: fontSize.body, fontWeight: "600" },
  stepBody: { fontSize: fontSize.caption, lineHeight: 18 },

  codeCard: { gap: spacing.md, padding: spacing.md, alignItems: "center" },
  actions: { flexDirection: "row", gap: spacing.sm, alignSelf: "stretch" },
  actionButton: { flex: 1 },
  code: { fontSize: 30, fontWeight: "700", letterSpacing: 4 },

  statsCard: { flexDirection: "row", alignItems: "center", padding: spacing.md, borderWidth: StyleSheet.hairlineWidth },
  stat: { flex: 1, alignItems: "center", gap: spacing.xxs },
  statValue: { fontSize: fontSize.title, fontWeight: "700" },
  statLabel: { fontSize: fontSize.caption },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: "stretch" },
});
