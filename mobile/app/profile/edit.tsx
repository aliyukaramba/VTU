import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react-native";
import { Text } from "@/components/Text";
import { Screen } from "@/components/Screen";
import { FormField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { useMe } from "@/query/hooks";
import { accountApi } from "@/api/account.api";
import { toApiError } from "@/api/errors";
import { profileSchema } from "@/validation/schemas";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useToast } from "@/components/Toast";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/query/keys";
import type { z } from "zod";
import { useTheme, spacing } from "@/theme";

type Values = z.input<typeof profileSchema>;

export default function EditProfileScreen() {
  const { colors } = useTheme();
  const me = useMe();
  const toast = useToast();
  const router = useRouter();
  const qc = useQueryClient();
  const { submitting, run } = useSubmitGuard();
  const { control, handleSubmit, reset, setError, formState: { errors } } = useForm<Values>({ resolver: zodResolver(profileSchema) as Resolver<Values> });

  useEffect(() => {
    const p = me.data?.profile;
    if (p) {
      reset({
        firstName: p.firstName,
        lastName: p.lastName,
        dateOfBirth: p.dateOfBirth ?? "",
        line1: p.address?.line1 ?? "",
        city: p.address?.city ?? "",
        state: p.address?.state ?? "",
      });
    }
  }, [me.data, reset]);

  const onSave = handleSubmit((v) =>
    run(async () => {
      try {
        await accountApi.updateProfile({
          firstName: v.firstName,
          lastName: v.lastName,
          dateOfBirth: v.dateOfBirth || undefined,
          address: { line1: v.line1 || undefined, city: v.city || undefined, state: v.state || undefined },
        });
        await qc.invalidateQueries({ queryKey: queryKeys.me });
        toast.show("Profile saved.", "success");
        router.back();
      } catch (err) {
        setError("root", { message: toApiError(err).message });
      }
    })
  );

  if (me.isLoading) return <Screen><SkeletonCard lines={6} /></Screen>;
  if (me.isError) return <ErrorState error={me.error} onRetry={() => me.refetch()} />;

  return (
    <Screen>
      <FormField control={control} name="firstName" label="First name" autoCapitalize="words" />
      <FormField control={control} name="lastName" label="Last name" autoCapitalize="words" />
      <FormField control={control} name="dateOfBirth" label="Date of birth" placeholder="YYYY-MM-DD" hint="Optional" />
      <FormField control={control} name="line1" label="Address" autoCapitalize="words" hint="Optional" />
      <FormField control={control} name="city" label="City" autoCapitalize="words" hint="Optional" />
      <FormField control={control} name="state" label="State" autoCapitalize="words" hint="Optional" />
      {errors.root ? <Text style={{ color: colors.danger, marginBottom: spacing.md }}>{errors.root.message}</Text> : null}
      <Button title="Save changes" icon={Save} onPress={onSave} loading={submitting} />
    </Screen>
  );
}
