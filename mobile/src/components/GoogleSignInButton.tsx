import { Pressable, StyleSheet } from "react-native";
import { Text } from "@/components/Text";
import { CircleUserRound } from "lucide-react-native";
import { useTheme, fontSize, radius, spacing } from "@/theme";
import { useToast } from "@/components/Toast";

/**
 * Outlined "Sign in with Google" button. Not wired to Google yet: pressing it tells the user it is coming soon.
 */
export function GoogleSignInButton({ label = "Sign in with Google" }: { label?: string }) {
  const { colors } = useTheme();
  const toast = useToast();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => toast.show("Google sign-in is coming soon.", "info")}
      style={({ pressed }) => [styles.button, { borderColor: colors.border, backgroundColor: colors.surface, opacity: pressed ? 0.8 : 1 }]}
    >
      <CircleUserRound size={20} color={colors.primary} />
      <Text style={[styles.text, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    minHeight: 52,
    paddingVertical: spacing.sm,
  },
  text: { fontSize: fontSize.body, fontWeight: "600" },
});
