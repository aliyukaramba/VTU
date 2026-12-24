import { StyleSheet } from "react-native";
import { Text } from "@/components/Text";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { authApi } from "@/api/auth.api";
import { toApiError } from "@/api/errors";
import { resetSchema } from "@/validation/schemas";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useToast } from "@/components/Toast";
import { useTheme, fontSize, spacing } from "@/theme";

type Values = { email: string; code: string; newPassword: string };

export default function ResetPasswordScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ email?: string }>();
  const { submitting, run } = useSubmitGuard();
  const { control, handleSubmit, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(resetSchema),
    defaultValues: { email: typeof params.email === "string" ? params.email : "", code: "", newPassword: "" },
  });

  const onSubmit = handleSubmit((values) =>
    run(async () => {
      try {
        await authApi.resetPassword(values);
        toast.show("Password updated. Sign in with your new password.", "success");
        router.replace("/(auth)/login");
      } catch (err) {
        setError("root", { message: toApiError(err).message });
      }
    })
  );

  return (
    <Screen topInset>
      <Text style={[styles.title, { color: colors.text }]}>Reset your password</Text>
      <Text style={[styles.sub, { color: colors.textMuted }]}>Enter the code from your email and choose a new password.</Text>
      <FormField control={control} name="email" label="Email" keyboardType="email-address" textContentType="emailAddress" />
      <FormField control={control} name="code" label="Reset code" keyboardType="number-pad" />
      <FormField control={control} name="newPassword" label="New password" secureTextEntry textContentType="newPassword" hint="At least 10 characters, with a letter and a number." />
      {errors.root ? <Text style={{ color: colors.danger, fontSize: fontSize.body, marginBottom: spacing.md }}>{errors.root.message}</Text> : null}
      <Button title="Set new password" icon={KeyRound} onPress={onSubmit} loading={submitting} />
      <Link href="/(auth)/login" style={[styles.link, { color: colors.textMuted }]}>Back to sign in</Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: "800", marginTop: spacing.xl },
  sub: { fontSize: fontSize.body, marginTop: spacing.xs, marginBottom: spacing.xl, lineHeight: 21 },
  link: { textAlign: "center", marginTop: spacing.md, fontSize: fontSize.body, fontWeight: "600", paddingVertical: spacing.xs },
});
