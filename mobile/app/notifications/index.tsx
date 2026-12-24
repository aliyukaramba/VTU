import { RefreshControl, FlatList, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Bell, CheckCheck } from "lucide-react-native";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { SkeletonCard } from "@/components/Skeleton";
import { Button } from "@/components/Button";
import { useMarkAllRead, useNotifications } from "@/query/hooks";
import { formatDateTime } from "@/utils/format";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import type { NotificationRow } from "@/types/api";
import { useToast } from "@/components/Toast";
import { toApiError } from "@/api/errors";

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const query = useNotifications();
  const markAll = useMarkAllRead();
  const rows = query.data ?? [];
  const unreadCount = rows.filter((r) => !r.readAt).length;

  const onMarkAll = () =>
    markAll.mutate(undefined, {
      onError: (err) => toast.show(toApiError(err).message, "error"),
    });

  if (query.isLoading) return <View style={{ padding: spacing.md }}><SkeletonCard lines={4} /><SkeletonCard lines={4} /></View>;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} title="Couldn't load notifications" />;

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      {unreadCount > 0 ? (
        <View style={styles.bar}>
          <Text style={[styles.barText, { color: colors.textMuted }]}>{unreadCount} unread</Text>
          <Button title="Mark all read" icon={CheckCheck} variant="ghost" fullWidth={false} onPress={onMarkAll} loading={markAll.isPending} />
        </View>
      ) : null}
      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => { void query.refetch(); }} tintColor={colors.primary} />}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListEmptyComponent={<EmptyState icon={Bell} title="No notifications" message="Updates about your purchases, wallet and account will appear here." />}
        renderItem={({ item }: { item: NotificationRow }) => <Item row={item} />}
      />
    </View>
  );
}

function Item({ row }: { row: NotificationRow }) {
  const { colors } = useTheme();
  const unread = !row.readAt;
  return (
    <Pressable accessibilityRole="text" accessibilityLabel={`${row.title}. ${row.body}`} style={[styles.item, { backgroundColor: colors.surface }]}>
      <View style={[styles.dot, { backgroundColor: unread ? colors.accent : "transparent" }]} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: colors.text }]}>{row.title}</Text>
        <Text style={[styles.body, { color: colors.textMuted, marginTop: spacing.xxs }]}>{row.body}</Text>
        <Text style={[styles.time, { color: colors.textMuted }]}>{formatDateTime(row.createdAt)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  barText: { fontSize: fontSize.caption, fontWeight: "600" },
  list: { padding: spacing.md, paddingBottom: spacing.xxl },
  item: { flexDirection: "row", gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
  title: { fontSize: fontSize.body, fontWeight: "700" },
  body: { fontSize: fontSize.body, lineHeight: 20 },
  time: { fontSize: fontSize.caption, marginTop: spacing.xxs },
});
