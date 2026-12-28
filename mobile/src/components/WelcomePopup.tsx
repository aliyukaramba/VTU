import { useEffect, useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Gift } from "lucide-react-native";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { welcomeApi } from "@/api/welcome.api";
import { hasSeenWelcome, markWelcomeSeen } from "@/storage/welcome-seen";
import { useTheme, fontSize, radius, spacing } from "@/theme";

/** The admin's welcome message, shown once in the middle of the home screen to new accounts. */
export function WelcomePopup() {
  const { colors } = useTheme();
  const q = useQuery({ queryKey: ["welcome"], queryFn: welcomeApi.get, staleTime: Infinity, retry: false });
  const [open, setOpen] = useState(false);

  const id = q.data?.id;
  const popup = q.data?.popup;

  useEffect(() => {
    let alive = true;
    if (!id || !popup) return;
    void hasSeenWelcome(id).then((seen) => {
      if (alive && !seen) setOpen(true);
    });
    return () => {
      alive = false;
    };
  }, [id, popup]);

  if (!id || !popup) return null;

  function close() {
    setOpen(false);
    void markWelcomeSeen(id!);
  }

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={[styles.icon, { backgroundColor: colors.successSoft }]}>
            <Gift size={28} color={colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>{popup.title}</Text>
          <Text style={[styles.message, { color: colors.textMuted }]}>{popup.message}</Text>
          {popup.bonusSc > 0 && (
            <View style={[styles.bonus, { backgroundColor: colors.successSoft }]}>
              <Text style={[styles.bonusText, { color: colors.success }]}>Welcome bonus: {popup.bonusSc.toLocaleString("en-NG")} SC</Text>
            </View>
          )}
          <View style={{ height: spacing.lg }} />
          <Button title="Get started" onPress={close} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(11,37,69,0.5)", justifyContent: "center", paddingHorizontal: spacing.lg },
  card: { borderRadius: radius.lg, padding: spacing.lg, alignItems: "center" },
  icon: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", marginBottom: spacing.md },
  title: { fontSize: fontSize.title, fontWeight: "700", textAlign: "center" },
  message: { fontSize: fontSize.body, lineHeight: 22, marginTop: spacing.sm, textAlign: "center" },
  bonus: { marginTop: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  bonusText: { fontSize: fontSize.caption, fontWeight: "700" },
});
