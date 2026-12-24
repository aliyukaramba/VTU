import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { giveawayApi } from "@/api/giveaway.api";
import { toApiError } from "@/api/errors";
import { formatKobo } from "@/utils/money";
import { useTheme, spacing, fontSize } from "@/theme";

const FINAL = new Set(["COMPLETED", "PARTIALLY_COMPLETED", "FAILED"]);

const TITLES: Record<string, string> = {
  COMPLETED: "Send completed",
  PARTIALLY_COMPLETED: "Send partly completed",
  FAILED: "Send failed",
};

/** Works through the giveaway one batch at a time until the server reports a final status. */
export default function GiveawayProgressScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { id, recipients, total } = useLocalSearchParams<{ id: string; recipients?: string; total?: string }>();
  const recipientCount = Number(recipients ?? 0);
  const totalKobo = Number(total ?? 0);

  const [status, setStatus] = useState("PENDING");
  const [processed, setProcessed] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function tick() {
      try {
        const res = await giveawayApi.process(id);
        if (cancelled) return;
        setError(null);
        setProcessed((n) => n + res.succeeded + res.failed);
        setStatus(res.giveawayStatus);
        if (!FINAL.has(res.giveawayStatus)) timer = setTimeout(tick, 1500);
      } catch (err) {
        if (cancelled) return;
        const e = toApiError(err);
        setError(e.message);
        // Client errors (e.g. session expired) won't fix themselves, so stop retrying.
        if (e.status === null || e.status >= 500) timer = setTimeout(tick, 3000);
      }
    }

    tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [id]);

  const done = FINAL.has(status);

  return (
    <Screen>
      <Card style={styles.card}>
        {done ? (
          <Text style={[styles.title, { color: colors.text }]}>{TITLES[status]}</Text>
        ) : (
          <>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={[styles.title, { color: colors.text }]}>Sending to your recipients…</Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>
              {processed} of {recipientCount} processed
            </Text>
          </>
        )}
        <Text style={[styles.body, { color: colors.textMuted }]}>
          {recipientCount} recipients · {formatKobo(totalKobo)} total
        </Text>
        {error ? <Text accessibilityRole="alert" style={[styles.body, { color: colors.danger }]}>{error}</Text> : null}
      </Card>

      {done ? <Button title="Back to services" variant="secondary" onPress={() => router.replace("/(tabs)/services")} style={{ marginTop: spacing.md }} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: "center", padding: spacing.xl, gap: spacing.sm },
  title: { fontSize: fontSize.subtitle, fontWeight: "800", textAlign: "center" },
  body: { fontSize: fontSize.body, lineHeight: 21, textAlign: "center" },
});
