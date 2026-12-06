import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { useTheme, radius, spacing } from "@/theme";

type Props = { children: ReactNode; onPress?: () => void; style?: ViewStyle; accessibilityLabel?: string };

export function Card({ children, onPress, style, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const body = [styles.card, { backgroundColor: colors.surface }, style];
  if (!onPress) return <View style={body}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [body, { opacity: pressed ? 0.9 : 1 }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    padding: spacing.md,
  },
});
