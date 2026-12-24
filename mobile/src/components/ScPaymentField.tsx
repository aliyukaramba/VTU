import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { TextInput } from "@/components/TextInput";
import { Text } from "@/components/Text";
import { useReferrals } from "@/query/hooks";
import { useTheme, spacing, fontSize, radius } from "@/theme";

/**
 * Lets the buyer pay part of a purchase with SC (1 SC = ₦1). Reports the whole-SC amount through
 * `onChange` (0 when SC isn't used). Renders nothing when the user has no SC.
 */
export function ScPaymentField({ priceNaira, onChange }: { priceNaira: number; onChange: (scAmount: number) => void }) {
  const { colors } = useTheme();
  const referrals = useReferrals();
  const [useSc, setUseSc] = useState(false);
  const [scText, setScText] = useState("");

  const balance = referrals.data?.sc.balanceSc ?? 0;
  const frozen = referrals.data?.sc.isFrozen ?? false;
  const maxSc = Math.max(0, Math.min(balance, Math.floor(priceNaira)));
  const requested = useSc ? Math.min(Math.max(0, Math.floor(Number(scText) || 0)), maxSc) : 0;

  useEffect(() => {
    onChange(requested);
    // Only the value matters to the parent; the setter itself is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested]);

  if (!referrals.data) return null;
  const hasSc = balance > 0;

  if (frozen) {
    return <Text style={[styles.note, { color: colors.textMuted }]}>SC payments are paused on your account. Contact support if you think this is a mistake.</Text>;
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: useSc, disabled: !hasSc }}
        disabled={!hasSc}
        accessibilityLabel="Pay part with SC"
        onPress={() => {
          const next = !useSc;
          setUseSc(next);
          setScText(next ? String(maxSc) : "");
        }}
        style={[styles.row, !hasSc && { opacity: 0.5 }]}
      >
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <Text style={[styles.title, { color: colors.text }]}>Pay part with SC</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            {hasSc ? `You have ${balance} SC (1 SC = ₦1)` : "You have 0 SC. Refer friends to earn SC."}
          </Text>
        </View>
        <View style={[styles.pill, { backgroundColor: useSc ? colors.primary : colors.accentSoft }]}>
          <Text style={{ color: useSc ? colors.primaryText : colors.primary, fontWeight: "700", fontSize: fontSize.caption }}>{useSc ? "On" : "Use SC"}</Text>
        </View>
      </Pressable>

      {useSc ? (
        <View style={{ gap: spacing.xs, marginTop: spacing.sm }}>
          <Text style={[styles.sub, { color: colors.textMuted }]}>SC to use (max {maxSc})</Text>
          <TextInput
            accessibilityLabel="SC to use"
            keyboardType="number-pad"
            value={scText}
            onChangeText={setScText}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBackground }]}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { fontSize: fontSize.body, fontWeight: "700" },
  sub: { fontSize: fontSize.caption },
  pill: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: spacing.md, fontSize: fontSize.body },
  note: { fontSize: fontSize.caption },
});
