import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useTheme, radius, fontSize, spacing } from "@/theme";

type Option<T extends string> = { value: T; label: string; brand?: { bg: string; fg: string } };
type Props<T extends string> = { options: Option<T>[]; value: T | null; onChange: (v: T) => void; label: string };

/** Horizontal choice chips (network, provider, meter type). Each chip is at least 44pt tall for touch. */
export function SelectChips<T extends string>({ options, value, onChange, label }: Props<T>) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.row} accessibilityLabel={label}>
      {options.map((o) => {
        const active = value === o.value;
        const brand = o.brand;
        const activeBg = brand ? brand.bg : colors.primary;
        const activeFg = brand ? brand.fg : colors.primaryText;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            style={[styles.chip, { backgroundColor: active ? activeBg : colors.surface, borderColor: active ? activeBg : colors.border }]}
          >
            {brand && !active ? <View style={[styles.dot, { backgroundColor: brand.bg }]} /> : null}
            <Text style={[styles.text, { color: active ? activeFg : colors.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { gap: spacing.xs, paddingVertical: spacing.xxs, alignItems: "center" },
  chip: { minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, justifyContent: "center", flexDirection: "row", alignItems: "center", gap: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: { fontSize: 15, fontWeight: "600" },
});
