import { useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { ArrowUpRight, Megaphone, X } from "lucide-react-native";
import { Text } from "@/components/Text";
import { useSocialLinks } from "@/query/hooks";
import type { SocialLinks } from "@/api/social.api";
import { useTheme, spacing, radius, fontSize } from "@/theme";

type Platform = { key: keyof SocialLinks; label: string; color: string };

const AUTO_ADVANCE_MS = 5000;
const CARD_HEIGHT = 72;
/** How much of each card underneath shows below the card on top of it. */
const PEEK = 12;

/** Brand colour for each platform. Each banner takes the colour of the link it promotes. */
const PLATFORMS: Platform[] = [
  { key: "instagram", label: "Instagram", color: "#E1306C" },
  { key: "whatsapp", label: "WhatsApp", color: "#25D366" },
  { key: "facebook", label: "Facebook", color: "#1877F2" },
  { key: "x", label: "X", color: "#111111" },
];

/**
 * "Follow us" banners above the wallet card: one per platform the admin has set, stacked like a deck.
 * Each banner has its own X, which hides it until the app restarts. Hidden entirely when no link is set.
 */
export function SocialBanner() {
  const { colors } = useTheme();
  const social = useSocialLinks();
  const [dismissed, setDismissed] = useState<Set<keyof SocialLinks>>(() => new Set());
  const [offset, setOffset] = useState(0);

  const visible = PLATFORMS.filter((p) => !!social.data?.[p.key] && !dismissed.has(p.key));
  // Rotate the stack so a different platform is on top each time.
  const start = visible.length > 0 ? offset % visible.length : 0;
  const items = [...visible.slice(start), ...visible.slice(0, start)];

  useEffect(() => {
    if (visible.length < 2) return;
    const timer = setInterval(() => setOffset((o) => o + 1), AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [visible.length]);

  if (items.length === 0) return null;

  return (
    <View style={styles.stack}>
      {items.map((item, i) => {
        const url = social.data?.[item.key] ?? "";
        return (
          <View
            key={item.key}
            style={[
              styles.card,
              {
                // Opaque base so the card underneath doesn't show through; the tint sits on top of it.
                backgroundColor: colors.surface,
                borderColor: `${item.color}40`,
                // The first platform sits on top; each one below tucks under it and peeks out.
                zIndex: items.length - i,
                elevation: items.length - i,
                marginTop: i === 0 ? 0 : -(CARD_HEIGHT - PEEK),
              },
            ]}
          >
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius.lg, backgroundColor: `${item.color}14` }]} />
            <View style={[styles.icon, { backgroundColor: `${item.color}26` }]}>
              <Megaphone size={20} color={item.color} />
            </View>
            <Text style={[styles.text, { color: colors.text }]}>
              Follow SC Data on {item.label} for updates, offers and giveaways.
            </Text>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Follow us on ${item.label}`}
              onPress={() => Linking.openURL(url).catch(() => {})}
              style={[styles.follow, { backgroundColor: item.color }]}
            >
              <Text style={styles.followText}>Follow</Text>
              <ArrowUpRight size={14} color="#FFFFFF" />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Hide follow us on ${item.label}`}
              hitSlop={8}
              onPress={() => setDismissed((prev) => new Set(prev).add(item.key))}
              style={[styles.dismiss, { backgroundColor: colors.surfaceStrong }]}
            >
              <X size={14} color={colors.textMuted} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { marginTop: spacing.md },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    height: CARD_HEIGHT,
    paddingHorizontal: spacing.sm,
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, fontSize: fontSize.caption, fontWeight: "600", lineHeight: 18 },
  follow: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  followText: { color: "#FFFFFF", fontSize: fontSize.caption, fontWeight: "700" },
  dismiss: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
