import type { ReactNode } from "react";
import { ScrollView, View, type ScrollViewProps, RefreshControl, StyleSheet } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, spacing } from "@/theme";

type Props = {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboardAware?: boolean;
  padded?: boolean;
  /** Set when there is no navigation header above this screen (for example, tab screens), so content clears the notch. */
  topInset?: boolean;
} & Pick<ScrollViewProps, "contentContainerStyle">;

/** Standard page wrapper: safe areas, theme background, optional pull-to-refresh. */
export function Screen({ children, scroll = true, refreshing, onRefresh, padded = true, contentContainerStyle, topInset = false }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const edges = topInset ? (["top", "bottom"] as const) : (["bottom"] as const);
  const content = [styles.content, padded && styles.padded, { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE }, contentContainerStyle];

  if (!scroll) {
    return (
      <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: colors.background }]}>
        <View style={[styles.flex, padded && styles.padded]}>{children}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined
        }
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Space under the content so it clears the floating tab bar (the capsule bar plus its bottom inset). */
export const TAB_BAR_CLEARANCE = 110;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  padded: { paddingHorizontal: spacing.md },
});
