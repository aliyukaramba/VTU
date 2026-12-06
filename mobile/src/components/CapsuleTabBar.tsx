import { useEffect, useRef, type ReactNode } from "react";
import { Animated, LayoutAnimation, Pressable, StyleSheet, Text, View } from "react-native";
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
            // Animate the pill growing or shrinking on the next layout pass.
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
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
  const labelOpacity = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    // Icon bounce when the tab becomes active, plus a fade-in for its label.
    Animated.parallel([
      Animated.sequence([
        Animated.timing(scale, { toValue: focused ? 1.15 : 0.92, duration: 120, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 5, tension: 180, useNativeDriver: true }),
      ]),
      Animated.timing(labelOpacity, { toValue: focused ? 1 : 0, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [focused, scale, labelOpacity]);

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={[styles.item, focused && { backgroundColor: activeBg }]}
    >
      <Animated.View style={{ transform: [{ scale }] }}>{icon}</Animated.View>
      {focused ? (
        <Animated.Text style={[styles.label, { color, opacity: labelOpacity }]} numberOfLines={1}>
          {label}
        </Animated.Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  capsule: {
    flexDirection: "row",
    alignItems: "center",
    padding: 6,
    gap: 4,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  item: { height: 48, minWidth: 48, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 999 },
  label: { fontSize: fontSize.body, fontWeight: "600" },
});
