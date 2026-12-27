import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { Text } from "@/components/Text";
import Animated, {
  FadeIn,
  withRepeat,
  withSequence,
  withTiming,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  ZoomIn,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { formatKobo } from "@/utils/money";

/**
 * Small, native-thread animations. Keep them short and use them sparingly so
 * lists and forms stay smooth.
 */

/** Scales a pressable down slightly while it's held, then springs back. */
export function usePressScale(pressedScale = 0.97) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return {
    style,
    onPressIn: () => {
      scale.value = withSpring(pressedScale, { damping: 20, stiffness: 400 });
    },
    onPressOut: () => {
      scale.value = withSpring(1, { damping: 14, stiffness: 300 });
    },
  };
}

/** A pressable that scales on press. Use in place of Pressable for tiles and cards. */
export function ScalePressable({
  style,
  onPressIn,
  onPressOut,
  children,
  pressedScale,
  ...rest
}: Omit<PressableProps, "style"> & { pressedScale?: number; style?: StyleProp<ViewStyle> }) {
  const press = usePressScale(pressedScale);
  return (
    <Animated.View style={[press.style, style as StyleProp<ViewStyle>]}>
      <Pressable
        {...rest}
        onPressIn={(e) => {
          press.onPressIn();
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          press.onPressOut();
          onPressOut?.(e);
        }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

/** Fades and rises a block in, with a small stagger by index. Plays once on mount. */
export function Enter({ index = 0, children }: { index?: number; children: ReactNode }) {
  return (
    <Animated.View entering={FadeInUp.delay(Math.min(index, 8) * 60).duration(320).springify().damping(18)}>
      {children}
    </Animated.View>
  );
}

/**
 * Re-mounts with a quick fade whenever `value` changes, so a changing balance or
 * amount eases in instead of snapping.
 */
export function FadeValue({ value, children, style }: { value: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View key={value} entering={FadeIn.duration(260)} style={style}>
      {children}
    </Animated.View>
  );
}

/** Pops a success mark in with a spring and a light haptic tap. */
export function SuccessPop({ children }: { children: ReactNode }) {
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, []);
  return <Animated.View entering={ZoomIn.springify().damping(12)}>{children}</Animated.View>;
}

/** A light tap feedback for important actions. */
export function tapHaptic() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/**
 * A money amount that counts up or down to its new value. It steps through a few
 * JS updates over ~300ms, so it costs a handful of text updates, not a frame loop.
 */
export function CountText({
  kobo,
  hidden,
  fallback,
  style,
  accessibilityLabel,
}: {
  kobo: number | null | undefined;
  hidden?: boolean;
  fallback: string;
  style?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}) {
  const [shown, setShown] = useState<number | null>(kobo ?? null);
  const fromRef = useRef<number | null>(kobo ?? null);

  useEffect(() => {
    if (kobo == null) {
      fromRef.current = null;
      setShown(null);
      return;
    }
    const from = fromRef.current ?? kobo;
    fromRef.current = kobo;
    if (from === kobo) {
      setShown(kobo);
      return;
    }
    const steps = 8;
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setShown(Math.round(from + ((kobo - from) * i) / steps));
      if (i >= steps) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [kobo]);

  const text = hidden ? "₦ ••••••" : shown == null ? fallback : formatKobo(shown);
  return (
    <Text style={style} accessibilityLabel={accessibilityLabel}>
      {text}
    </Text>
  );
}

/** Gently fades its content in and out, to show that something is still in progress. */
export function Breathe({ children }: { children: ReactNode }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(withSequence(withTiming(0.45, { duration: 750 }), withTiming(1, { duration: 750 })), -1, false);
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
