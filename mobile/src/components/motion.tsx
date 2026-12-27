import { useEffect, type ReactNode } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  FadeIn,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  ZoomIn,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";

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
