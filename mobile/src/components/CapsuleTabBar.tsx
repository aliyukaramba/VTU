import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import ReAnimated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, fontSize, spacing } from "@/theme";

type TabIconProps = { color: string; size: number; focused: boolean };

type TabBarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string; tabBarIcon?: (props: TabIconProps) => ReactNode } }>;
};

/**
 * Floating capsule tab bar. The active tab expands into a highlighted pill that shows its label.
 * Navigation goes through expo-router's useRouter(), so the bar does not depend on a navigation prop.
 */
export function CapsuleTabBar({ state, descriptors }: TabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, spacing.sm) }]}>
      <View style={[styles.capsule, { backgroundColor: colors.surface }]}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const options = descriptors[route.key]?.options;
          const label = options?.title ?? route.name;
          const color = focused ? colors.primary : colors.textMuted;
          const onPress = () => {
            if (focused) return;
            // The Home screen is the tabs folder's index route, so it has no /index path.
            const href = route.name === "index" ? "/(tabs)" : `/(tabs)/${route.name}`;
            router.navigate(href as Href);
          };
          return (
            <TabItem
              key={route.key}
              focused={focused}
              label={label}
              accessibilityLabel={label}
              color={color}
              activeBg={colors.accentSoft}
              icon={options?.tabBarIcon ? options.tabBarIcon({ color, size: 22, focused }) : null}
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
}

function TabItem({
  focused,
  label,
  accessibilityLabel,
  color,
  activeBg,
  icon,
  onPress,
}: {
  focused: boolean;
  label: string;
  accessibilityLabel: string;
  color: string;
  activeBg: string;
  icon: ReactNode;
  onPress: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Icon bounce when the tab becomes active.
    Animated.sequence([
      Animated.timing(scale, { toValue: focused ? 1.15 : 0.92, duration: 120, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 180, useNativeDriver: true }),
    ]).start();
  }, [focused, scale]);

  // Reanimated (not LayoutAnimation, which does nothing on Android) animates the pill's width
  // and fades the label in and out.
  return (
    <ReAnimated.View layout={LinearTransition.duration(220)}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={[styles.item, focused && { backgroundColor: activeBg }]}
      >
        <Animated.View style={{ transform: [{ scale }] }}>{icon}</Animated.View>
        {focused ? (
          <ReAnimated.Text entering={FadeIn.duration(220)} exiting={FadeOut.duration(150)} style={[styles.label, { color }]} numberOfLines={1}>
            {label}
          </ReAnimated.Text>
        ) : null}
      </Pressable>
    </ReAnimated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  capsule: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.xxs,
    gap: spacing.xxs,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  item: { height: 48, minWidth: 48, paddingHorizontal: spacing.sm, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, borderRadius: 999 },
  label: { fontSize: fontSize.body, fontWeight: "600" },
});
