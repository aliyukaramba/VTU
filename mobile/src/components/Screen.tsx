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
} & Pick<ScrollViewProps, "contentContainerStyle">;

/** Standard page wrapper: safe areas, theme background, optional pull-to-refresh. */
export function Screen({ children, scroll = true, refreshing, onRefresh, padded = true, contentContainerStyle }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const content = [styles.content, padded && styles.padded, { paddingBottom: insets.bottom + spacing.xl }, contentContainerStyle];

  if (!scroll) {
    return (
      <SafeAreaView edges={["bottom"]} style={[styles.flex, { backgroundColor: colors.background }]}>
        <View style={[styles.flex, padded && styles.padded]}>{children}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["bottom"]} style={[styles.flex, { backgroundColor: colors.background }]}>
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  padded: { paddingHorizontal: 16 },
});
