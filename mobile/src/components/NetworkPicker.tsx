import { Pressable, StyleSheet, Text, View } from "react-native";
import { NETWORKS } from "@/constants/networks";
import { useTheme, fontSize } from "@/theme";
import type { Network } from "@/types/api";

/** Circular network badges in brand colours. The selected network gets a cyan ring. */
export function NetworkPicker({ value, onChange, label }: { value: Network | null; onChange: (v: Network) => void; label: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel={label} style={styles.row}>
      {NETWORKS.map((n) => {
        const active = value === n.value;
        return (
          <Pressable
            key={n.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={n.label}
            onPress={() => onChange(n.value)}
            style={styles.item}
          >
            <View style={[styles.badge, { backgroundColor: n.brand.bg, borderColor: active ? colors.accent : "transparent" }]}>
              <Text style={[styles.badgeText, { color: n.brand.fg }]}>{n.value === "MTN" ? "MTN" : n.label.charAt(0)}</Text>
            </View>
            <Text style={[styles.name, { color: active ? colors.primary : colors.textMuted }]}>{n.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between" },
  item: { alignItems: "center", width: "23%" },
  badge: { width: 56, height: 56, borderRadius: 28, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: fontSize.body, fontWeight: "800" },
  name: { fontSize: 13, fontWeight: "600", marginTop: 6 },
});
