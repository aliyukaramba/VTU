import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Link } from "expo-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fingerprint, LogIn, ShieldCheck } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { AuthHeader, AuthSwitch, AuthCard, OrDivider } from "@/components/AuthChrome";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { authApi } from "@/api/auth.api";
import { toApiError } from "@/api/errors";
import { useAuthStore } from "@/store/auth.store";
import { loginSchema } from "@/validation/schemas";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useTheme, spacing, fontSize } from "@/theme";
import { TWO_FACTOR_REQUIRED, TWO_FACTOR_INVALID } from "@/constants/auth-codes";
import { isSignInBioOn } from "@/storage/biometric";

type Values = { identifier: string; password: string; totp?: string };

export default function LoginScreen() {
  const { colors } = useTheme();
  const signIn = useAuthStore((s) => s.signIn);
  const signInWithBiometrics = useAuthStore((s) => s.signInWithBiometrics);
  const [bioOn, setBioOn] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const { submitting, run } = useSubmitGuard();
  const [needsTwoFactor, setNeedsTwoFactor] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<Values>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "", totp: "" },
  });

  useEffect(() => {
    isSignInBioOn().then(setBioOn);
  }, []);

  const onBioSignIn = async () => {
    setFormError(null);
    setBioBusy(true);
    const result = await signInWithBiometrics();
    setBioBusy(false);
    if (result.ok || result.reason === "cancelled") return;
    if (result.reason === "expired") {
      setBioOn(false);
      setFormError("Face ID sign-in has expired. Sign in with your password to turn it back on.");
    } else {
      setFormError("We couldn't reach SC Data. Check your connection and try again.");
    }
  };

  const onSubmit = handleSubmit((values) =>
    run(async () => {
      setFormError(null);
      try {
        const res = await authApi.login({
          identifier: values.identifier,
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
      <AuthHeader title="Welcome back" subtitle="Sign in to your SC Data account" />

      <AuthCard>
        <AuthSwitch active="signIn" />

        {bioOn ? (
          <>
            <Button title="Sign in with Face ID or fingerprint" icon={Fingerprint} variant="secondary" onPress={onBioSignIn} loading={bioBusy} />
            <OrDivider />
          </>
        ) : null}

        <FormField control={control} name="identifier" label="Email or phone number" autoCapitalize="none" autoComplete="username" textContentType="username" placeholder="you@example.com or 08012345678" />
        <FormField control={control} name="password" label="Password" secureTextEntry autoComplete="password" textContentType="password" placeholder="Your password" />
        {needsTwoFactor ? (
          <FormField control={control} name="totp" label="Authenticator code" keyboardType="number-pad" maxLength={6} placeholder="123456" />
        ) : null}

        <View style={styles.forgotRow}>
          <Link href="/(auth)/forgot-password" style={[styles.link, { color: colors.primary }]}>
            Forgot password?
          </Link>
        </View>

        {formError ? (
          <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
            {formError}
          </Text>
        ) : null}

        <Button title={needsTwoFactor ? "Verify and sign in" : "Sign in"} icon={needsTwoFactor ? ShieldCheck : LogIn} onPress={onSubmit} loading={submitting} />

        <OrDivider />
        <GoogleSignInButton />
      </AuthCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  forgotRow: { alignItems: "flex-end", marginTop: -spacing.xs, marginBottom: spacing.md },
  error: { fontSize: fontSize.body, lineHeight: 20, marginBottom: spacing.sm },
  link: { fontSize: fontSize.caption, fontWeight: "600", paddingVertical: 4 },
});
