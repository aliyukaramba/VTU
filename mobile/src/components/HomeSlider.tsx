import { useEffect, useRef, useState } from "react";
import { FlatList, Image, Linking, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, type Href } from "expo-router";
import { ShieldCheck, X } from "lucide-react-native";
import { Text } from "@/components/Text";
import { usePromotions, useSocialLinks } from "@/query/hooks";
import type { Promotion } from "@/api/promotions.api";
import type { SocialLinks } from "@/api/social.api";
import { useTheme, spacing, radius, fontSize } from "@/theme";

const AUTO_ADVANCE_MS = 5000;
/** Matches the screen's own 16pt side padding, so the cards line up with the sections below. */
const GUTTER = spacing.md;
const GAP = spacing.sm;
const CARD_HEIGHT = 150;
const NEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const WHITE = "#FFFFFF";

/** Gradients for promo cards without a picture. Each promo keeps the same one, picked from its id. */
const PROMO_PALETTES = [
  ["#123F78", "#16BAC6"],
  ["#0F766E", "#34D399"],
  ["#7C2D12", "#F59E0B"],
  ["#4C1D95", "#EC4899"],
] as const;

function paletteFor(id: string) {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return PROMO_PALETTES[sum % PROMO_PALETTES.length];
}

const SOCIAL_LABELS: Record<keyof SocialLinks, string> = { whatsapp: "WhatsApp", instagram: "Instagram", facebook: "Facebook", x: "X" };

type Slide =
  | { key: "verify"; kind: "verify" }
  | { key: "socials"; kind: "socials"; links: [keyof SocialLinks, string][] }
  | { key: string; kind: "promo"; promo: Promotion };

/**
 * Home-screen carousel. Holds the verify-email prompt, the follow-us card and the admin promo cards.
 * The verify and follow-us cards have an X that hides them until the app restarts; promo cards have none,
 * since admins decide when they run. Advances automatically and wraps back to the first card.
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
  // The list spans the full screen width, so one page is the card width plus the gap.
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

  const shell = [styles.card, { width: cardWidth }];
  const gradient = [colors.gradientStart, colors.gradientEnd] as const;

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
              <View style={shell}>
                <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <View style={styles.content}>
                  <View style={styles.tag}>
                    <ShieldCheck size={14} color={WHITE} />
                    <Text style={styles.tagText}>Action needed</Text>
                  </View>
                  <View>
                    <Text style={styles.title} numberOfLines={1}>Verify your email</Text>
                    <Text style={styles.body} numberOfLines={2}>Keeps your account secure.</Text>
                  </View>
                  <CtaPill label="Verify now →" onPress={() => router.push("/profile/verify")} />
                </View>
                <Dismiss label="Hide verify your email" onPress={() => dismiss(item.key)} />
              </View>
            );
          }
          if (item.kind === "socials") {
            return (
              <View style={shell}>
                <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <View style={styles.content}>
                  <View>
                    <Text style={styles.title} numberOfLines={1}>Follow our socials</Text>
                    <Text style={styles.body} numberOfLines={2}>Get updates, offers and support.</Text>
                  </View>
                  <View style={styles.pills}>
                    {item.links.map(([key, url]) => (
                      <Pressable
                        key={key}
                        accessibilityRole="link"
                        accessibilityLabel={`Follow us on ${SOCIAL_LABELS[key]}`}
                        onPress={() => Linking.openURL(url).catch(() => {})}
                        style={styles.pill}
                      >
                        <Text style={styles.pillText}>{SOCIAL_LABELS[key]}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
                <Dismiss label="Hide follow our socials" onPress={() => dismiss(item.key)} />
              </View>
            );
          }
          const p = item.promo;
          const isNew = Date.now() - Date.parse(p.createdAt) < NEW_WINDOW_MS;
          return (
            <View style={shell}>
              {p.imageUrl ? (
                <>
                  <Image source={{ uri: p.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
                  <LinearGradient colors={["rgba(0,0,0,0.05)", "rgba(0,0,0,0.8)"]} style={StyleSheet.absoluteFill} />
                </>
              ) : (
                <>
                  <LinearGradient colors={paletteFor(p.id)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                  <View pointerEvents="none" style={[styles.decor, styles.decorTop]} />
                  <View pointerEvents="none" style={[styles.decor, styles.decorBottom]} />
                </>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={p.body ? `${p.title}. ${p.body}` : p.title}
                onPress={() => openPromo(p)}
                style={[StyleSheet.absoluteFill, styles.content]}
              >
                <View style={styles.tagRow}>
                  {isNew ? (
                    <View style={styles.newTag}>
                      <Text style={styles.newTagText}>New</Text>
                    </View>
                  ) : null}
                </View>
                <View>
                  <Text style={styles.title} numberOfLines={1}>{p.title}</Text>
                  {p.body ? (
                    <Text style={styles.body} numberOfLines={2}>{p.body}</Text>
                  ) : null}
                </View>
                <CtaPill label="Open →" onPress={() => openPromo(p)} />
              </Pressable>
              <Dismiss label={`Hide ${p.title}`} onPress={() => dismiss(item.key)} />
            </View>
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

function CtaPill({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label.replace(" →", "")} onPress={onPress} style={styles.cta}>
      <Text style={[styles.ctaText, { color: colors.primary }]}>{label}</Text>
    </Pressable>
  );
}

function Dismiss({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={styles.dismiss}>
      <X size={16} color={WHITE} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md, marginHorizontal: -spacing.md },
  card: { height: CARD_HEIGHT, borderRadius: radius.lg, overflow: "hidden" },
  content: { flex: 1, padding: spacing.lg, paddingRight: spacing.xxl, justifyContent: "space-between" },
  tag: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: spacing.xxs, backgroundColor: "rgba(255,255,255,0.18)", paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill },
  tagText: { color: WHITE, fontSize: 11, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" },
  title: { color: WHITE, fontSize: 20, fontWeight: "800" },
  body: { color: "rgba(255,255,255,0.85)", fontSize: fontSize.caption, marginTop: 2 },
  cta: { alignSelf: "flex-start", backgroundColor: WHITE, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  ctaText: { fontSize: fontSize.caption, fontWeight: "700" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  pill: { backgroundColor: WHITE, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  pillText: { color: "#123F78", fontSize: fontSize.caption, fontWeight: "700" },
  tagRow: { minHeight: 22, flexDirection: "row" },
  newTag: { backgroundColor: "#FBBF24", paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill },
  newTagText: { color: "#1F2937", fontSize: 11, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" },
  decor: { position: "absolute", borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" },
  decorTop: { width: 170, height: 170, top: -80, right: -60 },
  decorBottom: { width: 110, height: 110, bottom: -50, left: -30 },
  dismiss: { position: "absolute", top: spacing.sm, right: spacing.sm, width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.3)" },
  dots: { flexDirection: "row", justifyContent: "center", gap: spacing.xs, marginTop: spacing.sm },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
