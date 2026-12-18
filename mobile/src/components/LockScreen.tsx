import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Fingerprint } from "lucide-react-native";
import { Button } from "@/components/Button";
import { ScLogo } from "@/components/ScLogo";
import { confirmWithBiometrics } from "@/security/biometrics";
import { useAuthStore } from "@/store/auth.store";
import { useTheme, fontSize, spacing } from "@/theme";

/** Shown instead of the app when a signed-in session is locked. Biometrics open it; the password is the fallback. */
export function LockScreen() {
  const { colors } = useTheme();
  const unlock = useAuthStore((s) => s.unlock);
  const signOut = useAuthStore((s) => s.signOut);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const tryUnlock = useCallback(async () => {
    setBusy(true);
    const ok = await confirmWithBiometrics("Unlock SC Data");
    setBusy(false);
    if (ok) unlock();
    else setFailed(true);
  }, [unlock]);

  useEffect(() => {
    tryUnlock();
  }, [tryUnlock]);

  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <ScLogo width={96} />
      <Text style={[styles.title, { color: colors.text }]}>Unlock to continue</Text>
      {failed ? (
        <Text accessibilityRole="alert" style={[styles.hint, { color: colors.textMuted }]}>
          That didn't work. Try again, or sign in with your password.
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Unlock" icon={Fingerprint} onPress={tryUnlock} loading={busy} />
        <Button title="Sign in with password" variant="ghost" onPress={() => signOut()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg, gap: spacing.md },
  title: { fontSize: fontSize.title, fontWeight: "700" },
  hint: { fontSize: fontSize.body, textAlign: "center", lineHeight: 20 },
  actions: { alignSelf: "stretch", gap: spacing.sm, marginTop: spacing.md },
});
