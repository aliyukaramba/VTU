import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Mail, ShieldCheck } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { useInvalidateAfterMoney, useMe } from "@/query/hooks";
import { accountApi } from "@/api/account.api";
import { toApiError } from "@/api/errors";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useToast } from "@/components/Toast";
import { useTheme, fontSize, spacing } from "@/theme";

const codeSchema = z.object({ code: z.string().trim().min(4, "Enter the code we emailed you.").max(12) });
type CodeValues = { code: string };

export default function VerifyScreen() {
  const { colors } = useTheme();
  const me = useMe();
  const toast = useToast();
  const invalidate = useInvalidateAfterMoney();
  const [codeSent, setCodeSent] = useState(false);
  const { submitting, run } = useSubmitGuard();
  const sendGuard = useSubmitGuard();
  const { control, handleSubmit, setError, formState: { errors } } = useForm<CodeValues>({
    resolver: zodResolver(codeSchema) as Resolver<CodeValues>,
    defaultValues: { code: "" },
  });

  const account = me.data?.account;

  const onSend = () =>
    sendGuard.run(async () => {
      try {
        await accountApi.sendVerificationCode("EMAIL");
        setCodeSent(true);
        toast.show("We've sent a code to your email.", "success");
      } catch (err) {
        toast.show(toApiError(err).message, "error");
      }
    });

  const onConfirm = handleSubmit((v) =>
    run(async () => {
      try {
        await accountApi.confirmVerificationCode("EMAIL", v.code);
        await invalidate();
        toast.show("Email verified.", "success");
      } catch (err) {
        setError("root", { message: toApiError(err).message });
      }
    })
  );

  if (me.isLoading) return <Screen><SkeletonCard lines={3} /></Screen>;
  if (me.isError) return <ErrorState error={me.error} onRetry={() => me.refetch()} />;

  return (
    <Screen>
      <Card style={{ gap: spacing.xs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
          <Mail size={18} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>Email verification</Text>
        </View>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          {account?.emailVerified ? "Your email is verified." : `We'll send a code to ${account?.email ?? "your email"}.`}
        </Text>
      </Card>

      {!account?.emailVerified ? (
        <>
          <Button title={codeSent ? "Resend code" : "Send code"} variant="secondary" onPress={onSend} loading={sendGuard.submitting} style={{ marginTop: spacing.md }} />
          {codeSent ? (
            <View style={{ marginTop: spacing.md }}>
              <FormField control={control} name="code" label="Verification code" keyboardType="number-pad" error={errors.code?.message} />
              {errors.root ? <Text style={[styles.error, { color: colors.danger }]}>{errors.root.message}</Text> : null}
              <Button title="Confirm code" onPress={onConfirm} loading={submitting} />
            </View>
          ) : null}
        </>
      ) : null}

      <Card style={{ marginTop: spacing.xl, gap: spacing.xs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
          <ShieldCheck size={18} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>Two-factor sign-in</Text>
        </View>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          {account ? (account.twoFactorEnabled ? "On. Sign-in asks for a code from your authenticator app." : "Off.") : ""}{" "}
          Turning it on or off is done on the SC Data website for now. Your sign-in will ask for a code once it's on.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.body, fontWeight: "800" },
  body: { fontSize: fontSize.body, lineHeight: 21 },
  error: { fontSize: fontSize.body, marginBottom: spacing.md },
});
