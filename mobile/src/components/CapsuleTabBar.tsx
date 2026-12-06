import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={onPress}
              style={[styles.item, focused && { backgroundColor: colors.accentSoft }]}
            >
              {options?.tabBarIcon ? options.tabBarIcon({ color, size: 22, focused }) : null}
              {focused ? <Text style={[styles.label, { color }]} numberOfLines={1}>{label}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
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
