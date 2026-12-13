import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type LucideIcon } from "react-native";
import { Link, useRouter } from "expo-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Gift, Lock, Mail, User, UserPlus } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { ScLogo } from "@/components/ScLogo";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { authApi } from "@/api/auth.api";
import { toApiError } from "@/api/errors";
import { registerSchema } from "@/validation/schemas";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useToast } from "@/components/Toast";
import { useTheme, fontSize, spacing, radius } from "@/theme";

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
      <View style={styles.header}>
        <ScLogo width={44} />
        <Text style={[styles.title, { color: colors.text }]}>Create your account</Text>
        <Text style={[styles.sub, { color: colors.textMuted }]}>It takes about a minute. Use the same details you use on the website.</Text>
      </View>

      <Section icon={User} title="Personal details">
        <View style={styles.row}>
          <View style={styles.half}>
            <FormField control={control} name="firstName" label="First name" autoCapitalize="words" textContentType="givenName" />
          </View>
          <View style={styles.half}>
            <FormField control={control} name="lastName" label="Last name" autoCapitalize="words" textContentType="familyName" />
          </View>
        </View>
      </Section>

      <Section icon={Mail} title="Contact">
        <FormField control={control} name="email" label="Email" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
        <FormField control={control} name="phoneNumber" label="Phone number" keyboardType="phone-pad" textContentType="telephoneNumber" placeholder="08012345678" hint="Nigerian number" />
      </Section>

      <Section icon={Lock} title="Security">
        <FormField control={control} name="password" label="Password" secureTextEntry textContentType="newPassword" hint="At least 10 characters, with a letter and a number." />
      </Section>

      <Section icon={Gift} title="Referral" optional>
        <FormField control={control} name="referralCode" label="Referral code" autoCapitalize="characters" placeholder="e.g. AB12CD34" hint="Have a friend's code? Enter it to link your accounts." />
      </Section>

      {errors.root ? (
        <View accessibilityRole="alert" style={[styles.banner, { borderColor: colors.danger, backgroundColor: colors.background }]}>
          <AlertCircle size={18} color={colors.danger} />
          <Text style={[styles.bannerText, { color: colors.danger }]}>{errors.root.message}</Text>
        </View>
      ) : null}

      <View style={styles.footer}>
        <Button title="Create account" icon={UserPlus} onPress={onSubmit} loading={submitting} />
        <View style={styles.signinRow}>
          <Text style={[styles.signinText, { color: colors.textMuted }]}>Already have an account?</Text>
          <Link href="/(auth)/login" asChild>
            <Pressable accessibilityRole="link" hitSlop={8}>
              <Text style={[styles.signinLink, { color: colors.primary }]}>Sign in</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </Screen>
  );
}

/** A labelled group of fields on a surface card, so the long form reads in clear steps. */
function Section({ icon: Icon, title, optional, children }: { icon: LucideIcon; title: string; optional?: boolean; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.section, { backgroundColor: colors.surface }]}>
      <View style={styles.sectionHeader}>
        <View style={[styles.sectionIcon, { backgroundColor: colors.accentSoft }]}>
          <Icon size={16} color={colors.primary} />
        </View>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
        {optional ? <Text style={[styles.optional, { color: colors.textMuted }]}>Optional</Text> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: "center", gap: spacing.xs, marginTop: spacing.sm, marginBottom: spacing.lg },
  title: { fontSize: fontSize.title, fontWeight: "800", marginTop: spacing.sm, textAlign: "center" },
  sub: { fontSize: fontSize.caption, lineHeight: 19, textAlign: "center", paddingHorizontal: spacing.md },
  section: { borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  sectionIcon: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  sectionTitle: { fontSize: fontSize.body, fontWeight: "700", flex: 1 },
  optional: { fontSize: fontSize.caption },
  row: { flexDirection: "row", gap: spacing.sm },
  half: { flex: 1 },
  banner: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  bannerText: { flex: 1, fontSize: fontSize.caption, fontWeight: "600", lineHeight: 18 },
  footer: { marginTop: spacing.sm, gap: spacing.md },
  signinRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: spacing.xs, paddingVertical: spacing.xs },
  signinText: { fontSize: fontSize.caption },
  signinLink: { fontSize: fontSize.caption, fontWeight: "700" },
});
