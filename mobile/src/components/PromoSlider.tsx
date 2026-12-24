import { useEffect, useRef, useState } from "react";
import { FlatList, Image, Linking, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useRouter, type Href } from "expo-router";
import { Text } from "@/components/Text";
import { usePromotions } from "@/query/hooks";
import type { Promotion } from "@/api/promotions.api";
import { useTheme, spacing, radius, fontSize } from "@/theme";

const AUTO_ADVANCE_MS = 5000;
const GUTTER = spacing.md;
const GAP = spacing.sm;

/** Swipeable promo cards for the home screen. Hidden when there are none. Advances automatically and wraps back to the first card. */
export function PromoSlider() {
  const { colors } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const promos = usePromotions();
  const items = promos.data ?? [];

  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const listRef = useRef<FlatList<Promotion>>(null);
  const step = width - GUTTER * 2 + GAP;

  useEffect(() => {
    if (items.length < 2) return;
    const timer = setInterval(() => {
      const next = (indexRef.current + 1) % items.length;
      indexRef.current = next;
      setIndex(next);
      listRef.current?.scrollToIndex({ index: next, animated: true });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [items.length]);

  if (items.length === 0) return null;

  const open = (p: Promotion) => {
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

  return (
    <View style={styles.wrap}>
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(p) => p.id}
        horizontal
        pagingEnabled={false}
        snapToInterval={step}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: GAP }}
        getItemLayout={(_, i) => ({ length: step, offset: step * i, index: i })}
        onMomentumScrollEnd={(e) => onMomentumEnd(e.nativeEvent.contentOffset.x)}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.body ? `${item.title}. ${item.body}` : item.title}
            onPress={() => open(item)}
            style={[styles.card, { width: step - GAP, backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.text}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {item.title}
              </Text>
              {item.body ? (
                <Text style={[styles.body, { color: colors.textMuted }]} numberOfLines={2}>
                  {item.body}
                </Text>
              ) : null}
            </View>
            {item.imageUrl ? (
              <Image source={{ uri: item.imageUrl }} style={styles.image} resizeMode="cover" accessibilityIgnoresInvertColors />
            ) : (
              <View style={[styles.image, styles.noImage, { backgroundColor: colors.primary }]} />
            )}
          </Pressable>
        )}
      />
      {items.length > 1 ? (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {items.map((p, i) => (
            <View key={p.id} style={[styles.dot, { backgroundColor: i === index ? colors.primary : colors.border }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md },
  card: { flexDirection: "row", alignItems: "center", borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: spacing.sm, gap: spacing.sm },
  image: { width: 64, height: 64, borderRadius: radius.md, backgroundColor: "#00000010" },
  noImage: { opacity: 0.9 },
  text: { flex: 1, gap: 2 },
  title: { fontSize: fontSize.body, fontWeight: "700" },
  body: { fontSize: fontSize.caption },
  dots: { flexDirection: "row", justifyContent: "center", gap: spacing.xs, marginTop: spacing.sm },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
