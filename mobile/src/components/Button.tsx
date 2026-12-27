import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import Animated from "react-native-reanimated";
import { usePressScale } from "@/components/motion";
import { Text } from "@/components/Text";
import * as Haptics from "expo-haptics";
import type { LucideIcon } from "lucide-react-native";
import { useTheme, radius, fontSize, spacing } from "@/theme";

type Props = {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  fullWidth?: boolean;
  style?: ViewStyle;
  accessibilityHint?: string;
};

export function Button({ title, onPress, variant = "primary", loading, disabled, icon: Icon, fullWidth = true, style, accessibilityHint }: Props) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const bg =
    variant === "primary" ? colors.primary : variant === "danger" ? colors.danger : variant === "secondary" ? colors.accentSoft : "transparent";
  const fg =
    variant === "primary" || variant === "danger" ? colors.primaryText : variant === "secondary" ? colors.primary : colors.primary;

  const press = usePressScale(0.97);

  return (
    <Animated.View style={[press.style, { alignSelf: fullWidth ? "stretch" : "flex-start" }]}>
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      accessibilityHint={accessibilityHint}
      disabled={isDisabled}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.base,
        { backgroundColor: isDisabled ? colors.disabled : bg, alignSelf: fullWidth ? "stretch" : "flex-start" },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {Icon ? <Icon size={18} color={fg} /> : null}
          <Text style={[styles.label, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 52, borderRadius: radius.pill, paddingHorizontal: spacing.md, justifyContent: "center", alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  label: { fontSize: fontSize.subtitle, fontWeight: "600" },
});
