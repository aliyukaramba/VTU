import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme, radius, spacing } from "@/theme";

/** Brand gradient card (navy to cyan) used for the wallet balance and headers. Soft rings add depth behind the content. */
export function GradientHeader({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <View pointerEvents="none" style={[styles.ring, styles.ringLarge]} />
      <View pointerEvents="none" style={[styles.ring, styles.ringSmall]} />
      <View pointerEvents="none" style={styles.dot} />
      <View>{children}</View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: spacing.lg, overflow: "hidden" },
  ring: { position: "absolute", borderRadius: 999, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.18)" },
  ringLarge: { width: 180, height: 180, top: -70, right: -50 },
  ringSmall: { width: 96, height: 96, bottom: -40, left: -28 },
  dot: { position: "absolute", width: 10, height: 10, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.35)", top: spacing.lg, right: spacing.lg },
});
