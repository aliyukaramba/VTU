import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "@/components/Text";
import { useTheme, radius, spacing } from "@/theme";

/**
 * Brand gradient card (navy to cyan) used for the wallet balance and headers. A faint ring adds depth behind the content.
 * `watermark` draws a large faint glyph behind the content (used for the naira sign on balance cards).
 */
export function GradientHeader({ children, watermark }: { children: ReactNode; watermark?: string }) {
  const { colors } = useTheme();
  return (
    <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <View pointerEvents="none" style={[styles.ring, styles.ringLarge]} />
      {watermark ? (
        <Text pointerEvents="none" importantForAccessibility="no" accessibilityElementsHidden style={styles.watermark}>
          {watermark}
        </Text>
      ) : null}
      <View>{children}</View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: spacing.lg, overflow: "hidden" },
  ring: { position: "absolute", borderRadius: 999, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.10)" },
  ringLarge: { width: 180, height: 180, top: -70, right: -50 },
  watermark: { position: "absolute", right: 8, bottom: -48, fontSize: 220, lineHeight: 220, fontWeight: "700", color: "rgba(255,255,255,0.08)" },
});
