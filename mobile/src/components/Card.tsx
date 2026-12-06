import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { useTheme, radius, spacing } from "@/theme";

type Props = { children: ReactNode; onPress?: () => void; style?: ViewStyle; accessibilityLabel?: string };

export function Card({ children, onPress, style, accessibilityLabel }: Props) {
  const { colors, isDark } = useTheme();
  const body = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border, shadowOpacity: isDark ? 0 : 0.06 }, style];
  if (!onPress) return <View style={body}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [body, { opacity: pressed ? 0.9 : 1 }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    shadowColor: "#0B2A52",
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 2,
  },
});
