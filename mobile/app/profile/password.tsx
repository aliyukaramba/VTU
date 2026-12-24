import { Text } from "@/components/Text";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { accountApi } from "@/api/account.api";
import { toApiError } from "@/api/errors";
import { passwordChangeSchema } from "@/validation/schemas";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useToast } from "@/components/Toast";
import { disableSignInBio } from "@/storage/biometric";
import { useRouter } from "expo-router";
import type { z } from "zod";
import { useTheme, spacing } from "@/theme";

type Values = z.input<typeof passwordChangeSchema>;

export default function ChangePasswordScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const router = useRouter();
  const { submitting, run } = useSubmitGuard();
  const { control, handleSubmit, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(passwordChangeSchema) as Resolver<Values>,
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const onSave = handleSubmit((v) =>
    run(async () => {
      try {
        await accountApi.changePassword({ currentPassword: v.currentPassword, newPassword: v.newPassword });
        await disableSignInBio();
        toast.show("Password changed. We've let you know by notification.", "success");
        router.back();
      } catch (err) {
        setError("root", { message: toApiError(err).message });
      }
    })
  );

  return (
    <Screen>
      <FormField control={control} name="currentPassword" label="Current password" secureTextEntry textContentType="password" />
      <FormField control={control} name="newPassword" label="New password" secureTextEntry textContentType="newPassword" hint="At least 10 characters, with a letter and a number." />
      <FormField control={control} name="confirmPassword" label="Confirm new password" secureTextEntry textContentType="newPassword" />
      {errors.root ? <Text style={{ color: colors.danger, marginBottom: spacing.md }}>{errors.root.message}</Text> : null}
      <Button title="Change password" icon={KeyRound} onPress={onSave} loading={submitting} />
    </Screen>
  );
}
