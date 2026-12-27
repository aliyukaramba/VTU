import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet } from "react-native";
import { Check } from "lucide-react-native";
import { SuccessPop } from "@/components/motion";
import { Text } from "@/components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, radius, fontSize } from "@/theme";

type ToastTone = "success" | "error" | "info";
type ToastApi = { show: (message: string, tone?: ToastTone) => void };

const ToastContext = createContext<ToastApi>({ show: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

/** Lightweight in-app toast. Auto-dismisses after 3.5s; tap to dismiss early. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shake = useRef(new Animated.Value(0)).current;
  const [seq, setSeq] = useState(0);

  const hide = useCallback(() => {
    Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => setToast(null));
  }, [opacity]);

  const show = useCallback(
    (message: string, tone: ToastTone = "info") => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ message, tone });
      setSeq((n) => n + 1);
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
      if (tone === "error") {
        shake.setValue(0);
        Animated.sequence(
          [-8, 8, -6, 6, 0].map((toValue) => Animated.timing(shake, { toValue, duration: 55, useNativeDriver: true }))
        ).start();
      }
      timer.current = setTimeout(hide, 3500);
    },
    [hide, opacity, shake]
  );

  const api = useMemo(() => ({ show }), [show]);
  const bg = toast?.tone === "error" ? colors.danger : toast?.tone === "success" ? colors.success : colors.primary;

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? (
        <Animated.View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 8, opacity, transform: [{ translateX: shake }] }]}>
          <Pressable accessibilityRole="alert" onPress={hide} style={[styles.toast, { backgroundColor: bg }]}>
            {toast.tone === "success" ? (
              <SuccessPop key={seq}>
                <Check size={18} color="#FFFFFF" />
              </SuccessPop>
            ) : null}
            <Text style={[styles.text, { flexShrink: 1 }]}>{toast.message}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16, zIndex: 999 },
  toast: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 16, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  text: { color: "#FFFFFF", fontSize: fontSize.body, fontWeight: "600" },
});
