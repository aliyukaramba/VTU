import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { UserRound, KeyRound, Lock, ShieldCheck, Bell, LogOut, ChevronRight, Info, Gift, Smartphone } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { GradientHeader } from "@/components/GradientHeader";
import { Skeleton } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { useMe } from "@/query/hooks";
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
          // Server tokens are stateless, so signing out means forgetting the token on this device.
          qc.clear();
          await signOut();
        },
      },
    ]);

  const account = me.data?.account;
  const profile = me.data?.profile;

  return (
    <Screen refreshing={me.isRefetching} onRefresh={() => me.refetch()} topInset>
      <Text style={[styles.title, { color: colors.text }]}>Profile</Text>

      {me.isLoading ? (
        <Skeleton height={96} style={{ borderRadius: radius.lg, marginTop: spacing.md }} />
      ) : me.isError ? (
        <ErrorState error={me.error} onRetry={() => me.refetch()} title="Couldn't load your profile" />
      ) : (
        <GradientHeader>
          <View style={styles.summary}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(profile?.firstName, profile?.lastName, "VT")}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                {profile ? `${profile.firstName} ${profile.lastName}` : "Your account"}
              </Text>
              <Text style={styles.subLight} numberOfLines={1}>{account?.email}</Text>
              <Text style={[styles.subLight, { fontWeight: "700" }]}>{account?.emailVerified ? "Email verified" : "Email not verified"}</Text>
            </View>
          </View>
        </GradientHeader>
      )}

      <Text style={[styles.section, { color: colors.textMuted }]}>Account</Text>
      <Row icon={UserRound} label="Edit profile" onPress={() => router.push("/profile/edit")} />
      <Row icon={ShieldCheck} label="Verify account" onPress={() => router.push("/profile/verify")} />
      <Row icon={Lock} label="Change password" onPress={() => router.push("/profile/password")} />
      <Row icon={KeyRound} label={account?.hasTransactionPin ? "Change transaction PIN" : "Set transaction PIN"} onPress={() => router.push("/profile/pin")} />

      <Text style={[styles.section, { color: colors.textMuted }]}>Activity</Text>
      <Row icon={Bell} label="Notifications" onPress={() => router.push("/notifications")} />
      <Row icon={Smartphone} label="Two-factor sign-in" detail={account ? (account.twoFactorEnabled ? "On" : "Off") : undefined} />

      <Text style={[styles.section, { color: colors.textMuted }]}>About</Text>
      <Row icon={Info} label="App version" detail={Constants.expoConfig?.version ?? "1.0.0"} />

      <Pressable accessibilityRole="button" onPress={confirmSignOut} style={[styles.signOut, { borderColor: colors.danger }]}>
        <LogOut size={18} color={colors.danger} />
        <Text style={[styles.signOutText, { color: colors.danger }]}>Sign out</Text>
      </Pressable>
    </Screen>
  );
}

function Row({ icon: Icon, label, detail, onPress }: { icon: typeof Gift; label: string; detail?: string; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed && onPress ? 0.9 : 1 }]}
    >
      <Icon size={18} color={colors.primary} />
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
      {detail ? <Text style={[styles.rowDetail, { color: colors.textMuted }]}>{detail}</Text> : null}
      {onPress ? <ChevronRight size={18} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: "700", letterSpacing: -0.3, marginTop: spacing.md, marginBottom: spacing.md },
  summary: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.18)" },
  avatarText: { color: "#FFFFFF", fontWeight: "800", fontSize: fontSize.subtitle },
  name: { fontSize: fontSize.subtitle, fontWeight: "700", color: "#FFFFFF" },
  subLight: { fontSize: fontSize.caption, marginTop: 2, color: "rgba(255,255,255,0.8)" },
  sub: { fontSize: fontSize.caption, marginTop: 2 },
  section: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.5, textTransform: "uppercase", marginTop: spacing.xl, marginBottom: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, marginBottom: spacing.xs, minHeight: 52 },
  rowLabel: { flex: 1, fontSize: fontSize.body, fontWeight: "600" },
  rowDetail: { fontSize: fontSize.body },
  signOut: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, minHeight: 52, borderRadius: radius.md, borderWidth: 1, marginTop: spacing.xl },
  signOutText: { fontSize: fontSize.subtitle, fontWeight: "700" },
});
