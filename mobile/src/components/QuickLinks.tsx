import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { Phone, Wifi, Zap, Tv, type LucideIcon } from "lucide-react-native";
import { Card } from "@/components/Card";
import { useTheme, spacing } from "@/theme";

const LINKS: { label: string; icon: LucideIcon; href: Href }[] = [
  { label: "Airtime", icon: Phone, href: "/airtime" },
  { label: "Data", icon: Wifi, href: "/data" },
  { label: "Electricity", icon: Zap, href: "/electricity" },
  { label: "Cable TV", icon: Tv, href: "/cable-tv" },
];

/** One card with the four quick services in a row, as in the mockup. */
export function QuickLinks() {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Card style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: spacing.md }}>
      {LINKS.map(({ label, icon: Icon, href }) => (
        <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(href)} style={styles.item}>
          <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
            <Icon size={22} color={colors.primary} />
          </View>
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  item: { alignItems: "center", gap: 6, flex: 1 },
  icon: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13, fontWeight: "600" },
});
