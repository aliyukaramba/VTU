import { useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useRouter } from "expo-router";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ChevronDown, ChevronUp, UserPlus } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { AuthHeader, AuthSwitch, AuthCard, OrDivider } from "@/components/AuthChrome";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { authApi } from "@/api/auth.api";
import { toApiError } from "@/api/errors";
import { registerSchema } from "@/validation/schemas";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useToast } from "@/components/Toast";
import { useTheme, fontSize, spacing, radius } from "@/theme";
import { LEGAL_URLS } from "@/config/legal";

type Values = { firstName: string; lastName: string; email: string; phoneNumber: string; password: string; referralCode?: string };

const STRENGTH_LABELS = ["Too short", "Weak", "Fair", "Good", "Strong"] as const;

/** 0 to 4, from length, mixed letters and numbers, and a symbol. Only a guide, the server still sets the rules. */
function passwordStrength(pw: string): number {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 10) score++;
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) score++;
  if (pw.length >= 14) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score;
}

export default function RegisterScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { submitting, run } = useSubmitGuard();
  const [showReferral, setShowReferral] = useState(false);
  const { control, handleSubmit, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstName: "", lastName: "", email: "", phoneNumber: "", password: "", referralCode: "" },
  });
  const password = useWatch({ control, name: "password" }) ?? "";
  const strength = passwordStrength(password);
  const strengthColor = strength <= 1 ? colors.danger : strength === 2 ? colors.warning : colors.success;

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
      <AuthHeader title="Create your account" subtitle="Takes about a minute. Use the same details you use on the website." />

      <AuthSwitch active="signUp" />

      <AuthCard>
        <Caption>Your name</Caption>
        <View style={styles.row}>
          <View style={styles.half}>
            <FormField control={control} name="firstName" label="First name" autoCapitalize="words" textContentType="givenName" />
          </View>
          <View style={styles.half}>
            <FormField control={control} name="lastName" label="Last name" autoCapitalize="words" textContentType="familyName" />
          </View>
        </View>

        <Caption>Contact</Caption>
        <FormField control={control} name="email" label="Email" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
        <FormField control={control} name="phoneNumber" label="Phone number" keyboardType="phone-pad" textContentType="telephoneNumber" placeholder="08012345678" hint="Nigerian number" />

        <Caption>Password</Caption>
        <FormField control={control} name="password" label="Password" secureTextEntry textContentType="newPassword" hint="At least 10 characters, with a letter and a number." />
        {password.length > 0 ? (
          <View style={styles.strengthRow} accessibilityLabel={`Password strength: ${STRENGTH_LABELS[strength]}`}>
            {[1, 2, 3, 4].map((n) => (
              <View key={n} style={[styles.strengthBar, { backgroundColor: n <= strength ? strengthColor : colors.border }]} />
            ))}
            <Text style={[styles.strengthText, { color: colors.textMuted }]}>{STRENGTH_LABELS[strength]}</Text>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showReferral }}
          onPress={() => setShowReferral((v) => !v)}
          style={styles.referralToggle}
        >
          <Text style={[styles.referralText, { color: colors.primary }]}>Have a referral code?</Text>
          {showReferral ? <ChevronUp size={16} color={colors.primary} /> : <ChevronDown size={16} color={colors.primary} />}
        </Pressable>
        {showReferral ? (
          <FormField control={control} name="referralCode" label="Referral code" autoCapitalize="characters" placeholder="e.g. AB12CD34" hint="Enter a friend's code to link your accounts." />
        ) : null}
      </AuthCard>

      {errors.root ? (
        <View accessibilityRole="alert" style={[styles.banner, { borderColor: colors.danger, backgroundColor: colors.background }]}>
          <AlertCircle size={18} color={colors.danger} />
          <Text style={[styles.bannerText, { color: colors.danger }]}>{errors.root.message}</Text>
        </View>
      ) : null}

      <View style={styles.footer}>
        <Button title="Create account" icon={UserPlus} onPress={onSubmit} loading={submitting} />
        <Text style={[styles.legal, { color: colors.textMuted }]}>
          By registering, you agree to our{" "}
          <Text style={[styles.legalLink, { color: colors.primary }]} onPress={() => Linking.openURL(LEGAL_URLS.terms).catch(() => {})}>
            Terms of Service
          </Text>{" "}
          and{" "}
          <Text style={[styles.legalLink, { color: colors.primary }]} onPress={() => Linking.openURL(LEGAL_URLS.privacy).catch(() => {})}>
            Privacy Policy
          </Text>
          .
        </Text>
        <OrDivider />
        <GoogleSignInButton label="Sign up with Google" />
      </View>
    </Screen>
  );
}

/** Small uppercase label that splits the long form into groups without extra boxes. */
function Caption({ children }: { children: string }) {
  const { colors } = useTheme();
  return <Text style={[styles.caption, { color: colors.textMuted }]}>{children.toUpperCase()}</Text>;
}

const styles = StyleSheet.create({
  caption: { fontSize: 11, fontWeight: "700", letterSpacing: 0.6, marginTop: spacing.md, marginBottom: spacing.xs },
  row: { flexDirection: "row", gap: spacing.sm },
  half: { flex: 1 },
  strengthRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: -spacing.xs, marginBottom: spacing.sm },
  strengthBar: { flex: 1, height: 4, borderRadius: 2 },
  strengthText: { fontSize: 11, fontWeight: "600", marginLeft: spacing.xs, minWidth: 64, textAlign: "right" },
  referralToggle: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", marginTop: spacing.md, paddingVertical: spacing.xxs },
  referralText: { fontSize: fontSize.caption, fontWeight: "700" },
  banner: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  bannerText: { flex: 1, fontSize: fontSize.caption, fontWeight: "600", lineHeight: 18 },
  footer: { marginTop: spacing.xs, gap: spacing.md },
  legal: { fontSize: 12, lineHeight: 18, textAlign: "center" },
  legalLink: { fontWeight: "600" },
});
