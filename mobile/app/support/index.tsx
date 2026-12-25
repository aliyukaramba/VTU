import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { TextInput } from "@/components/TextInput";
import { Text } from "@/components/Text";
import { router, useLocalSearchParams } from "expo-router";
import { ChevronRight, Plus } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { supportApi, type SupportTicket } from "@/api/support.api";
import { toApiError } from "@/api/errors";
import { useTheme, spacing, fontSize, radius } from "@/theme";

export default function SupportScreen() {
  const { colors } = useTheme();
  const [tickets, setTickets] = useState<SupportTicket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const params = useLocalSearchParams<{ reference?: string }>();

  const load = useCallback(async () => {
    try {
      setError(null);
      setTickets(await supportApi.list());
    } catch (err) {
      setError(toApiError(err).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Opened from a receipt's Report button: open the form with the reference filled in.
  useEffect(() => {
    if (!params.reference) return;
    setSubject(`Transaction issue (${params.reference})`);
    setMessage(`Please look into transaction reference ${params.reference}.`);
    setShowForm(true);
  }, [params.reference]);

  async function submit() {
    setCreating(true);
    setError(null);
    try {
      const ticket = await supportApi.create(subject.trim());
      await supportApi.reply(ticket.id, message.trim());
      setSubject("");
      setMessage("");
      setShowForm(false);
      await load();
      router.push(`/support/${ticket.id}`);
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setCreating(false);
    }
  }

  const input = [styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }];

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Help & support</Text>
        <Text style={[styles.sub, { color: colors.textMuted }]}>Tell us what went wrong and we'll reply here.</Text>
      </View>

      {!showForm ? (
        <Button title="New ticket" icon={Plus} onPress={() => setShowForm(true)} />
      ) : (
        <Card>
          <Text style={[styles.label, { color: colors.textMuted }]}>Subject</Text>
          <TextInput style={input} value={subject} onChangeText={setSubject} maxLength={200} placeholder="e.g. Airtime not received" placeholderTextColor={colors.textMuted} />
          <Text style={[styles.label, { color: colors.textMuted, marginTop: spacing.md }]}>Message</Text>
          <TextInput
            style={[...input, styles.multiline]}
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={2000}
            placeholder="Describe the problem, and include the phone number or reference if you have it."
            placeholderTextColor={colors.textMuted}
          />
          <View style={{ height: spacing.md }} />
          <Button
            title="Send"
            loading={creating}
            disabled={subject.trim().length < 3 || message.trim().length === 0}
            onPress={submit}
          />
          <Pressable onPress={() => setShowForm(false)} style={{ alignSelf: "center", marginTop: spacing.md }}>
            <Text style={{ color: colors.textMuted }}>Cancel</Text>
          </Pressable>
        </Card>
      )}

      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}

      <Text style={[styles.section, { color: colors.text }]}>Your tickets</Text>
      {tickets === null && !error ? <Text style={{ color: colors.textMuted }}>Loading…</Text> : null}
      {tickets?.length === 0 ? <Text style={{ color: colors.textMuted }}>You haven't opened any tickets yet.</Text> : null}
      <View style={{ gap: spacing.sm }}>
      {tickets?.map((t) => (
        <Card key={t.id} onPress={() => router.push(`/support/${t.id}`)} accessibilityLabel={`Open ticket ${t.subject}`}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.ticketSubject, { color: colors.text }]} numberOfLines={1}>{t.subject}</Text>
              <Text style={{ color: colors.textMuted, fontSize: fontSize.caption }}>
                {t.status === "CLOSED" ? "Closed" : "Open"} · {new Date(t.createdAt).toLocaleDateString("en-NG")}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </View>
        </Card>
      ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xxs, marginBottom: spacing.md },
  title: { fontSize: fontSize.title, fontWeight: "700" },
  sub: { fontSize: fontSize.body },
  label: { fontSize: fontSize.caption, marginBottom: spacing.xs },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontSize: fontSize.body },
  multiline: { minHeight: 110, textAlignVertical: "top" },
  error: { marginTop: spacing.md },
  section: { fontSize: fontSize.subtitle, fontWeight: "700", marginTop: spacing.xl, marginBottom: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  ticketSubject: { fontSize: fontSize.body, fontWeight: "600" },
});
