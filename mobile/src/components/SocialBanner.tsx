import { useEffect, useRef, useState } from "react";
import { FlatList, Linking, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { ArrowUpRight, Megaphone, X } from "lucide-react-native";
import { Text } from "@/components/Text";
import { useSocialLinks } from "@/query/hooks";
import type { SocialLinks } from "@/api/social.api";
import { useTheme, spacing, radius, fontSize } from "@/theme";

const AUTO_ADVANCE_MS = 5000;
/** Matches the screen's 16pt side padding, so the banners line up with the sections below. */
const GUTTER = spacing.md;
const GAP = spacing.sm;

type Platform = { key: keyof SocialLinks; label: string; color: string };

/** Brand colour for each platform. Each banner takes the colour of the link it promotes. */
const PLATFORMS: Platform[] = [
  { key: "instagram", label: "Instagram", color: "#E1306C" },
  { key: "whatsapp", label: "WhatsApp", color: "#25D366" },
  { key: "facebook", label: "Facebook", color: "#1877F2" },
  { key: "x", label: "X", color: "#111111" },
];

/**
 * "Follow us" slider above the wallet card: one banner per platform the admin has set.
 * Each banner has its own X, which hides it until the app restarts. Hidden entirely when no link is set.
 */
export function SocialBanner() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const social = useSocialLinks();
  const [dismissed, setDismissed] = useState<Set<keyof SocialLinks>>(() => new Set());
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const listRef = useRef<FlatList<Platform>>(null);

  const items = PLATFORMS.filter((p) => !!social.data?.[p.key] && !dismissed.has(p.key));
  const cardWidth = width - GUTTER * 2;
  const step = cardWidth + GAP;

  useEffect(() => {
    if (items.length < 2) return;
    const timer = setInterval(() => {
      const next = (Math.min(indexRef.current, items.length - 1) + 1) % items.length;
      indexRef.current = next;
      setIndex(next);
      listRef.current?.scrollToIndex({ index: next, animated: true });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [items.length]);

  if (items.length === 0) return null;

  const onMomentumEnd = (x: number) => {
    const next = Math.round(x / step);
    indexRef.current = next;
    setIndex(next);
  };

  return (
    <View style={styles.wrap}>
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(p) => p.key}
        horizontal
        snapToInterval={step}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: GAP }}
        getItemLayout={(_, i) => ({ length: step, offset: step * i, index: i })}
        onMomentumScrollEnd={(e) => onMomentumEnd(e.nativeEvent.contentOffset.x)}
        renderItem={({ item }) => {
          const url = social.data?.[item.key] ?? "";
          return (
            <View style={[styles.card, { width: cardWidth, backgroundColor: `${item.color}14`, borderColor: `${item.color}40` }]}>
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
        }}
      />
      {items.length > 1 ? (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {items.map((p, i) => (
            <View key={p.key} style={[styles.dot, { backgroundColor: i === Math.min(index, items.length - 1) ? colors.primary : colors.border }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md, marginHorizontal: -spacing.md },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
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
  dots: { flexDirection: "row", justifyContent: "center", gap: spacing.xs, marginTop: spacing.sm },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
