import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from "react-native";
import { Link } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, GraduationCap, Lock, LogIn, Mail, ShieldCheck, type LucideIcon } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/components/Screen";
import { Button } from "@/components/Button";
import { authApi } from "@/api/auth.api";
import { toApiError } from "@/api/errors";
import { useAuthStore } from "@/store/auth.store";
import { loginSchema } from "@/validation/schemas";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import { TWO_FACTOR_REQUIRED, TWO_FACTOR_INVALID } from "@/constants/auth-codes";

type Values = { email: string; password: string; totp?: string };

/** Fixed brand colours for the sign-in screen, so it looks the same in light and dark mode. */
const BRAND = { navy: "#0B2545", blue: "#123F78", sky: "#1D5A9E", gold: "#F5B700", ink: "#0B2545", muted: "#6B7A90", placeholder: "#98A2B3", field: "#F3F6FA", line: "#DCE3ED" };

export default function LoginScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const signIn = useAuthStore((s) => s.signIn);
  const { submitting, run } = useSubmitGuard();
  const [needsTwoFactor, setNeedsTwoFactor] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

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
    <Screen padded={false} contentContainerStyle={{ paddingBottom: insets.bottom + spacing.lg }}>
      <StatusBar style="light" />

      <LinearGradient
        colors={[BRAND.navy, BRAND.blue, BRAND.sky]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + spacing.xxl }]}
      >
        <View pointerEvents="none" style={[styles.ring, styles.ringTop]} />
        <View pointerEvents="none" style={[styles.ring, styles.ringBottom]} />

        <View style={styles.logo}>
          <GraduationCap size={58} color="#FFFFFF" strokeWidth={1.8} />
        </View>
        <Text style={styles.brand}>VTU</Text>
        <View style={styles.swoosh} />
        <Text style={styles.product}>STUDENT COMPANION</Text>
        <View style={styles.taglineRow}>
          <View style={styles.hairline} />
          <Text style={styles.tagline}>Learn • Track • Achieve</Text>
          <View style={styles.hairline} />
        </View>
      </LinearGradient>

      <View style={styles.sheet}>
        <Text style={styles.title}>Welcome Back!</Text>
        <Text style={styles.subtitle}>Sign in to access your VTU account</Text>

        <View style={styles.form}>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
              <AuthInput
                icon={Mail}
                placeholder="Email Address"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={error?.message}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                autoCapitalize="none"
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
              <AuthInput
                icon={Lock}
                placeholder="Password"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={error?.message}
                secureTextEntry={!showPassword}
                autoComplete="password"
                textContentType="password"
                trailing={
                  <Pressable
                    onPress={() => setShowPassword((v) => !v)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={20} color={BRAND.muted} /> : <Eye size={20} color={BRAND.muted} />}
                  </Pressable>
                }
              />
            )}
          />

          {needsTwoFactor ? (
            <Controller
              control={control}
              name="totp"
              render={({ field: { onChange, onBlur, value } }) => (
                <AuthInput
                  icon={ShieldCheck}
                  placeholder="Authenticator code"
                  value={value ?? ""}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  keyboardType="number-pad"
                  maxLength={6}
                />
              )}
            />
          ) : null}

          <View style={styles.forgotRow}>
            <Link href="/(auth)/forgot-password" style={styles.forgot}>
              Forgot Password?
            </Link>
          </View>

          {formError ? (
            <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
              {formError}
            </Text>
          ) : null}

          <Button
            title={needsTwoFactor ? "Verify and sign in" : "Sign In"}
            icon={needsTwoFactor ? ShieldCheck : LogIn}
            onPress={onSubmit}
            loading={submitting}
            style={styles.signIn}
          />
        </View>

        <View style={styles.registerRow}>
          <Text style={styles.registerText}>Don&apos;t have an account? </Text>
          <Link href="/(auth)/register" style={styles.register}>
            Register
          </Link>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerBrand}>VTU  •  Student Companion</Text>
          <Text style={styles.footerSub}>Your Academic Partner</Text>
        </View>
      </View>

      <View style={styles.goldBase} />
    </Screen>
  );
}

type AuthInputProps = TextInputProps & { icon: LucideIcon; error?: string; trailing?: ReactNode };

/** Rounded, icon-led input used on the sign-in screen. */
function AuthInput({ icon: Icon, error, trailing, style, ...rest }: AuthInputProps) {
  return (
    <View style={styles.fieldWrap}>
      <View style={[styles.field, error ? styles.fieldError : null]}>
        <Icon size={20} color={BRAND.muted} />
        <TextInput
          accessibilityLabel={rest.placeholder}
          placeholderTextColor={BRAND.placeholder}
          autoCorrect={false}
          {...rest}
          style={[styles.input, style]}
        />
        {trailing}
      </View>
      {error ? <Text style={styles.fieldErrorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", paddingHorizontal: spacing.xl, paddingBottom: 72, overflow: "hidden" },
  ring: { position: "absolute", borderRadius: 999, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.09)" },
  ringTop: { width: 320, height: 320, top: -140, right: -120 },
  ringBottom: { width: 260, height: 260, bottom: -170, left: -110 },
  logo: { width: 104, height: 104, borderRadius: 52, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" },
  brand: { color: "#FFFFFF", fontSize: 44, fontWeight: "800", letterSpacing: 4, marginTop: spacing.md },
  swoosh: { width: 150, height: 6, borderRadius: 3, backgroundColor: BRAND.gold, marginTop: spacing.xs },
  product: { color: "#FFFFFF", fontSize: 14, fontWeight: "600", letterSpacing: 5, marginTop: spacing.md },
  taglineRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  hairline: { width: 36, height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.45)" },
  tagline: { color: "rgba(255,255,255,0.85)", fontSize: 14, fontStyle: "italic" },
  sheet: { marginTop: -40, backgroundColor: "#FFFFFF", borderTopLeftRadius: 36, borderTopRightRadius: 36, paddingHorizontal: spacing.xl, paddingTop: spacing.xxl, paddingBottom: spacing.xl },
  title: { color: BRAND.ink, fontSize: 30, fontWeight: "800", textAlign: "center" },
  subtitle: { color: BRAND.muted, fontSize: fontSize.body, textAlign: "center", marginTop: spacing.xxs, marginBottom: spacing.xl },
  form: { gap: spacing.md },
  fieldWrap: { gap: spacing.xxs },
  field: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 56, borderRadius: radius.lg, borderWidth: 1, borderColor: BRAND.line, backgroundColor: BRAND.field, paddingHorizontal: spacing.md },
  fieldError: { borderColor: "#D92D20" },
  input: { flex: 1, color: BRAND.ink, fontSize: fontSize.body, paddingVertical: spacing.sm },
  fieldErrorText: { color: "#D92D20", fontSize: fontSize.caption, paddingLeft: spacing.xs },
  forgotRow: { alignItems: "flex-end", marginTop: -spacing.xs },
  forgot: { color: BRAND.blue, fontSize: 14, fontWeight: "600", paddingVertical: spacing.xxs },
  error: { fontSize: fontSize.body, lineHeight: 20 },
  signIn: { marginTop: spacing.xs, minHeight: 56, backgroundColor: BRAND.blue },
  registerRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: spacing.xl },
  registerText: { color: BRAND.muted, fontSize: fontSize.body },
  register: { color: BRAND.blue, fontSize: fontSize.body, fontWeight: "700" },
  footer: { alignItems: "center", marginTop: spacing.xl, gap: 2 },
  footerBrand: { color: BRAND.ink, fontSize: 15, fontWeight: "600" },
  footerSub: { color: BRAND.muted, fontSize: fontSize.caption, fontStyle: "italic" },
  goldBase: { height: 12, backgroundColor: BRAND.gold, borderTopLeftRadius: 60, borderTopRightRadius: 60, marginTop: spacing.md },
});
