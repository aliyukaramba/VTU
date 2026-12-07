import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { Phone, Wifi, Zap, Tv, Gift, Users, type LucideIcon } from "lucide-react-native";
import { Card } from "@/components/Card";
import { useTheme, spacing } from "@/theme";

const LINKS: { label: string; icon: LucideIcon; href: Href }[] = [
  { label: "Airtime", icon: Phone, href: "/airtime" },
  { label: "Data", icon: Wifi, href: "/data" },
  { label: "Electricity", icon: Zap, href: "/electricity" },
  { label: "Cable TV", icon: Tv, href: "/cable-tv" },
  { label: "Giveaway", icon: Users, href: "/giveaway" },
  { label: "Refer & earn", icon: Gift, href: "/referrals" },
];

/** A card of quick services, three to a row. */
export function QuickLinks() {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Card style={styles.card}>
      {LINKS.map(({ label, icon: Icon, href }) => (
        <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(href)} style={styles.item}>
          <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
            <Icon size={20} color={colors.primary} />
          </View>
          <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>{label}</Text>
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", flexWrap: "wrap", rowGap: spacing.md, paddingVertical: spacing.md },
  item: { width: "33.33%", alignItems: "center", gap: 6 },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13, fontWeight: "600" },
});
