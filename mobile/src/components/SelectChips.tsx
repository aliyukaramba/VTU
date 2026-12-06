import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { useTheme, radius, fontSize } from "@/theme";

type Option<T extends string> = { value: T; label: string };
type Props<T extends string> = { options: Option<T>[]; value: T | null; onChange: (v: T) => void; label: string };

/** Horizontal choice chips (network, provider, meter type). Each chip is at least 44pt tall for touch. */
export function SelectChips<T extends string>({ options, value, onChange, label }: Props<T>) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityLabel={label}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            style={[styles.chip, { backgroundColor: active ? colors.primary : colors.surface, borderColor: active ? colors.primary : colors.border }]}
          >
            <Text style={[styles.text, { color: active ? colors.primaryText : colors.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 2 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, justifyContent: "center" },
  text: { fontSize: fontSize.body, fontWeight: "600" },
});
