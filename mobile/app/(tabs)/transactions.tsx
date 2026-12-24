import { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View, ActivityIndicator } from "react-native";
import { TextInput } from "@/components/TextInput";
import { Text } from "@/components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Search, ReceiptText, LayoutGrid, Phone, Wifi, Zap, Tv, ArrowDownLeft, Undo2, type LucideIcon } from "lucide-react-native";
import { TransactionRow } from "@/components/TransactionRow";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { SkeletonCard } from "@/components/Skeleton";
import { useTransactions } from "@/query/hooks";
import type { TransactionType } from "@/types/api";
import { useTheme, spacing, fontSize, radius } from "@/theme";

const FILTERS: { value: TransactionType | undefined; label: string; icon: LucideIcon }[] = [
  { value: undefined, label: "All", icon: LayoutGrid },
  { value: "AIRTIME", label: "Airtime", icon: Phone },
  { value: "DATA", label: "Data", icon: Wifi },
  { value: "ELECTRICITY", label: "Electricity", icon: Zap },
  { value: "CABLE", label: "Cable TV", icon: Tv },
  { value: "WALLET_FUNDING", label: "Funding", icon: ArrowDownLeft },
  { value: "REFUND", label: "Refunds", icon: Undo2 },
];

export default function TransactionsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [typeFilter, setTypeFilter] = useState<TransactionType | undefined>(undefined);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  // Search waits for a pause in typing so each keystroke isn't a server request.
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const query = useTransactions({ type: typeFilter, q: debounced || undefined, limit: 20 });
  const rows = useMemo(() => query.data?.pages.flatMap((p) => p.data) ?? [], [query.data]);

  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={[styles.titleIcon, { backgroundColor: colors.accentSoft }]}>
            <ReceiptText size={20} color={colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>History</Text>
        </View>
        <View style={[styles.searchWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Search size={18} color={colors.textMuted} />
          <TextInput
            accessibilityLabel="Search transactions"
            placeholder="Search by service or reference"
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="search"
            style={[styles.searchInput, { color: colors.text }]}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map((f) => {
            const active = typeFilter === f.value;
            const Icon = f.icon;
            const fg = active ? colors.primaryText : colors.text;
            return (
              <Pressable
                key={f.label}
                accessibilityRole="radio"
                accessibilityLabel={f.label}
                accessibilityState={{ selected: active }}
                onPress={() => setTypeFilter(f.value)}
                style={[styles.chip, { backgroundColor: active ? colors.primary : colors.surface, borderColor: active ? colors.primary : colors.border }]}
              >
                <Icon size={16} color={active ? colors.primaryText : colors.primary} />
                <Text style={{ color: fg, fontWeight: "600" }}>{f.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {query.isLoading ? (
        <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.md }}>
          <SkeletonCard lines={4} />
        </View>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} title="Couldn't load your history" />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          refreshControl={<RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={() => { void query.refetch(); }} tintColor={colors.primary} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
          }}
          ListEmptyComponent={
            <EmptyState
              icon={ReceiptText}
              title={debounced || typeFilter ? "No matching transactions" : "No transactions yet"}
              message={debounced || typeFilter ? "Try a different filter or search term." : "Completed and pending purchases will appear here."}
            />
          }
          ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={{ margin: spacing.md }} /> : undefined}
          renderItem={({ item }) => (
            // Top-ups have no receipt page yet, so their rows are not tappable.
            <TransactionRow txn={item} onPress={item.type === "WALLET_FUNDING" ? () => {} : () => router.push(`/transactions/${item.id}`)} />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: spacing.md, paddingTop: spacing.md, gap: spacing.sm },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  titleIcon: { width: 36, height: 36, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 28, fontWeight: "700", letterSpacing: -0.3 },
  searchWrap: { flexDirection: "row", alignItems: "center", gap: spacing.xs, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.sm, minHeight: 48 },
  searchInput: { flex: 1, fontSize: fontSize.body, paddingVertical: spacing.sm },
  filters: { gap: spacing.xs, paddingVertical: spacing.xxs },
  chip: { minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: spacing.xs },
  // Clears the floating tab bar (about 72pt plus the bottom safe area), as Screen does.
  list: { padding: spacing.md, paddingBottom: 120 },
});
