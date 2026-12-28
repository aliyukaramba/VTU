import { useEffect, useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Gift, PartyPopper } from "lucide-react-native";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { welcomeApi } from "@/api/welcome.api";
import { toApiError } from "@/api/errors";
import { hasSeenWelcome, markWelcomeSeen } from "@/storage/welcome-seen";
import { useTheme, fontSize, radius, spacing } from "@/theme";

/**
 * The admin's welcome message, shown once in the middle of the home screen to new accounts.
 * With the bonus on, it has a Claim button, then a congratulations screen with the amount.
 */
export function WelcomePopup() {
  const { colors } = useTheme();
  const router = useRouter();
  const q = useQuery({ queryKey: ["welcome"], queryFn: welcomeApi.get, staleTime: Infinity, retry: false });
  const [open, setOpen] = useState(false);
  const [claimedSc, setClaimedSc] = useState<number | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
  const bonus = popup.bonus;
  const fmt = (n: number) => n.toLocaleString("en-NG");

  function finish() {
    setOpen(false);
    void markWelcomeSeen(id!);
  }

  async function claim() {
    setClaiming(true);
    setError(null);
    try {
      const res = await welcomeApi.claim();
      setClaimedSc(res.amountSc);
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setClaiming(false);
    }
  }

  const congrats = claimedSc !== null;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={[styles.icon, { backgroundColor: colors.successSoft }]}>
            {congrats ? <PartyPopper size={28} color={colors.success} /> : <Gift size={28} color={colors.primary} />}
          </View>

          {congrats ? (
            <>
              <Text style={[styles.title, { color: colors.text }]}>Congratulations!</Text>
              <Text style={[styles.message, { color: colors.textMuted }]}>
                <Text style={{ color: colors.success, fontWeight: "700" }}>{fmt(claimedSc!)} SC</Text> has been added to your SC wallet.
              </Text>
              <View style={{ height: spacing.lg }} />
              <Button title="Done" onPress={finish} />
            </>
          ) : (
            <>
              <Text style={[styles.title, { color: colors.text }]}>{popup.title}</Text>
              <Text style={[styles.message, { color: colors.textMuted }]}>{popup.message}</Text>
              {bonus && (
                <View style={[styles.bonus, { backgroundColor: colors.successSoft }]}>
                  <Text style={[styles.bonusText, { color: colors.success }]}>Welcome bonus: {fmt(bonus.amountSc)} SC</Text>
                </View>
              )}
              {error && <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>}
              <View style={{ height: spacing.lg }} />
              {bonus ? (
                <>
                  {bonus.canClaim ? (
                    <Button title={claiming ? "Adding…" : `Claim ${fmt(bonus.amountSc)} SC`} onPress={claim} loading={claiming} />
                  ) : (
                    <>
                      <Text style={[styles.message, { color: colors.textMuted, marginTop: 0, marginBottom: spacing.md }]}>
                        Verify your email address to claim your bonus.
                      </Text>
                      <Button
                        title="Verify email"
                        onPress={() => {
                          setOpen(false);
                          router.push("/profile/verify");
                        }}
                      />
                    </>
                  )}
                  <Button title="Maybe later" variant="ghost" onPress={() => setOpen(false)} />
                </>
              ) : (
                <Button title="Get started" onPress={finish} />
              )}
            </>
          )}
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
  error: { fontSize: fontSize.caption, marginTop: spacing.sm, textAlign: "center" },
});
