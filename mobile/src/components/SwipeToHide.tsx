import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming, Extrapolation } from "react-native-reanimated";
import { EyeOff } from "lucide-react-native";
import { Text } from "@/components/Text";
import { tapHaptic } from "@/components/motion";
import { useTheme, radius, spacing } from "@/theme";

const THRESHOLD = 110;
/** Width of the red Hide strip once fully revealed. */
const REVEAL_MAX = 110;

/**
 * Swipe a row left and a red Hide strip slides in from the right edge behind it.
 * Past the threshold the row slides out and onHide is called; otherwise it springs back.
 * Vertical scrolling is left alone.
 */
export function SwipeToHide({ onHide, children, label = "Hide" }: { onHide: () => void; children: ReactNode; label?: string }) {
  const { colors } = useTheme();
  const x = useSharedValue(0);

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      x.value = Math.max(-REVEAL_MAX, Math.min(0, e.translationX));
    })
    .onEnd(() => {
      if (x.value < -THRESHOLD) {
        x.value = withTiming(-500, { duration: 200 }, (finished) => {
          if (finished) runOnJS(onHide)();
        });
        runOnJS(tapHaptic)();
      } else {
        x.value = withSpring(0, { damping: 18, stiffness: 260 });
      }
    });

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  // The strip is exactly as wide as the row has been pulled, so it looks like it slides in from the right.
  const stripStyle = useAnimatedStyle(() => ({ width: Math.min(-x.value, REVEAL_MAX) }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-REVEAL_MAX * 0.4, -REVEAL_MAX * 0.8], [0, 1], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.strip, { backgroundColor: colors.danger }, stripStyle]} pointerEvents="none">
        <Animated.View style={[styles.content, contentStyle]}>
          <EyeOff size={18} color="#FFFFFF" />
          <Text style={styles.hintText}>{label}</Text>
        </Animated.View>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={rowStyle}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.md, overflow: "hidden" },
  strip: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  content: { alignItems: "center", justifyContent: "center", gap: spacing.xxs, width: REVEAL_MAX },
  hintText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
});
