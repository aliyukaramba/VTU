import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { useTheme, fontSize, radius, spacing } from "@/theme";

type Props = { visible: boolean; summary: string; onConfirm: () => void; onCancel: () => void };

/** Purchase confirmation sheet with the exact summary, replacing the system dialog. */
export function ConfirmModal({ visible, summary, onConfirm, onCancel }: Props) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel} accessibilityLabel="Dismiss">
        <Pressable style={[styles.card, { backgroundColor: colors.surface }]} onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={[styles.title, { color: colors.text }]}>Confirm purchase</Text>
          <Text style={[styles.summary, { color: colors.textMuted }]}>{summary}</Text>
          <View style={{ height: spacing.lg }} />
          <Button title="Pay now" onPress={onConfirm} />
          <Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancel}>
            <Text style={[styles.cancelText, { color: colors.primary }]}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(11,37,69,0.45)", justifyContent: "flex-end" },
  card: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  handle: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: "rgba(128,128,128,0.4)", marginBottom: spacing.md },
  title: { fontSize: fontSize.title, fontWeight: "700" },
  summary: { fontSize: fontSize.body, lineHeight: 22, marginTop: spacing.sm },
  cancel: { alignItems: "center", paddingVertical: spacing.md },
  cancelText: { fontSize: fontSize.body, fontWeight: "600" },
});
