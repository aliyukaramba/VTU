import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { TextInput } from "@/components/TextInput";
import { Text } from "@/components/Text";
import { Stack, useLocalSearchParams } from "expo-router";
import { Screen } from "@/components/Screen";
import { Button } from "@/components/Button";
import { supportApi, type SupportMessage, type SupportTicket } from "@/api/support.api";
import { toApiError } from "@/api/errors";
import { useTheme, spacing, radius, fontSize } from "@/theme";

export default function SupportTicketScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await supportApi.get(id);
      setTicket(res.ticket);
      setMessages(res.messages);
      setError(null);
    } catch (err) {
      setError(toApiError(err).message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const closed = ticket?.status === "CLOSED";

  async function send() {
    setSending(true);
    setError(null);
    try {
      await supportApi.reply(id, reply.trim());
      setReply("");
      await load();
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: ticket?.subject ?? "Ticket" }} />
      <ScrollView contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.lg }}>
        {messages.map((m) => {
          const mine = m.authorType === "CUSTOMER";
          return (
            <View
              key={m.id}
              style={[
                styles.bubble,
                mine ? styles.mine : styles.theirs,
                { backgroundColor: mine ? colors.primary : colors.surface },
              ]}
            >
              <Text style={{ color: mine ? "#FFFFFF" : colors.text, fontSize: fontSize.body }}>{m.body}</Text>
              <Text style={{ color: mine ? "#FFFFFFCC" : colors.textMuted, fontSize: fontSize.caption, marginTop: spacing.xxs }}>
                {mine ? "You" : "Support"} · {new Date(m.createdAt).toLocaleString("en-NG")}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}

      {closed ? (
        <Text style={{ color: colors.textMuted, textAlign: "center", marginTop: spacing.md }}>This ticket is closed.</Text>
      ) : (
        <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
          <TextInput
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
            value={reply}
            onChangeText={setReply}
            multiline
            maxLength={2000}
            placeholder="Write a reply"
            placeholderTextColor={colors.textMuted}
          />
          <Button title="Send reply" loading={sending} disabled={reply.trim().length === 0} onPress={send} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bubble: { maxWidth: "82%", padding: spacing.md, borderRadius: radius.lg },
  mine: { alignSelf: "flex-end", borderBottomRightRadius: 4 },
  theirs: { alignSelf: "flex-start", borderBottomLeftRadius: 4 },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingHorizontal: spacing.md, paddingVertical: 12, minHeight: 60, textAlignVertical: "top", fontSize: fontSize.body },
  error: { marginTop: spacing.sm },
});
