import { StyleSheet, View, type ViewStyle } from "react-native";
import { useTheme, radius, spacing } from "@/theme";

type Props = { width?: number | `${number}%`; height?: number; style?: ViewStyle };

/** Loading placeholder shown while data loads. Static block; screens show these instead of spinners. */
export function Skeleton({ width = "100%", height = 16, style }: Props) {
  const { colors } = useTheme();
  return <View accessibilityLabel="Loading" style={[styles.base, { width, height, backgroundColor: colors.surfaceStrong }, style]} />;
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <View style={styles.card}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? "60%" : "100%"} height={14} style={{ marginBottom: spacing.sm }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.sm },
  card: { gap: spacing.xxs },
});
