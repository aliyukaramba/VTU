import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useRouter } from "expo-router";
import { Bell, Plus, Inbox, Eye, EyeOff, X } from "lucide-react-native";
import { useHiddenTransactions } from "@/storage/hidden-transactions";
import { useToast } from "@/components/Toast";
import { useHideBalance } from "@/storage/privacy";
import { Screen } from "@/components/Screen";
import { GradientHeader } from "@/components/GradientHeader";
import { QuickLinks } from "@/components/QuickLinks";
import { HomeSlider } from "@/components/HomeSlider";
import { SocialBanner } from "@/components/SocialBanner";
import { TransactionRow } from "@/components/TransactionRow";
import { Skeleton, SkeletonCard } from "@/components/Skeleton";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Button } from "@/components/Button";
import { useMe, useTransactions, useUnreadCount } from "@/query/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/query/keys";
import { formatKobo } from "@/utils/money";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import { CountText, Enter } from "@/components/motion";
import { useAuthStore } from "@/store/auth.store";

/** Signed-in home. Its data hooks only mount when there is a session, so no request goes out while signed out. */
function SignedInHome() {
  const { colors } = useTheme();
  const toast = useToast();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();
  const recent = useTransactions({ limit: 5 });
  const unread = useUnreadCount();
  const [refreshing, setRefreshing] = useState(false);
  const [hideBalance, toggleHideBalance] = useHideBalance();

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        qc.refetchQueries({ queryKey: queryKeys.me }),
        qc.refetchQueries({ queryKey: queryKeys.transactionsAll }),
        qc.refetchQueries({ queryKey: queryKeys.unreadCount }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [qc]);

  const account = me.data?.account;
  const profile = me.data?.profile;
  const wallet = me.data?.wallet;
  const allTxns = recent.data?.pages.flatMap((p) => p.data) ?? [];
  const [hiddenIds, hideTxn] = useHiddenTransactions(allTxns.map((t) => t.id));
  const txns = allTxns.filter((t) => !hiddenIds.has(t.id));

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh} topInset floatingTabBar>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.greet, { color: colors.textMuted }]}>{greeting()}</Text>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {profile ? `${profile.firstName}` : me.isLoading ? " " : "Welcome"}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => router.push("/notifications")} style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Bell size={20} color={colors.text} />
          {unread.data && unread.data > 0 ? (
            <View style={[styles.badge, { backgroundColor: colors.danger }]}>
              <Text style={styles.badgeText}>{unread.data > 9 ? "9+" : unread.data}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <SocialBanner />
      <View style={{ height: spacing.md }} />
      {me.isLoading ? (
        <Skeleton height={150} style={{ borderRadius: radius.lg }} />
      ) : me.isError ? (
        <ErrorState error={me.error} onRetry={() => me.refetch()} title="Couldn't load your balance" />
      ) : (
        <GradientHeader watermark="₦">
          <View style={styles.balanceRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.labelRow}>
                <Text style={styles.balanceLabel}>Available balance</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={hideBalance ? "Show balance" : "Hide balance"}
                  onPress={toggleHideBalance}
                  hitSlop={10}
                >
                  {hideBalance ? <EyeOff size={16} color="rgba(255,255,255,0.8)" /> : <Eye size={16} color="rgba(255,255,255,0.8)" />}
                </Pressable>
              </View>
              <CountText
                kobo={wallet?.balanceKobo ?? null}
                hidden={hideBalance}
                fallback="—"
                style={styles.balance}
                accessibilityLabel={hideBalance ? "Wallet balance hidden" : `Wallet balance ${wallet ? formatKobo(wallet.balanceKobo) : "unavailable"}`}
              />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Fund wallet" onPress={() => router.push("/wallet")} style={styles.fundPill}>
              <Plus size={16} color={colors.primary} />
              <Text style={[styles.fundText, { color: colors.primary }]}>Fund Wallet</Text>
            </Pressable>
          </View>
          {wallet && wallet.reservedKobo > 0 ? (
            <Text style={styles.reserved}>{formatKobo(wallet.reservedKobo)} held for pending services</Text>
          ) : null}
          {wallet?.isFrozen ? <Text style={styles.reserved}>Your wallet is restricted. Contact support.</Text> : null}
        </GradientHeader>
      )}

      <Enter index={1}>
        <Text style={[styles.section, { color: colors.text }]}>Quick services</Text>
        <QuickLinks />
      </Enter>

      <Enter index={2}>
        <HomeSlider showVerify={!!account && !account.emailVerified} />
      </Enter>

      <View style={styles.sectionRow}>
        <Text style={[styles.section, { color: colors.text }]}>Recent activity</Text>
        <Pressable accessibilityRole="link" onPress={() => router.push("/(tabs)/transactions")}>
          <Text style={[styles.link, { color: colors.primary }]}>See all</Text>
        </Pressable>
      </View>

      {recent.isLoading ? (
        <SkeletonCard lines={4} />
      ) : recent.isError ? (
        <ErrorState error={recent.error} onRetry={() => recent.refetch()} title="Couldn't load activity" />
      ) : txns.length === 0 ? (
        <EmptyState icon={Inbox} title="No transactions yet" message="Your airtime, data, bill payments and wallet funding will show up here." />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {txns.map((t) => (
            <View key={t.id} style={styles.txnRow}>
              <View style={{ flex: 1 }}>
                <TransactionRow txn={t} onPress={() => router.push(`/transactions/${t.id}`)} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Hide this transaction from home"
                hitSlop={10}
                onPress={() => {
                  hideTxn(t.id);
                  toast.show("Hidden from home. It's still in your history.");
                }}
                style={[styles.hideBtn, { backgroundColor: colors.surface }]}
              >
                <X size={16} color={colors.textMuted} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

export default function HomeScreen() {
  const status = useAuthStore((s) => s.status);
  return status === "signedIn" ? <SignedInHome /> : <GuestHome />;
}

/** Shown when nobody is signed in: the services are visible, and the wallet asks for sign-in. */
function GuestHome() {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <Screen topInset floatingTabBar>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.greet, { color: colors.textMuted }]}>{greeting()}</Text>
          <Text style={[styles.name, { color: colors.text }]}>Welcome to SC Data</Text>
        </View>
      </View>

      <View style={{ height: spacing.md }} />
      <GradientHeader>
        <Text style={styles.balanceLabel}>Sign in to see your wallet</Text>
        <Text style={styles.reserved}>Buy airtime, data, electricity and cable TV in a few taps.</Text>
        <Button title="Sign in" variant="secondary" fullWidth={false} onPress={() => router.push("/(auth)/login")} style={styles.fundBtn} />
      </GradientHeader>

      <Text style={[styles.section, { color: colors.text }]}>Quick services</Text>
      <QuickLinks />

      <Pressable accessibilityRole="link" onPress={() => router.push("/(auth)/register")} style={{ marginTop: spacing.xl, alignSelf: "center" }}>
        <Text style={[styles.link, { color: colors.primary }]}>New here? Create an account</Text>
      </Pressable>
    </Screen>
  );
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const styles = StyleSheet.create({
  txnRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  hideBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  topBar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  greet: { fontSize: fontSize.body },
  name: { fontSize: fontSize.display, fontWeight: "700", letterSpacing: 0.4 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 4, right: 4, minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  badgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#FFFFFF", fontWeight: "800" },
  balanceLabel: { color: "rgba(255,255,255,0.7)", fontSize: fontSize.caption, fontWeight: "600", letterSpacing: 1, textTransform: "uppercase" },
  balance: { color: "#FFFFFF", fontSize: 32, fontWeight: "500", letterSpacing: -0.5, marginTop: spacing.xs, fontVariant: ["tabular-nums"] },
  reserved: { color: "rgba(255,255,255,0.85)", fontSize: fontSize.caption, marginTop: spacing.xxs },
  fundBtn: { marginTop: spacing.md, alignSelf: "flex-start" },
  balanceRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  labelRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  fundPill: { flexDirection: "row", alignItems: "center", gap: spacing.xs, backgroundColor: "#FFFFFF", paddingHorizontal: spacing.sm, height: 38, borderRadius: radius.pill },
  fundText: { fontSize: 14, fontWeight: "700" },
  section: { fontSize: fontSize.title, fontWeight: "700", marginTop: spacing.xl, marginBottom: spacing.sm },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.xl, marginBottom: spacing.sm },
  link: { fontSize: fontSize.body, fontWeight: "700" },
  grid: { flexDirection: "row", gap: spacing.sm },
});
