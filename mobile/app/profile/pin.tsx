import { StyleSheet } from "react-native";
import { Text } from "@/components/Text";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { useMe, useInvalidateAfterMoney } from "@/query/hooks";
import { accountApi } from "@/api/account.api";
import { toApiError } from "@/api/errors";
import { pinSchema } from "@/validation/schemas";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useToast } from "@/components/Toast";
import { useRouter } from "expo-router";
import { useTheme, fontSize, spacing } from "@/theme";
import { clearSavedPayPin } from "@/storage/biometric";
import type { z } from "zod";

type Values = z.input<typeof pinSchema>;

export default function PinScreen() {
  const { colors } = useTheme();
  const me = useMe();
  const toast = useToast();
  const router = useRouter();
  const invalidate = useInvalidateAfterMoney();
  const hasPin = me.data?.account.hasTransactionPin ?? false;
  const { submitting, run } = useSubmitGuard();
  const { control, handleSubmit, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(pinSchema) as Resolver<Values>,
    defaultValues: { currentPin: "", newPin: "", confirmPin: "" },
  });

  const onSave = handleSubmit((v) =>
    run(async () => {
      if (hasPin && !v.currentPin) {
        setError("currentPin", { message: "Enter your current PIN to change it." });
        return;
      }
      try {
        await accountApi.setTransactionPin({ currentPin: hasPin ? v.currentPin : undefined, newPin: v.newPin });
        // A saved copy of the old PIN would now be wrong, so remove it. It is saved again after the next payment.
        await clearSavedPayPin();
        await invalidate();
        toast.show(hasPin ? "Transaction PIN changed." : "Transaction PIN set.", "success");
        router.back();
      } catch (err) {
        setError("root", { message: toApiError(err).message });
      }
    })
  );

  return (
    <Screen>
      <Text style={[styles.sub, { color: colors.textMuted }]}>
        Your transaction PIN is asked before wallet withdrawals. It is never shown to anyone, including support staff.
      </Text>
      {hasPin ? <FormField control={control} name="currentPin" label="Current PIN" keyboardType="number-pad" secureTextEntry maxLength={6} /> : null}
      <FormField control={control} name="newPin" label="New PIN" keyboardType="number-pad" secureTextEntry maxLength={6} hint="4 to 6 digits" />
      <FormField control={control} name="confirmPin" label="Confirm new PIN" keyboardType="number-pad" secureTextEntry maxLength={6} />
      {errors.root ? <Text style={[styles.error, { color: colors.danger }]}>{errors.root.message}</Text> : null}
      <Button title={hasPin ? "Change PIN" : "Set PIN"} icon={KeyRound} onPress={onSave} loading={submitting} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sub: { fontSize: fontSize.body, lineHeight: 21, marginBottom: spacing.lg },
  error: { fontSize: fontSize.body, marginBottom: spacing.md },
});
