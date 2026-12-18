import { useEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { Screen } from "@/components/Screen";
import { useToast } from "@/components/Toast";
import { biometricsAvailable, confirmWithBiometrics } from "@/security/biometrics";
import {
  isAppLockOn,
  isPayBiometricOn,
  setAppLockOn,
  setPayBiometricOn,
} from "@/storage/biometric";
import { useTheme, fontSize, spacing } from "@/theme";

export default function BiometricsScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [appLock, setAppLock] = useState(false);
  const [payBio, setPayBio] = useState(false);

  useEffect(() => {
    biometricsAvailable().then(setAvailable);
    isAppLockOn().then(setAppLock);
    isPayBiometricOn().then(setPayBio);
  }, []);

  // Turning a feature on needs a real biometric check first, so nobody else can switch it on from this phone.
  const change = async (which: "lock" | "pay", next: boolean) => {
    if (next) {
      const ok = await confirmWithBiometrics(which === "lock" ? "Turn on app lock" : "Turn on biometric payments");
      if (!ok) {
        toast.show("Turned off because the check didn't pass.", "info");
        return;
      }
    }
    if (which === "lock") {
      await setAppLockOn(next);
      setAppLock(next);
    } else {
      await setPayBiometricOn(next);
      setPayBio(next);
    }
  };

  return (
    <Screen>
      {available === false ? (
        <Text style={[styles.note, { color: colors.textMuted }]}>
          This phone has no Face ID or fingerprint set up. Add one in your phone's settings, then come back here.
        </Text>
      ) : null}

      <Row
        label="Unlock with Face ID or fingerprint"
        description="Ask for Face ID or your fingerprint when you open the app, or come back to it after a minute away. Your password is still the fallback."
        value={appLock}
        disabled={available !== true}
        onChange={(v) => change("lock", v)}
      />

      <Row
        label="Confirm payments with Face ID or fingerprint"
        description="After your next successful payment, your PIN is saved on this phone, behind Face ID or fingerprint. Turning this off, or changing your PIN, removes it."
        value={payBio}
        disabled={available !== true}
        onChange={(v) => change("pay", v)}
      />
    </Screen>
  );
}

function Row({ label, description, value, disabled, onChange }: { label: string; description: string; value: boolean; disabled: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <View style={styles.text}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.description, { color: colors.textMuted }]}>{description}</Text>
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.border }}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: fontSize.body, lineHeight: 20, marginBottom: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  text: { flex: 1, gap: spacing.xxs },
  label: { fontSize: fontSize.body, fontWeight: "600" },
  description: { fontSize: fontSize.caption, lineHeight: 18 },
});
