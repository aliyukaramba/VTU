import type { ReactNode } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { UserRound, KeyRound, Fingerprint, Lock, ShieldCheck, Bell, LogOut, ChevronRight, Info, Smartphone, LifeBuoy, type LucideIcon } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { GradientHeader } from "@/components/GradientHeader";
import { Skeleton } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { TINT_COLORS, tintBackground, type Tint } from "@/components/ServiceTile";
import { useMe } from "@/query/hooks";
import { unregisterPush } from "@/notifications/push";
import { useAuthStore } from "@/store/auth.store";
import { initials } from "@/utils/format";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import Constants from "expo-constants";

export default function ProfileScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();
  const signOut = useAuthStore((s) => s.signOut);

  const confirmSignOut = () =>
    Alert.alert("Sign out?", "You'll need your password to sign in again on this device.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          // Remove this device from push first, while the bearer token still works.
          await unregisterPush();
          // Server tokens are stateless, so signing out means forgetting the token on this device.
          qc.clear();
          await signOut();
        },
      },
    ]);

  const account = me.data?.account;
  const profile = me.data?.profile;
  const verified = !!account?.emailVerified;

  return (
    <Screen refreshing={me.isRefetching} onRefresh={() => me.refetch()} topInset>
      <Text style={[styles.title, { color: colors.text }]}>Profile</Text>

      {me.isLoading ? (
        <Skeleton height={120} style={{ borderRadius: radius.lg }} />
      ) : me.isError ? (
        <ErrorState error={me.error} onRetry={() => me.refetch()} title="Couldn't load your profile" />
      ) : (
        <GradientHeader>
          <View style={styles.summary}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(profile?.firstName, profile?.lastName, "VT")}</Text>
            </View>
            <View style={styles.summaryText}>
              <Text style={styles.name} numberOfLines={1}>
                {profile ? `${profile.firstName} ${profile.lastName}` : "Your account"}
              </Text>
              <Text style={styles.email} numberOfLines={1}>{account?.email}</Text>
              <View style={styles.pill}>
                <View style={[styles.dot, { backgroundColor: verified ? "#34C759" : "#FFB020" }]} />
                <Text style={styles.pillText}>{verified ? "Email verified" : "Email not verified"}</Text>
              </View>
            </View>
          </View>
        </GradientHeader>
      )}

      <Section title="Account" colors={colors}>
        <Row icon={UserRound} tint="blue" label="Edit profile" onPress={() => router.push("/profile/edit")} />
        <Row icon={ShieldCheck} tint="mint" label="Verify account" onPress={() => router.push("/profile/verify")} />
        <Row icon={Lock} tint="violet" label="Change password" onPress={() => router.push("/profile/password")} />
        <Row icon={KeyRound} tint="amber" label={account?.hasTransactionPin ? "Change transaction PIN" : "Set transaction PIN"} onPress={() => router.push("/profile/pin")} />
        <Row icon={Fingerprint} tint="mint" label="Face ID & fingerprint" onPress={() => router.push("/profile/biometrics")} last />
      </Section>

      <Section title="Activity" colors={colors}>
        <Row icon={Bell} tint="rose" label="Notifications" onPress={() => router.push("/notifications")} />
        <Row icon={LifeBuoy} tint="rose" label="Help & support" onPress={() => router.push("/support")} />
        <Row icon={Smartphone} tint="sky" label="Two-factor sign-in" detail={account ? (account.twoFactorEnabled ? "On" : "Off") : undefined} last />
      </Section>

      <Section title="About" colors={colors}>
        <Row icon={Info} tint="blue" label="App version" detail={Constants.expoConfig?.version ?? "1.0.0"} last />
      </Section>

      <Pressable accessibilityRole="button" onPress={confirmSignOut} style={({ pressed }) => [styles.signOut, { backgroundColor: colors.dangerSoft, opacity: pressed ? 0.85 : 1 }]}>
        <LogOut size={18} color={colors.danger} />
        <Text style={[styles.signOutText, { color: colors.danger }]}>Sign out</Text>
      </Pressable>
    </Screen>
  );
}

type Colors = ReturnType<typeof useTheme>["colors"];

function Section({ title, colors, children }: { title: string; colors: Colors; children: ReactNode }) {
  return (
    <View style={{ marginTop: spacing.lg }}>
      <Text style={[styles.section, { color: colors.textMuted }]}>{title}</Text>
      <View style={[styles.group, { backgroundColor: colors.surface }]}>{children}</View>
    </View>
  );
}

function Row({ icon: Icon, tint, label, detail, onPress, last }: { icon: LucideIcon; tint: Tint; label: string; detail?: string; onPress?: () => void; last?: boolean }) {
  const { colors } = useTheme();
  return (
    <>
      <Pressable
        accessibilityRole={onPress ? "button" : "text"}
        accessibilityLabel={detail ? `${label}, ${detail}` : label}
        onPress={onPress}
        disabled={!onPress}
        style={({ pressed }) => [styles.row, { opacity: pressed && onPress ? 0.7 : 1 }]}
      >
        <View style={[styles.iconWrap, { backgroundColor: tintBackground(tint) }]}>
          <Icon size={18} color={TINT_COLORS[tint]} />
        </View>
        <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
        {detail ? <Text style={[styles.rowDetail, { color: colors.textMuted }]}>{detail}</Text> : null}
        {onPress ? <ChevronRight size={18} color={colors.textMuted} /> : null}
      </Pressable>
      {last ? null : <View style={[styles.separator, { backgroundColor: colors.border }]} />}
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: "700", letterSpacing: -0.3, marginTop: spacing.md, marginBottom: spacing.md },
  summary: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  summaryText: { flex: 1, gap: 2 },
  avatar: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.2)", borderWidth: 2, borderColor: "rgba(255,255,255,0.35)" },
  avatarText: { color: "#FFFFFF", fontWeight: "800", fontSize: fontSize.title },
  name: { fontSize: fontSize.subtitle, fontWeight: "700", color: "#FFFFFF" },
  email: { fontSize: fontSize.caption, color: "rgba(255,255,255,0.8)" },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: spacing.xxs, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.18)" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { fontSize: fontSize.caption, fontWeight: "600", color: "#FFFFFF" },

  section: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.5, textTransform: "uppercase", marginBottom: spacing.xs, marginLeft: spacing.xxs },
  group: { borderRadius: radius.lg, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 56 },
  iconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  rowLabel: { flex: 1, fontSize: fontSize.body, fontWeight: "600" },
  rowDetail: { fontSize: fontSize.body },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md + 34 + spacing.sm },

  signOut: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, minHeight: 52, borderRadius: radius.lg, marginTop: spacing.xl },
  signOutText: { fontSize: fontSize.subtitle, fontWeight: "700" },
});
