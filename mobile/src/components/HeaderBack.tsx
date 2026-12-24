import { Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useTheme } from "@/theme";

/** Back chevron for the page header. The header already draws its own circle around it, so this adds no background. */
export function HeaderBack() {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      hitSlop={8}
      onPress={() => router.back()}
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.7 }]}
    >
      <ChevronLeft size={20} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
});
