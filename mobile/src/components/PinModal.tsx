import { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Delete } from "lucide-react-native";
import { spacing } from "@/theme";

const MIN_LENGTH = 4;
const MAX_LENGTH = 6;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];
const NAVY_DARK = "#0B2545";
const CYAN = "#16BAC6";

type Props = { visible: boolean; busy: boolean; error: string | null; onCancel: () => void; onSubmit: (pin: string) => void };

/** Transaction PIN prompt on a dark navy keypad, as in the mockup. */
export function PinModal({ visible, busy, error, onCancel, onSubmit }: Props) {
  const insets = useSafeAreaInsets();
  const [pin, setPin] = useState("");
  const tooShort = pin.length < MIN_LENGTH || busy;

  const press = (key: string) => {
    if (key === "") return;
    if (key === "back") {
      setPin((p) => p.slice(0, -1));
      return;
    }
    setPin((p) => (p.length < MAX_LENGTH ? p + key : p));
  };
  const confirm = () => {
    if (tooShort) return;
    const value = pin;
    setPin("");
    onSubmit(value);
  };
  const cancel = () => {
    setPin("");
    onCancel();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={cancel}>
      <View style={[styles.screen, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable accessibilityRole="button" onPress={cancel} hitSlop={12} style={styles.cancelWrap}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>Enter transaction PIN</Text>
        <Text style={styles.sub}>Enter your PIN to confirm this payment.</Text>
        <View style={styles.dots} accessibilityLabel={`${pin.length} digits entered`}>
          {Array.from({ length: MAX_LENGTH }).map((_, i) => (
            <View key={i} style={[styles.dot, i < pin.length && styles.dotFilled]} />
          ))}
        </View>
        <Text style={styles.error}>{error ?? " "}</Text>
        <View style={styles.pad}>
          {KEYS.map((key, i) =>
            key === "" ? (
              <View key={i} style={styles.keyEmpty} />
            ) : (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={key === "back" ? "Delete" : key}
                onPress={() => press(key)}
                style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
              >
                {key === "back" ? <Delete size={26} color="#FFFFFF" /> : <Text style={styles.keyText}>{key}</Text>}
              </Pressable>
            )
          )}
        </View>
        <Pressable accessibilityRole="button" onPress={confirm} disabled={tooShort} style={[styles.confirm, tooShort && { opacity: 0.4 }]}>
          <Text style={styles.confirmText}>{busy ? "Processing…" : "Confirm payment"}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: NAVY_DARK, paddingHorizontal: spacing.lg },
  cancelWrap: { alignSelf: "flex-start" },
  cancel: { color: CYAN, fontSize: 17, fontWeight: "600" },
  title: { color: "#FFFFFF", fontSize: 22, fontWeight: "700", textAlign: "center", marginTop: spacing.xl },
  sub: { color: "rgba(255,255,255,0.7)", fontSize: 15, textAlign: "center", marginTop: spacing.xs },
  dots: { flexDirection: "row", justifyContent: "center", gap: 14, marginTop: spacing.xl },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.5)" },
  dotFilled: { backgroundColor: CYAN, borderColor: CYAN },
  error: { color: "#FF8A80", fontSize: 14, textAlign: "center", marginTop: spacing.sm, minHeight: 20 },
  pad: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 14, marginTop: spacing.md, paddingHorizontal: 12 },
  key: { width: 78, height: 78, borderRadius: 39, backgroundColor: "rgba(255,255,255,0.08)", alignItems: "center", justifyContent: "center" },
  keyPressed: { backgroundColor: "rgba(255,255,255,0.18)" },
  keyEmpty: { width: 78, height: 78 },
  keyText: { color: "#FFFFFF", fontSize: 28, fontWeight: "500" },
  confirm: { marginTop: "auto", height: 56, borderRadius: 999, backgroundColor: CYAN, alignItems: "center", justifyContent: "center" },
  confirmText: { color: NAVY_DARK, fontSize: 17, fontWeight: "700" },
});
