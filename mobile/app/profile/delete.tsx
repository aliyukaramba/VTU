import { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Trash2 } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { useToast } from "@/components/Toast";
import { accountApi } from "@/api/account.api";
import { toApiError } from "@/api/errors";
import { useMe } from "@/query/hooks";
import { queryKeys } from "@/query/keys";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { formatKobo } from "@/utils/money";
import { useTheme, spacing, fontSize, radius } from "@/theme";

const schema = z.object({ password: z.string().min(1, "Enter your password to continue.") });
type Values = z.infer<typeof schema>;

const GRACE_DAYS = 30;

export default function DeleteAccountScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const me = useMe();
  const { submitting, run } = useSubmitGuard();
  const [acknowledged, setAcknowledged] = useState(false);
  const { control, handleSubmit, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema) as Resolver<Values>,
    defaultValues: { password: "" },
  });

  const balanceKobo = me.data?.wallet?.balanceKobo ?? 0;
  const hasBalance = balanceKobo > 0;

  const onDelete = handleSubmit((v) => {
    if (hasBalance && !acknowledged) {
      setError("root", { message: "Tick the box to confirm your wallet balance will be lost." });
      return;
    }
    Alert.alert(
      "Delete your account?",
      `Your account will be deleted in ${GRACE_DAYS} days. Sign in again before then to cancel.`,
      [
        { text: "Keep my account", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            run(async () => {
              try {
                await accountApi.requestDeletion({ password: v.password, acknowledgedForfeit: hasBalance && acknowledged });
                await qc.invalidateQueries({ queryKey: queryKeys.me });
                toast.show(`Deletion scheduled. Sign in within ${GRACE_DAYS} days to cancel it.`, "success");
                router.back();
              } catch (err) {
                setError("root", { message: toApiError(err).message });
              }
            }),
        },
      ]
    );
  });

  return (
    <Screen>
      <View style={[styles.warn, { backgroundColor: colors.dangerSoft }]}>
        <Trash2 size={20} color={colors.danger} />
        <Text style={[styles.warnText, { color: colors.danger }]}>
          Deleting your account removes your personal details and closes your login. Transaction amounts and dates are kept for our records.
        </Text>
      </View>
      <Text style={[styles.body, { color: colors.textMuted }]}>
        Your account stays active for {GRACE_DAYS} days after you ask. Sign in during that time to cancel.
      </Text>

      {hasBalance ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: acknowledged }}
          onPress={() => setAcknowledged((a) => !a)}
          style={[styles.check, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <View style={[styles.box, { borderColor: acknowledged ? colors.primary : colors.border, backgroundColor: acknowledged ? colors.primary : "transparent" }]} />
          <Text style={[styles.checkText, { color: colors.text }]}>
            My wallet balance of {formatKobo(balanceKobo)} will be lost when the account is deleted.
          </Text>
        </Pressable>
      ) : null}

      <FormField control={control} name="password" label="Your password" secureTextEntry textContentType="password" />
      {errors.root ? <Text style={[styles.error, { color: colors.danger }]}>{errors.root.message}</Text> : null}
      <Button title="Delete my account" icon={Trash2} variant="danger" onPress={onDelete} loading={submitting} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  warn: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", padding: spacing.md, borderRadius: radius.lg, marginBottom: spacing.md },
  warnText: { flex: 1, fontSize: fontSize.caption, lineHeight: 18 },
  body: { fontSize: fontSize.body, marginBottom: spacing.lg },
  check: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, marginBottom: spacing.md },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2 },
  checkText: { flex: 1, fontSize: fontSize.caption, fontWeight: "600" },
  error: { fontSize: fontSize.caption, marginBottom: spacing.sm },
});
