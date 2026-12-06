import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LogIn, ShieldCheck } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { authApi } from "@/api/auth.api";
import { toApiError } from "@/api/errors";
import { useAuthStore } from "@/store/auth.store";
import { loginSchema } from "@/validation/schemas";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useTheme, spacing, fontSize } from "@/theme";
import { TWO_FACTOR_REQUIRED, TWO_FACTOR_INVALID } from "@/constants/auth-codes";

type Values = { email: string; password: string; totp?: string };

export default function LoginScreen() {
  const { colors } = useTheme();
  const signIn = useAuthStore((s) => s.signIn);
  const { submitting, run } = useSubmitGuard();
  const [needsTwoFactor, setNeedsTwoFactor] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<Values>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", totp: "" },
  });

  const onSubmit = handleSubmit((values) =>
    run(async () => {
      setFormError(null);
      try {
        const res = await authApi.login({
          email: values.email,
          password: values.password,
          totp: needsTwoFactor && values.totp ? values.totp : undefined,
        });
        await signIn(res.token, res.user);
      } catch (err) {
        const e = toApiError(err);
        if (e.code === TWO_FACTOR_REQUIRED) {
          setNeedsTwoFactor(true);
          setFormError("Enter the 6-digit code from your authenticator app to continue.");
          return;
        }
        if (e.code === TWO_FACTOR_INVALID) {
          setNeedsTwoFactor(true);
        }
        setFormError(e.message);
      }
    })
  );

  return (
    <Screen topInset>
      <View style={styles.header}>
        <Text style={[styles.brand, { color: colors.primary }]}>VTU</Text>
        <Text style={[styles.product, { color: colors.textMuted }]}>Student Companion</Text>
      </View>

      <View style={styles.titleBlock}>
        <Text style={[styles.title, { color: colors.text }]}>Sign in</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>Use the same account you use on the website.</Text>
      </View>

      <FormField control={control} name="email" label="Email" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" placeholder="you@example.com" />
      <FormField control={control} name="password" label="Password" secureTextEntry autoComplete="password" textContentType="password" placeholder="Your password" />
      {needsTwoFactor ? (
        <FormField control={control} name="totp" label="Authenticator code" keyboardType="number-pad" maxLength={6} placeholder="123456" />
      ) : null}

      {formError ? (
        <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
          {formError}
        </Text>
      ) : null}

      <View style={{ height: spacing.sm }} />
      <Button title={needsTwoFactor ? "Verify and sign in" : "Sign in"} icon={needsTwoFactor ? ShieldCheck : LogIn} onPress={onSubmit} loading={submitting} />

      <View style={styles.links}>
        <Link href="/(auth)/forgot-password" style={[styles.link, { color: colors.primary }]}>
          Forgot password?
        </Link>
        <Link href="/(auth)/register" style={[styles.link, { color: colors.primary }]}>
          Create an account
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: "center", paddingTop: spacing.xxl, paddingBottom: spacing.lg },
  brand: { fontSize: 32, fontWeight: "800", letterSpacing: 2 },
  product: { fontSize: fontSize.caption, letterSpacing: 1, marginTop: spacing.xxs },
  titleBlock: { marginBottom: spacing.xl },
  title: { fontSize: fontSize.display, fontWeight: "800" },
  subtitle: { fontSize: fontSize.body, lineHeight: 22, marginTop: spacing.xxs },
  error: { fontSize: fontSize.body, lineHeight: 20, marginBottom: spacing.sm },
  links: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.lg },
  link: { fontSize: fontSize.body, fontWeight: "600", paddingVertical: 8 },
});
