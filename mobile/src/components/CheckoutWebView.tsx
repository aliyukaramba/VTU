import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { WebView, type WebViewNavigation } from "react-native-webview";
import { X } from "lucide-react-native";
import { useTheme, spacing, fontSize } from "@/theme";

type Props = {
  /** Payment page to show. Null hides the sheet. */
  url: string | null;
  /** When the payment page navigates to a URL starting with this, checkout is finished. */
  doneUrlPrefix: string;
  /** Called once when the payment page reaches the done URL. The caller then polls for the outcome. */
  onDone: () => void;
  /** Called when the user closes the sheet. Polling still decides the outcome. */
  onClose: () => void;
};

/**
 * Payment page shown inside the app (a native WebView in a page sheet), not in the browser.
 * It stays on-screen until the payment page reaches our callback URL or the user closes it.
 */
export function CheckoutWebView({ url, doneUrlPrefix, onDone, onClose }: Props) {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const finished = useRef(false);

  // A new payment starts a fresh session.
  useEffect(() => {
    finished.current = false;
    setLoading(true);
  }, [url]);

  const handleRequest = (req: WebViewNavigation) => {
    if (req.url.startsWith(doneUrlPrefix)) {
      if (!finished.current) {
        finished.current = true;
        onDone();
      }
      return false; // Don't load the web callback page inside the app.
    }
    return true;
  };

  return (
    <Modal visible={!!url} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>Secure payment</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close payment">
            <X size={22} color={colors.text} />
          </Pressable>
        </View>
        {url ? (
          <View style={styles.webWrap}>
            <WebView
              source={{ uri: url }}
              onLoadStart={() => setLoading(true)}
              onLoadEnd={() => setLoading(false)}
              onShouldStartLoadWithRequest={handleRequest}
              javaScriptEnabled
              domStorageEnabled
              sharedCookiesEnabled
              thirdPartyCookiesEnabled
            />
            {loading ? <ActivityIndicator style={StyleSheet.absoluteFill} color={colors.primary} /> : null}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: fontSize.subtitle, fontWeight: "700" },
  webWrap: { flex: 1 },
});
