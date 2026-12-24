import { Image, ImageSourcePropType, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { NETWORKS } from "@/constants/networks";
import { useTheme, fontSize, spacing } from "@/theme";
import type { Network } from "@/types/api";

// Official network logos, copied from the web app's public/brand/networks.
const LOGOS: Record<Network, ImageSourcePropType> = {
  MTN: require("../../assets/networks/mtn.jpg"),
  GLO: require("../../assets/networks/glo.png"),
  AIRTEL: require("../../assets/networks/airtel.png"),
  "9MOBILE": require("../../assets/networks/9mobile.png"),
};

/** Circular network logos. The selected network gets a ring. */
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
            <View style={[styles.badge, { borderColor: active ? colors.accent : "transparent" }]}>
              <Image source={LOGOS[n.value]} style={styles.logo} resizeMode="cover" accessibilityIgnoresInvertColors />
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
  badge: { width: 56, height: 56, borderRadius: 28, borderWidth: 3, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  // The radius goes on the image too. iPhone does not clip a square image to its parent's rounded edge.
  logo: { width: "100%", height: "100%", borderRadius: 28 },
  name: { fontSize: fontSize.caption, fontWeight: "600", marginTop: spacing.xs },
});
