import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useRouter, type Href } from "expo-router";
import { Phone, Wifi, Zap, Tv, Gift, Users, type LucideIcon } from "lucide-react-native";
import { Card } from "@/components/Card";
import { useTheme, spacing } from "@/theme";
import { tintBackground, TINT_COLORS, type Tint } from "@/components/ServiceTile";

const LINKS: { label: string; icon: LucideIcon; href: Href; tint: Tint }[] = [
  { label: "Airtime", icon: Phone, href: "/airtime", tint: "sky" },
  { label: "Data", icon: Wifi, href: "/data", tint: "blue" },
  { label: "Electricity", icon: Zap, href: "/electricity", tint: "amber" },
  { label: "Cable TV", icon: Tv, href: "/cable-tv", tint: "violet" },
  { label: "Send to many", icon: Users, href: "/giveaway", tint: "rose" },
  { label: "Refer & earn", icon: Gift, href: "/referrals", tint: "mint" },
];

/** A card of quick services, three to a row. */
export function QuickLinks() {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Card style={styles.card}>
      {LINKS.map(({ label, icon: Icon, href, tint }) => (
        <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(href)} style={styles.item}>
          <View style={[styles.icon, { backgroundColor: tintBackground(tint) }]}>
            <Icon size={20} color={TINT_COLORS[tint]} />
          </View>
          <Text style={[styles.label, { color: colors.text }]} numberOfLines={2}>{label}</Text>
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", flexWrap: "wrap", rowGap: spacing.md, paddingVertical: spacing.md },
  item: { width: "33.33%", alignItems: "center", gap: spacing.xs },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13, fontWeight: "600", textAlign: "center" },
});
