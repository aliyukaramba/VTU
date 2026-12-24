import { useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { ArrowUpRight, Megaphone, X } from "lucide-react-native";
import { Text } from "@/components/Text";
import { useSocialLinks } from "@/query/hooks";
import type { SocialLinks } from "@/api/social.api";
import { useTheme, spacing, radius, fontSize } from "@/theme";

/** Brand colour for each platform. The banner takes the colour of the link it promotes. */
const PLATFORMS: { key: keyof SocialLinks; label: string; color: string }[] = [
  { key: "instagram", label: "Instagram", color: "#E1306C" },
  { key: "whatsapp", label: "WhatsApp", color: "#25D366" },
  { key: "facebook", label: "Facebook", color: "#1877F2" },
  { key: "x", label: "X", color: "#111111" },
];

/**
 * Small "follow us" banner above the wallet card. It promotes the first platform the admin has set,
 * in the order above. Hidden when no link is set, and after the X is tapped until the app restarts.
 */
export function SocialBanner() {
  const { colors } = useTheme();
  const social = useSocialLinks();
  const [hidden, setHidden] = useState(false);

  const primary = PLATFORMS.find((p) => !!social.data?.[p.key]);
  if (hidden || !primary) return null;
  const url = social.data?.[primary.key] ?? "";

  return (
    <View style={[styles.card, { backgroundColor: `${primary.color}14`, borderColor: `${primary.color}40` }]}>
      <View style={[styles.icon, { backgroundColor: `${primary.color}26` }]}>
        <Megaphone size={20} color={primary.color} />
      </View>
      <Text style={[styles.text, { color: colors.text }]}>
        Follow SC Data on {primary.label} for updates, offers and giveaways.
      </Text>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Follow us on ${primary.label}`}
        onPress={() => Linking.openURL(url).catch(() => {})}
        style={[styles.follow, { backgroundColor: primary.color }]}
      >
        <Text style={styles.followText}>Follow</Text>
        <ArrowUpRight size={14} color="#FFFFFF" />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Hide follow our socials"
        hitSlop={8}
        onPress={() => setHidden(true)}
        style={[styles.dismiss, { backgroundColor: colors.surfaceStrong }]}
      >
        <X size={14} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.sm,
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, fontSize: fontSize.caption, fontWeight: "600", lineHeight: 18 },
  follow: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  followText: { color: "#FFFFFF", fontSize: fontSize.caption, fontWeight: "700" },
  dismiss: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
