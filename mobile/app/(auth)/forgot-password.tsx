import { StyleSheet } from "react-native";
import { Text } from "@/components/Text";
import { Link, useRouter } from "expo-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { authApi } from "@/api/auth.api";
import { toApiError } from "@/api/errors";
import { forgotSchema } from "@/validation/schemas";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useToast } from "@/components/Toast";
import { useTheme, fontSize, spacing } from "@/theme";

export default function ForgotPasswordScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { submitting, run } = useSubmitGuard();
  const { control, handleSubmit, getValues } = useForm<{ email: string }>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit((values) =>
    run(async () => {
      try {
        const res = await authApi.forgotPassword(values.email);
        toast.show(res.message, "success");
        router.push({ pathname: "/(auth)/reset-password", params: { email: values.email } });
      } catch (err) {
        toast.show(toApiError(err).message, "error");
      }
    })
  );

  return (
    <Screen topInset>
      <Text style={[styles.title, { color: colors.text }]}>Forgot your password?</Text>
      <Text style={[styles.sub, { color: colors.textMuted }]}>
        Enter your account email. If it's registered, we'll send a reset code. We never confirm which emails have accounts.
      </Text>
      <FormField control={control} name="email" label="Email" keyboardType="email-address" textContentType="emailAddress" />
      <Button title="Send reset code" icon={Send} onPress={onSubmit} loading={submitting} />
      <Link href={{ pathname: "/(auth)/reset-password", params: { email: getValues("email") } }} style={[styles.link, { color: colors.primary }]}>
        I already have a code
      </Link>
      <Link href="/(auth)/login" style={[styles.link, { color: colors.textMuted }]}>Back to sign in</Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: "800", marginTop: spacing.xl },
  sub: { fontSize: fontSize.body, marginTop: spacing.xs, marginBottom: spacing.xl, lineHeight: 21 },
  link: { textAlign: "center", marginTop: spacing.md, fontSize: fontSize.body, fontWeight: "600", paddingVertical: spacing.xs },
});
