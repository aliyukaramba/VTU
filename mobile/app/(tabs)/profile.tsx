import { useState, type ReactNode } from "react";
import { Alert, Linking, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useRouter, type Href } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, QrCode, Settings, UserRound, KeyRound, Fingerprint, Lock, ShieldCheck, Bell, LogOut, ChevronRight, Info, Smartphone, LifeBuoy, Trash2, RotateCcw, FileText, type LucideIcon } from "lucide-react-native";
import { LEGAL_URLS } from "@/config/legal";
import { Screen } from "@/components/Screen";
import { Skeleton } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { TINT_COLORS, tintBackground, type Tint } from "@/components/ServiceTile";
import { useMe, useReferrals } from "@/query/hooks";
import { useQuery } from "@tanstack/react-query";
import { merchantApi } from "@/api/merchant.api";
import { queryKeys } from "@/query/keys";
import { accountApi } from "@/api/account.api";
import { toApiError } from "@/api/errors";
import { unregisterPush } from "@/notifications/push";
import { useAuthStore } from "@/store/auth.store";
import { initials } from "@/utils/format";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import Constants from "expo-constants";

type Tab = "account" | "security" | "activity" | "about";

/** label sits under the tab icon; title heads the group of rows. */
const TABS: { key: Tab; label: string; title: string; icon: LucideIcon }[] = [
  { key: "account", label: "Account", title: "Personal details", icon: UserRound },
  { key: "security", label: "Security", title: "Sign-in & security", icon: ShieldCheck },
  { key: "activity", label: "Support", title: "Notifications & support", icon: LifeBuoy },
  { key: "about", label: "About", title: "App info", icon: Info },
];

export default function ProfileScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();
  const referrals = useReferrals();
  const merchant = useQuery({ queryKey: ["merchant"], queryFn: () => merchantApi.me(), staleTime: 5 * 60_000 });
  const isMerchant = merchant.data?.data?.status === "APPROVED";
  const signOut = useAuthStore((s) => s.signOut);
  const [tab, setTab] = useState<Tab>("account");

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
  const fullName = profile ? `${profile.firstName} ${profile.lastName}` : "Your account";

  const scheduledAt = account?.deletionScheduledAt ?? null;
  const onCancelDeletion = async () => {
    try {
      await accountApi.cancelDeletion();
      await qc.invalidateQueries({ queryKey: queryKeys.me });
      Alert.alert("Deletion cancelled", "Your account will stay active.");
    } catch (err) {
      Alert.alert("Couldn't cancel", toApiError(err).message);
    }
  };

  const rows = buildRows(tab, account, scheduledAt, onCancelDeletion, router);

  return (
    <Screen refreshing={me.isRefetching} onRefresh={() => me.refetch()} topInset floatingTabBar>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Share your referral code" onPress={() => router.push("/referrals")} style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <QrCode size={20} color={colors.primary} />
        </Pressable>
        <Text style={[styles.topTitle, { color: colors.text }]} numberOfLines={1}>
          {fullName}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit profile" onPress={() => router.push("/profile/edit")} style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Settings size={20} color={colors.text} />
        </Pressable>
      </View>

      {me.isLoading ? (
        <Skeleton height={220} style={{ borderRadius: radius.lg }} />
      ) : me.isError ? (
        <ErrorState error={me.error} onRetry={() => me.refetch()} title="Couldn't load your profile" />
      ) : (
        <>
          <View style={styles.hero}>
            <View style={[styles.avatar, { backgroundColor: colors.surface, borderColor: colors.surface }]}>
              <Text style={[styles.avatarText, { color: colors.primary }]}>{initials(profile?.firstName, profile?.lastName, "VT")}</Text>
            </View>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
              {fullName}
            </Text>
            {isMerchant ? (
              <View style={[styles.pill, { backgroundColor: colors.successSoft }]}>
                <BadgeCheck size={14} color={colors.success} />
                <Text style={[styles.pillText, { color: colors.success }]}>Approved merchant</Text>
              </View>
            ) : null}
            <View style={[styles.pill, { backgroundColor: colors.surfaceStrong }]}>
              <View style={[styles.dot, { backgroundColor: verified ? colors.success : colors.warning }]} />
              <Text style={[styles.pillText, { color: colors.textMuted }]}>{verified ? "Email verified" : "Email not verified"}</Text>
            </View>
          </View>

          <View style={[styles.stats, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Stat label="Transactions" value={me.data?.stats ? String(me.data.stats.transactionCount) : "—"} colors={colors} />
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <Stat label="SC" value={referrals.data ? String(referrals.data.sc.balanceSc) : "—"} colors={colors} />
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <Stat label="Referrals" value={referrals.data ? String(referrals.data.stats.referredCount) : "—"} colors={colors} />
          </View>

          <View style={styles.tabs}>
            {TABS.map((t) => {
              const active = t.key === tab;
              const Icon = t.icon;
              return (
                <Pressable
                  key={t.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={t.label}
                  onPress={() => setTab(t.key)}
                  style={styles.tab}
                >
                  <Icon size={22} color={active ? colors.primary : colors.textMuted} />
                  <Text style={[styles.tabLabel, { color: active ? colors.primary : colors.textMuted }]}>{t.label}</Text>
                  <View style={[styles.tabLine, { backgroundColor: active ? colors.primary : "transparent" }]} />
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.section, { color: colors.textMuted }]}>{TABS.find((t) => t.key === tab)?.title}</Text>
          <View style={[styles.group, { backgroundColor: colors.surface }]}>
            {rows.map((r, i) => (
              <Row key={r.label} {...r} last={i === rows.length - 1} />
            ))}
          </View>
        </>
      )}

      <Pressable accessibilityRole="button" onPress={confirmSignOut} style={({ pressed }) => [styles.signOut, { backgroundColor: colors.dangerSoft, opacity: pressed ? 0.85 : 1 }]}>
        <LogOut size={18} color={colors.danger} />
        <Text style={[styles.signOutText, { color: colors.danger }]}>Sign out</Text>
      </Pressable>
    </Screen>
  );
}

type RowProps = { icon: LucideIcon; tint: Tint; label: string; detail?: string; onPress?: () => void; last?: boolean };

function buildRows(
  tab: Tab,
  account: { hasTransactionPin: boolean; twoFactorEnabled: boolean } | undefined,
  scheduledAt: string | null,
  onCancelDeletion: () => void,
  router: ReturnType<typeof useRouter>
): RowProps[] {
  const go = (href: string) => () => router.push(href as Href);
  switch (tab) {
    case "account":
      return [
        { icon: UserRound, tint: "blue", label: "Edit profile", onPress: go("/profile/edit") },
        { icon: ShieldCheck, tint: "mint", label: "Verify account", onPress: go("/profile/verify") },
        scheduledAt
          ? {
              icon: RotateCcw,
              tint: "amber",
              label: "Cancel account deletion",
              detail: `Deletes ${new Date(scheduledAt).toLocaleDateString("en-NG", { dateStyle: "medium" })}`,
              onPress: onCancelDeletion,
            }
          : { icon: Trash2, tint: "rose", label: "Delete account", onPress: go("/profile/delete") },
      ];
    case "security":
      return [
        { icon: Lock, tint: "violet", label: "Change password", onPress: go("/profile/password") },
        { icon: KeyRound, tint: "amber", label: account?.hasTransactionPin ? "Change transaction PIN" : "Set transaction PIN", onPress: go("/profile/pin") },
        { icon: Fingerprint, tint: "mint", label: "Face ID & fingerprint", onPress: go("/profile/biometrics") },
        { icon: Smartphone, tint: "sky", label: "Two-factor sign-in", detail: account ? (account.twoFactorEnabled ? "On" : "Off") : undefined },
      ];
    case "activity":
      return [
        { icon: Bell, tint: "rose", label: "Notifications", onPress: go("/notifications") },
        { icon: LifeBuoy, tint: "rose", label: "Help & support", onPress: go("/support") },
      ];
    case "about":
      return [
        { icon: ShieldCheck, tint: "mint", label: "Privacy policy", onPress: () => Linking.openURL(LEGAL_URLS.privacy).catch(() => {}) },
        { icon: FileText, tint: "violet", label: "Terms of use", onPress: () => Linking.openURL(LEGAL_URLS.terms).catch(() => {}) },
        { icon: Info, tint: "blue", label: "App version", detail: Constants.expoConfig?.version ?? "1.0.0" },
      ];
  }
}

function Stat({ label, value, colors }: { label: string; value: string; colors: ReturnType<typeof useTheme>["colors"] }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

function Row({ icon: Icon, tint, label, detail, onPress, last }: RowProps) {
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
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm, marginTop: spacing.md },
  topTitle: { flex: 1, textAlign: "center", fontSize: fontSize.subtitle, fontWeight: "700" },
  iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },

  hero: { alignItems: "center", marginTop: spacing.lg, gap: spacing.xs },
  avatar: { width: 112, height: 112, borderRadius: 56, alignItems: "center", justifyContent: "center", borderWidth: 4 },
  avatarText: { fontSize: 40, fontWeight: "800" },
  name: { fontSize: fontSize.title, fontWeight: "800", marginTop: spacing.xs },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radius.pill },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { fontSize: fontSize.caption, fontWeight: "600" },

  stats: { flexDirection: "row", alignItems: "center", borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, marginTop: spacing.lg, paddingVertical: spacing.md },
  stat: { flex: 1, alignItems: "center", gap: spacing.xxs, paddingHorizontal: spacing.xs },
  statValue: { fontSize: fontSize.subtitle, fontWeight: "800" },
  statLabel: { fontSize: fontSize.caption },
  statDivider: { width: StyleSheet.hairlineWidth, height: 32 },

  tabs: { flexDirection: "row", marginTop: spacing.lg },
  tab: { flex: 1, alignItems: "center", gap: spacing.xs, paddingVertical: spacing.xs },
  tabLabel: { fontSize: fontSize.caption, fontWeight: "700" },
  tabLine: { width: 56, height: 3, borderRadius: 2 },

  section: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.5, textTransform: "uppercase", marginTop: spacing.lg, marginLeft: spacing.xxs },

  group: { borderRadius: radius.lg, overflow: "hidden", marginTop: spacing.xs },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 56 },
  iconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  rowLabel: { flex: 1, fontSize: fontSize.body, fontWeight: "600" },
  rowDetail: { fontSize: fontSize.body },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md + 34 + spacing.sm },

  signOut: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, minHeight: 52, borderRadius: radius.lg, marginTop: spacing.xl },
  signOutText: { fontSize: fontSize.subtitle, fontWeight: "700" },
});
