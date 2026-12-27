import type { ReactNode } from "react";
import { ScrollView, View, type ScrollViewProps, RefreshControl, StyleSheet } from "react-native";
import { SafeAreaView, useSafeAreaInsets, type Edge } from "react-native-safe-area-context";
import { useTheme, spacing } from "@/theme";
import { tapHaptic } from "@/components/motion";

type Props = {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboardAware?: boolean;
  padded?: boolean;
  /** Set when there is no navigation header above this screen (for example, tab screens), so content clears the notch. */
  topInset?: boolean;
  /** Set on tab screens. The tab bar floats over the content, so the content runs to the bottom edge and scrolls beneath it. */
  floatingTabBar?: boolean;
} & Pick<ScrollViewProps, "contentContainerStyle">;

/** Standard page wrapper: safe areas, theme background, optional pull-to-refresh. */
export function Screen({ children, scroll = true, refreshing, onRefresh, padded = true, contentContainerStyle, topInset = false, floatingTabBar = false }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const edges: Edge[] = floatingTabBar
    ? topInset
      ? ["top"]
      : []
    : topInset
      ? ["top", "bottom"]
      : ["bottom"];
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
          onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={() => { tapHaptic(); onRefresh(); }} tintColor={colors.primary} /> : undefined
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
