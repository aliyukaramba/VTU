import { useEffect, useRef, useState } from "react";
import { FlatList, Image, Linking, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useRouter, type Href } from "expo-router";
import { ShieldCheck, X } from "lucide-react-native";
import { Text } from "@/components/Text";
import { usePromotions, useSocialLinks } from "@/query/hooks";
import type { Promotion } from "@/api/promotions.api";
import type { SocialLinks } from "@/api/social.api";
import { useTheme, spacing, radius, fontSize } from "@/theme";

const AUTO_ADVANCE_MS = 5000;
const GUTTER = spacing.md;
const GAP = spacing.sm;

const SOCIAL_LABELS: Record<keyof SocialLinks, string> = { whatsapp: "WhatsApp", instagram: "Instagram", facebook: "Facebook", x: "X" };

type Slide =
  | { key: "verify"; kind: "verify" }
  | { key: "socials"; kind: "socials"; links: [keyof SocialLinks, string][] }
  | { key: string; kind: "promo"; promo: Promotion };

/**
 * Home-screen carousel. Holds the verify-email prompt, the follow-us card and the admin promo cards.
 * The verify and follow-us cards have an X; tapping it hides that card until the app restarts.
 * Promo cards have no X, since admins decide when they run. Advances automatically and wraps.
 */
export function HomeSlider({ showVerify }: { showVerify: boolean }) {
  const { colors } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const promos = usePromotions();
  const social = useSocialLinks();
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());

  const socialEntries = (Object.entries(social.data ?? {}) as [keyof SocialLinks, string][]).filter(([, url]) => !!url);
  const slides: Slide[] = [];
  if (showVerify) slides.push({ key: "verify", kind: "verify" });
  if (socialEntries.length > 0) slides.push({ key: "socials", kind: "socials", links: socialEntries });
  for (const promo of promos.data ?? []) slides.push({ key: `promo-${promo.id}`, kind: "promo", promo });
  const items = slides.filter((s) => !dismissed.has(s.key));

  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const listRef = useRef<FlatList<Slide>>(null);
  const step = width - GUTTER * 2 + GAP;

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

  const dismiss = (key: string) => setDismissed((prev) => new Set(prev).add(key));

  const openPromo = (p: Promotion) => {
    if (p.actionType === "URL") {
      Linking.openURL(p.actionTarget).catch(() => {});
    } else {
      router.push(p.actionTarget as Href);
    }
  };

  const onMomentumEnd = (x: number) => {
    const next = Math.round(x / step);
    indexRef.current = next;
    setIndex(next);
  };

  const cardStyle = [styles.card, { width: step - GAP, backgroundColor: colors.surface, borderColor: colors.border }];

  return (
    <View style={styles.wrap}>
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(s) => s.key}
        horizontal
        pagingEnabled={false}
        snapToInterval={step}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: GAP }}
        getItemLayout={(_, i) => ({ length: step, offset: step * i, index: i })}
        onMomentumScrollEnd={(e) => onMomentumEnd(e.nativeEvent.contentOffset.x)}
        renderItem={({ item }) => {
          if (item.kind === "verify") {
            return (
              <Pressable accessibilityRole="button" accessibilityLabel="Verify your email" onPress={() => router.push("/profile/verify")} style={cardStyle}>
                <View style={[styles.iconTile, { backgroundColor: colors.background }]}>
                  <ShieldCheck size={22} color={colors.warning} />
                </View>
                <View style={styles.text}>
                  <Text style={[styles.title, { color: colors.text }]}>Verify your email</Text>
                  <Text style={[styles.body, { color: colors.textMuted }]}>Keeps your account secure.</Text>
                </View>
                <Dismiss label="Hide verify your email" onPress={() => dismiss(item.key)} />
              </Pressable>
            );
          }
          if (item.kind === "socials") {
            return (
              <View style={[cardStyle, styles.socialCard]}>
                <Text style={[styles.title, { color: colors.text }]}>Follow our socials</Text>
                <View style={styles.pills}>
                  {item.links.map(([key, url]) => (
                    <Pressable
                      key={key}
                      accessibilityRole="link"
                      accessibilityLabel={`Follow us on ${SOCIAL_LABELS[key]}`}
                      onPress={() => Linking.openURL(url).catch(() => {})}
                      style={[styles.pill, { backgroundColor: colors.primary }]}
                    >
                      <Text style={[styles.pillText, { color: colors.primaryText }]}>{SOCIAL_LABELS[key]}</Text>
                    </Pressable>
                  ))}
                </View>
                <Dismiss label="Hide follow our socials" onPress={() => dismiss(item.key)} />
              </View>
            );
          }
          const p = item.promo;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={p.body ? `${p.title}. ${p.body}` : p.title}
              onPress={() => openPromo(p)}
              style={cardStyle}
            >
              <View style={styles.text}>
                <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                  {p.title}
                </Text>
                {p.body ? (
                  <Text style={[styles.body, { color: colors.textMuted }]} numberOfLines={2}>
                    {p.body}
                  </Text>
                ) : null}
              </View>
              {p.imageUrl ? (
                <Image source={{ uri: p.imageUrl }} style={styles.image} resizeMode="cover" accessibilityIgnoresInvertColors />
              ) : (
                <View style={[styles.image, { backgroundColor: colors.primary }]} />
              )}
            </Pressable>
          );
        }}
      />
      {items.length > 1 ? (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {items.map((s, i) => (
            <View key={s.key} style={[styles.dot, { backgroundColor: i === Math.min(index, items.length - 1) ? colors.primary : colors.border }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Dismiss({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={10} style={styles.dismiss}>
      <X size={16} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md },
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.sm,
    paddingRight: spacing.xl,
    gap: spacing.sm,
  },
  socialCard: { flexDirection: "column", alignItems: "flex-start", gap: spacing.sm },
  iconTile: { width: 48, height: 48, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  image: { width: 64, height: 64, borderRadius: radius.md, backgroundColor: "#00000010" },
  text: { flex: 1, gap: 2 },
  title: { fontSize: fontSize.body, fontWeight: "700" },
  body: { fontSize: fontSize.caption },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  pill: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  pillText: { fontSize: fontSize.caption, fontWeight: "600" },
  dismiss: { position: "absolute", top: spacing.xs, right: spacing.xs, padding: 2 },
  dots: { flexDirection: "row", justifyContent: "center", gap: spacing.xs, marginTop: spacing.sm },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
