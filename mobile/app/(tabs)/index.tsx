import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Bell, Phone, Wifi, Zap, Tv, Wallet, ShieldCheck, ChevronRight, Inbox } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { GradientHeader } from "@/components/GradientHeader";
import { Card } from "@/components/Card";
import { ServiceTile } from "@/components/ServiceTile";
import { TransactionRow } from "@/components/TransactionRow";
import { Skeleton, SkeletonCard } from "@/components/Skeleton";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Button } from "@/components/Button";
import { useMe, useTransactions, useUnreadCount } from "@/query/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/query/keys";
import { formatKobo } from "@/utils/money";
import { initials } from "@/utils/format";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import { useAuthStore } from "@/store/auth.store";

/** Signed-in home. Its data hooks only mount when there is a session, so no request goes out while signed out. */
function SignedInHome() {
  const { colors } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();
  const recent = useTransactions({ limit: 5 });
  const unread = useUnreadCount();
  const [refreshing, setRefreshing] = useState(false);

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
  const txns = recent.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh} topInset>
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
        <View accessibilityLabel="Your initials" style={[styles.avatar, { backgroundColor: colors.primary }]}>
          <Text style={styles.avatarText}>{initials(profile?.firstName, profile?.lastName, "VT")}</Text>
        </View>
      </View>

      {account && !account.emailVerified ? (
        <Card onPress={() => router.push("/profile/verify")} style={{ marginTop: spacing.md, flexDirection: "row", alignItems: "center", gap: spacing.sm }} accessibilityLabel="Verify your email">
          <ShieldCheck size={20} color={colors.warning} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Verify your email</Text>
            <Text style={[styles.cardSub, { color: colors.textMuted }]}>It takes a minute and keeps your account secure.</Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </Card>
      ) : null}

      <View style={{ height: spacing.md }} />
      {me.isLoading ? (
        <Skeleton height={150} style={{ borderRadius: radius.lg }} />
      ) : me.isError ? (
        <ErrorState error={me.error} onRetry={() => me.refetch()} title="Couldn't load your balance" />
      ) : (
        <GradientHeader>
          <Text style={styles.balanceLabel}>Wallet balance</Text>
          <Text style={styles.balance} accessibilityLabel={`Wallet balance ${wallet ? formatKobo(wallet.balanceKobo) : "unavailable"}`}>
            {wallet ? formatKobo(wallet.balanceKobo) : "—"}
          </Text>
          {wallet && wallet.reservedKobo > 0 ? (
            <Text style={styles.reserved}>{formatKobo(wallet.reservedKobo)} held for pending services</Text>
          ) : null}
          {wallet?.isFrozen ? <Text style={styles.reserved}>Your wallet is restricted. Contact support.</Text> : null}
          <Button title="Fund wallet" icon={Wallet} variant="secondary" fullWidth={false} onPress={() => router.push("/wallet")} style={styles.fundBtn} />
        </GradientHeader>
      )}

      <Text style={[styles.section, { color: colors.text }]}>Quick services</Text>
      <View style={styles.grid}>
        <ServiceTile label="Airtime" icon={Phone} onPress={() => router.push("/airtime")} />
        <ServiceTile label="Data" icon={Wifi} onPress={() => router.push("/data")} tone="success" />
      </View>
      <View style={[styles.grid, { marginTop: spacing.sm }]}>
        <ServiceTile label="Electricity" icon={Zap} onPress={() => router.push("/electricity")} tone="warning" />
        <ServiceTile label="Cable TV" icon={Tv} onPress={() => router.push("/cable-tv")} />
      </View>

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
            <TransactionRow key={t.id} txn={t} onPress={() => router.push(`/transactions/${t.id}`)} />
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
    <Screen topInset>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.greet, { color: colors.textMuted }]}>{greeting()}</Text>
          <Text style={[styles.name, { color: colors.text }]}>Welcome to VTU</Text>
        </View>
      </View>

      <View style={{ height: spacing.md }} />
      <GradientHeader>
        <Text style={styles.balanceLabel}>Sign in to see your wallet</Text>
        <Text style={styles.reserved}>Buy airtime, data, electricity and cable TV in a few taps.</Text>
        <Button title="Sign in" variant="secondary" fullWidth={false} onPress={() => router.push("/(auth)/login")} style={styles.fundBtn} />
      </GradientHeader>

      <Text style={[styles.section, { color: colors.text }]}>Quick services</Text>
      <View style={styles.grid}>
        <ServiceTile label="Airtime" icon={Phone} onPress={() => router.push("/airtime")} />
        <ServiceTile label="Data" icon={Wifi} onPress={() => router.push("/data")} tone="success" />
      </View>
      <View style={[styles.grid, { marginTop: spacing.sm }]}>
        <ServiceTile label="Electricity" icon={Zap} onPress={() => router.push("/electricity")} tone="warning" />
        <ServiceTile label="Cable TV" icon={Tv} onPress={() => router.push("/cable-tv")} />
      </View>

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
  topBar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  greet: { fontSize: fontSize.body },
  name: { fontSize: fontSize.display, fontWeight: "700", letterSpacing: 0.4 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 4, right: 4, minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  badgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#FFFFFF", fontWeight: "800" },
  cardTitle: { fontSize: fontSize.body, fontWeight: "700" },
  cardSub: { fontSize: fontSize.caption, marginTop: 2 },
  balanceLabel: { color: "rgba(255,255,255,0.7)", fontSize: fontSize.caption, fontWeight: "600", letterSpacing: 1, textTransform: "uppercase" },
  balance: { color: "#FFFFFF", fontSize: 32, fontWeight: "500", letterSpacing: -0.5, marginTop: spacing.xs, fontVariant: ["tabular-nums"] },
  reserved: { color: "rgba(255,255,255,0.85)", fontSize: fontSize.caption, marginTop: spacing.xxs },
  fundBtn: { marginTop: spacing.md, alignSelf: "flex-start" },
  section: { fontSize: fontSize.title, fontWeight: "700", marginTop: spacing.xl, marginBottom: spacing.sm },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.xl, marginBottom: spacing.sm },
  link: { fontSize: fontSize.body, fontWeight: "700" },
  grid: { flexDirection: "row", gap: spacing.sm },
});
