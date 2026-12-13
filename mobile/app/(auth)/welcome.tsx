import { useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions, type ListRenderItem, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowRight, Gift, ShieldCheck, Smartphone, Wifi, Zap, type LucideIcon } from "lucide-react-native";
import { ScLogo } from "@/components/ScLogo";
import { Button } from "@/components/Button";
import { markWelcomeSeen } from "@/storage/onboarding";
import { useTheme, spacing, fontSize, radius } from "@/theme";

type Slide = { icon: LucideIcon; title: string; body: string };

const SLIDES: Slide[] = [
  {
    icon: Wifi,
    title: "Data at the best price",
    body: "Buy data for MTN, Glo, Airtel and 9mobile in a few taps. The price is shown before you pay.",
  },
  {
    icon: Smartphone,
    title: "Airtime, instantly",
    body: "Top up any network from your wallet. Every purchase gets a receipt you can share.",
  },
  {
    icon: Zap,
    title: "Pay bills in one place",
    body: "Electricity and cable TV, with your meter token shown on screen as soon as it's ready.",
  },
  {
    icon: Gift,
    title: "Earn when friends join",
    body: "Share your referral code. You're rewarded when your friends make their first purchase.",
  },
  {
    icon: ShieldCheck,
    title: "Your wallet, protected",
    body: "Sign-in, a transaction PIN and optional two-factor authentication keep your money safe.",
  },
];

/**
 * First-run welcome. Swipe through what the app does, then get started or skip to browse.
 * Shown once per device; the flag is set when the user leaves this screen.
 */
export default function WelcomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<Slide>>(null);
  const [index, setIndex] = useState(0);

  const leave = (to: "/(tabs)" | "/(auth)/register" | "/(auth)/login") => {
    void markWelcomeSeen();
    router.replace(to);
  };

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const renderSlide: ListRenderItem<Slide> = ({ item }) => {
    const Icon = item.icon;
    return (
      <View style={[styles.slide, { width }]}>
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View pointerEvents="none" style={styles.ring} />
          <View style={styles.iconCircle}>
            <Icon size={52} color="#FFFFFF" />
          </View>
        </LinearGradient>
        <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>{item.body}</Text>
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom + spacing.md }]}>
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <ScLogo width={32} />
          <Text style={[styles.brand, { color: colors.primary }]}>SC Data</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Skip" hitSlop={12} onPress={() => leave("/(tabs)")}>
          <Text style={[styles.skip, { color: colors.textMuted }]}>Skip</Text>
        </Pressable>
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(s) => s.title}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        style={styles.list}
      />

      <View style={styles.dots} accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}>
        {SLIDES.map((s, i) => (
          <Pressable key={s.title} accessibilityRole="button" accessibilityLabel={`Show slide ${i + 1}`} hitSlop={8} onPress={() => listRef.current?.scrollToIndex({ index: i, animated: true })}>
            <View style={[styles.dot, { width: i === index ? 22 : 8, backgroundColor: i === index ? colors.primary : colors.surfaceStrong }]} />
          </Pressable>
        ))}
      </View>

      <View style={styles.actions}>
        <Button title="Get started" icon={ArrowRight} onPress={() => leave("/(auth)/register")} />
        <Pressable accessibilityRole="button" onPress={() => leave("/(auth)/login")} style={styles.signinRow}>
          <Text style={[styles.signin, { color: colors.textMuted }]}>
            Already have an account? <Text style={{ color: colors.primary, fontWeight: "700" }}>Sign in</Text>
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, height: 56 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  brand: { fontSize: fontSize.subtitle, fontWeight: "700" },
  skip: { fontSize: fontSize.body, fontWeight: "600" },
  list: { flex: 1 },
  slide: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.lg, gap: spacing.lg },
  hero: {
    width: "100%",
    height: 280,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  ring: { position: "absolute", width: 260, height: 260, borderRadius: 130, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.12)", top: -90, right: -70 },
  iconCircle: { width: 116, height: 116, borderRadius: 58, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
  title: { fontSize: fontSize.display - 6, fontWeight: "800", textAlign: "center", letterSpacing: -0.3 },
  body: { fontSize: fontSize.body, textAlign: "center", lineHeight: 24, paddingHorizontal: spacing.md },
  dots: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, paddingVertical: spacing.md },
  dot: { height: 8, borderRadius: 4 },
  actions: { paddingHorizontal: spacing.lg, gap: spacing.md },
  signinRow: { alignItems: "center", paddingVertical: spacing.xs },
  signin: { fontSize: fontSize.body },
});
