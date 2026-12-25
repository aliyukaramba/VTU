import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useRouter } from "expo-router";
import { Contact } from "lucide-react-native";
import { useBeneficiaries } from "@/query/hooks";
import type { Beneficiary } from "@/api/beneficiaries.api";
import { useTheme, spacing, fontSize, radius } from "@/theme";

/** Quick-pick chips for saved numbers. Hidden until the user has saved at least one. */
export function SavedNumbers({ onPick }: { onPick: (b: Beneficiary) => void }) {
  const { colors } = useTheme();
  const router = useRouter();
  const q = useBeneficiaries();
  const items = q.data ?? [];
  if (items.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={[styles.label, { color: colors.textMuted }]}>Saved numbers</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push("/beneficiaries")} hitSlop={8}>
          <Text style={[styles.manage, { color: colors.primary }]}>Manage</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {items.map((b) => (
          <Pressable
            key={b.id}
            accessibilityRole="button"
            accessibilityLabel={`Use ${b.nickname}`}
            onPress={() => onPick(b)}
            style={({ pressed }) => [styles.chip, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
          >
            <Contact size={14} color={colors.primary} />
            <Text style={[styles.chipText, { color: colors.text }]}>{b.nickname}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, marginBottom: spacing.md },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.3, textTransform: "uppercase" },
  manage: { fontSize: fontSize.caption, fontWeight: "700" },
  row: { gap: spacing.xs, paddingVertical: spacing.xxs },
  chip: { flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1 },
  chipText: { fontSize: fontSize.body, fontWeight: "600" },
});
