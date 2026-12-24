import { useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { X } from "lucide-react-native";
import { Text } from "@/components/Text";
import { useSocialLinks } from "@/query/hooks";
import type { SocialLinks } from "@/api/social.api";
import { useTheme, spacing, radius } from "@/theme";

const WHITE = "#FFFFFF";
const LABELS: Record<keyof SocialLinks, string> = { whatsapp: "WhatsApp", instagram: "Instagram", facebook: "Facebook", x: "X" };

/** Small "follow us" banner above the wallet card. Hidden when no links are set, and after the X is tapped until the app restarts. */
export function SocialBanner() {
  const { colors } = useTheme();
  const social = useSocialLinks();
  const [hidden, setHidden] = useState(false);
  const links = (Object.entries(social.data ?? {}) as [keyof SocialLinks, string][]).filter(([, url]) => !!url);
  if (hidden || links.length === 0) return null;

  return (
    <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <Text style={styles.title}>Follow our socials</Text>
      <View style={styles.pills}>
        {links.map(([key, url]) => (
          <Pressable
            key={key}
            accessibilityRole="link"
            accessibilityLabel={`Follow us on ${LABELS[key]}`}
            onPress={() => Linking.openURL(url).catch(() => {})}
            style={styles.pill}
          >
            <Text style={styles.pillText}>{LABELS[key]}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Hide follow our socials" hitSlop={8} onPress={() => setHidden(true)} style={styles.dismiss}>
        <X size={13} color={WHITE} />
      </Pressable>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, paddingVertical: spacing.sm, paddingLeft: spacing.md, paddingRight: spacing.xl, gap: spacing.xs },
  title: { color: WHITE, fontSize: 13, fontWeight: "700" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  pill: { backgroundColor: WHITE, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill },
  pillText: { color: "#123F78", fontSize: 11, fontWeight: "700" },
  dismiss: { position: "absolute", top: spacing.xs, right: spacing.xs, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.3)" },
});
