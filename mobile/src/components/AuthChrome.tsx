import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Link } from "expo-router";
import { useTheme, fontSize, radius, spacing } from "@/theme";
import { ScLogo } from "@/components/ScLogo";

/** Logo in a rounded white tile, with a title and subtitle, at the top of the sign-in and sign-up screens. */
export function AuthHeader({ title, subtitle }: { title: string; subtitle: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      <View style={[styles.logoTile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <ScLogo width={48} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>
    </View>
  );
}

/** Sign In / Create Account switch. The active side is highlighted; the other side is a link. */
export function AuthSwitch({ active }: { active: "signIn" | "signUp" }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.switch, { backgroundColor: colors.surfaceStrong }]}>
      {active === "signIn" ? (
        <View style={[styles.switchItem, { backgroundColor: colors.surface }]}>
          <Text style={[styles.switchText, { color: colors.text }]}>Sign In</Text>
        </View>
      ) : (
        <Link href="/(auth)/login" asChild>
          <Pressable accessibilityRole="link" style={styles.switchItem}>
            <Text style={[styles.switchText, { color: colors.textMuted }]}>Sign In</Text>
          </Pressable>
        </Link>
      )}
      {active === "signUp" ? (
        <View style={[styles.switchItem, { backgroundColor: colors.surface }]}>
          <Text style={[styles.switchText, { color: colors.text }]}>Create Account</Text>
        </View>
      ) : (
        <Link href="/(auth)/register" asChild>
          <Pressable accessibilityRole="link" style={styles.switchItem}>
            <Text style={[styles.switchText, { color: colors.textMuted }]}>Create Account</Text>
          </Pressable>
        </Link>
      )}
    </View>
  );
}

/** The white card that holds the form. */
export function AuthCard({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>{children}</View>;
}

/** "OR CONTINUE WITH" divider above the social sign-in button. */
export function OrDivider({ label = "Or continue with" }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.divider}>
      <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
      <Text style={[styles.dividerText, { color: colors.textMuted }]}>{label.toUpperCase()}</Text>
      <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: "center", paddingTop: spacing.xl, paddingBottom: spacing.lg, gap: spacing.xxs },
  logoTile: { width: 80, height: 80, borderRadius: radius.lg, borderWidth: 1, alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
  title: { fontSize: fontSize.title, fontWeight: "800", textAlign: "center" },
  subtitle: { fontSize: fontSize.caption, textAlign: "center" },
  switch: { flexDirection: "row", borderRadius: radius.md, padding: 4, marginBottom: spacing.lg },
  switchItem: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: spacing.xs, borderRadius: radius.sm },
  switchText: { fontSize: fontSize.caption, fontWeight: "700" },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, marginBottom: spacing.lg },
  divider: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginVertical: spacing.md },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { fontSize: fontSize.caption, fontWeight: "600", letterSpacing: 0.5 },
});
