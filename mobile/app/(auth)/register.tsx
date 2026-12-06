import { Text, StyleSheet } from "react-native";
import { Link, useRouter } from "expo-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { authApi } from "@/api/auth.api";
import { toApiError } from "@/api/errors";
import { registerSchema } from "@/validation/schemas";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useToast } from "@/components/Toast";
import { useTheme, fontSize, spacing } from "@/theme";

type Values = { firstName: string; lastName: string; email: string; phoneNumber: string; password: string; referralCode?: string };

export default function RegisterScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { submitting, run } = useSubmitGuard();
  const { control, handleSubmit, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstName: "", lastName: "", email: "", phoneNumber: "", password: "", referralCode: "" },
  });

  const onSubmit = handleSubmit((values) =>
    run(async () => {
      try {
        await authApi.register({ ...values, referralCode: values.referralCode?.trim().toUpperCase() || undefined });
        toast.show("Account created. Sign in to continue, then verify your email from your profile.", "success");
        router.replace("/(auth)/login");
      } catch (err) {
        const e = toApiError(err);
        // Collisions are deliberately vague on the server. Show the server's message on the form.
        setError("root", { message: e.message });
      }
    })
  );

  return (
    <Screen topInset>
      <Text style={[styles.title, { color: colors.text }]}>Create your account</Text>
      <Text style={[styles.sub, { color: colors.textMuted }]}>Use the same details you'd use on the VTU website.</Text>

      <FormField control={control} name="firstName" label="First name" autoCapitalize="words" textContentType="givenName" />
      <FormField control={control} name="lastName" label="Last name" autoCapitalize="words" textContentType="familyName" />
      <FormField control={control} name="email" label="Email" keyboardType="email-address" textContentType="emailAddress" />
      <FormField control={control} name="phoneNumber" label="Phone number" keyboardType="phone-pad" textContentType="telephoneNumber" hint="Nigerian number, e.g. 08012345678" />
      <FormField control={control} name="password" label="Password" secureTextEntry textContentType="newPassword" hint="At least 10 characters, with a letter and a number." />
      <FormField control={control} name="referralCode" label="Referral code (optional)" autoCapitalize="characters" placeholder="e.g. AB12CD34" />

      {errors.root ? <Text style={{ color: colors.danger, fontSize: fontSize.body, marginBottom: spacing.md }}>{errors.root.message}</Text> : null}
      <Button title="Create account" icon={UserPlus} onPress={onSubmit} loading={submitting} />
      <Link href="/(auth)/login" style={[styles.link, { color: colors.primary }]}>I already have an account</Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: "800", marginTop: spacing.md },
  sub: { fontSize: fontSize.body, marginTop: spacing.xs, marginBottom: spacing.xl, lineHeight: 21 },
  link: { textAlign: "center", marginTop: spacing.lg, fontSize: fontSize.body, fontWeight: "600", paddingVertical: 8 },
});
