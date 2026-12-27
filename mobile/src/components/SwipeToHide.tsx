import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming, Extrapolation } from "react-native-reanimated";
import { EyeOff } from "lucide-react-native";
import { Text } from "@/components/Text";
import { tapHaptic } from "@/components/motion";
import { useTheme, radius, spacing } from "@/theme";

const THRESHOLD = 110;
const REVEAL_MAX = 140;

/**
 * Swipe a row left to hide it. Past the threshold it slides out and calls onHide;
 * otherwise it springs back. Vertical scrolling is left alone.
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
  const hintStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-THRESHOLD, -20], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.behind, { backgroundColor: colors.danger }, hintStyle]} pointerEvents="none">
        <EyeOff size={18} color="#FFFFFF" />
        <Text style={styles.hintText}>{label}</Text>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={rowStyle}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.md, overflow: "hidden" },
  behind: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "flex-end",
    justifyContent: "center",
    flexDirection: "row-reverse",
    gap: spacing.xs,
    paddingRight: spacing.lg,
    borderRadius: radius.md,
  },
  hintText: { color: "#FFFFFF", fontWeight: "700" },
});
