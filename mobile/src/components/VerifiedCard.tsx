import { View, StyleSheet } from "react-native";
import { Text } from "@/components/Text";
import { CheckCircle2 } from "lucide-react-native";
import { Card } from "./Card";
import { useTheme, spacing, fontSize } from "@/theme";

/** Shows the name the provider returned for a meter or smartcard, so the user can confirm it before paying. */
export function VerifiedCard({ title, rows }: { title: string; rows: { label: string; value: string }[] }) {
  const { colors } = useTheme();
  return (
    <Card style={{ marginTop: spacing.md, gap: spacing.xs }}>
      <View style={styles.head}>
        <CheckCircle2 size={18} color={colors.success} />
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      </View>
      {rows.map((r) => (
        <View key={r.label} style={styles.row}>
          <Text style={[styles.label, { color: colors.textMuted }]}>{r.label}</Text>
          <Text style={[styles.value, { color: colors.text }]}>{r.value}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginBottom: spacing.xxs },
  title: { fontSize: fontSize.body, fontWeight: "800" },
  row: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
  label: { fontSize: fontSize.body },
  value: { fontSize: fontSize.body, fontWeight: "600", flexShrink: 1, textAlign: "right" },
});
