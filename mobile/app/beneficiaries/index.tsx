import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Contact, Trash2 } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { FormField } from "@/components/TextField";
import { NetworkPicker } from "@/components/NetworkPicker";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { SkeletonCard } from "@/components/Skeleton";
import { useBeneficiaries, useAddBeneficiary, useRemoveBeneficiary } from "@/query/hooks";
import { toApiError } from "@/api/errors";
import { useToast } from "@/components/Toast";
import type { Network } from "@/types/api";
import { useTheme, spacing, fontSize, radius } from "@/theme";

const schema = z.object({
  nickname: z.string().trim().min(1, "Give this number a name.").max(30, "Keep the name under 30 characters."),
  phone: z
    .string()
    .trim()
    .min(1, "Enter a phone number.")
    .refine((v) => /^(\+?234|0)?\d{9,11}$/.test(v.replace(/[\s()-]/g, "")), "That phone number doesn't look right."),
  network: z.enum(["MTN", "GLO", "AIRTEL", "9MOBILE"], { message: "Choose a network." }),
});
type Values = z.input<typeof schema>;

function mask(phone: string): string {
  return phone.length > 4 ? `••••${phone.slice(-4)}` : phone;
}

export default function BeneficiariesScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const q = useBeneficiaries();
  const add = useAddBeneficiary();
  const remove = useRemoveBeneficiary();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, reset } = useForm<Values>({
    resolver: zodResolver(schema) as Resolver<Values>,
    defaultValues: { nickname: "", phone: "", network: undefined },
  });

  const onAdd = handleSubmit(async (v) => {
    setFormError(null);
    try {
      await add.mutateAsync({ nickname: v.nickname, phone: v.phone, network: v.network as Network });
      reset({ nickname: "", phone: "", network: undefined });
      toast.show("Number saved.", "success");
    } catch (err) {
      setFormError(toApiError(err).message);
    }
  });

  const confirmRemove = (id: string, nickname: string) =>
    Alert.alert("Remove this number?", `${nickname} will be removed from your saved numbers.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          remove.mutate(id, {
            onSuccess: () => toast.show("Number removed.", "success"),
            onError: (err) => toast.show(toApiError(err).message, "error"),
          }),
      },
    ]);

  if (q.isLoading) {
    return (
      <Screen>
        <SkeletonCard lines={3} />
      </Screen>
    );
  }

  if (q.isError || !q.data) {
    return (
      <Screen>
        <ErrorState error={q.error} onRetry={() => q.refetch()} title="Couldn't load saved numbers" />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={[styles.section, { color: colors.textMuted }]}>Saved numbers</Text>
      {q.data.length === 0 ? (
        <EmptyState icon={Contact} title="No saved numbers yet" message="Save a number below to buy airtime or data for it in one tap." />
      ) : (
        <Card style={styles.list}>
          {q.data.map((b, i) => (
            <View key={b.id} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
              <View style={styles.rowText}>
                <Text style={[styles.name, { color: colors.text }]}>{b.nickname}</Text>
                <Text style={[styles.sub, { color: colors.textMuted }]}>
                  {mask(b.phone)} · {b.network}
                </Text>
              </View>
              <Button
                title="Remove"
                icon={Trash2}
                variant="ghost"
                onPress={() => confirmRemove(b.id, b.nickname)}
                accessibilityHint={`Removes ${b.nickname} from saved numbers`}
              />
            </View>
          ))}
        </Card>
      )}

      <Text style={[styles.section, { color: colors.textMuted }]}>Add a number</Text>
      <Card style={styles.form}>
        <FormField control={control} name="nickname" label="Name" placeholder="e.g. Mum" />
        <FormField control={control} name="phone" label="Phone number" placeholder="08012345678" keyboardType="phone-pad" />
        <Controller
          control={control}
          name="network"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <View>
              <NetworkPicker label="Network" value={(value as Network) ?? null} onChange={onChange} />
              {error ? <Text style={[styles.error, { color: colors.danger }]}>{error.message}</Text> : null}
            </View>
          )}
        />
        {formError ? <Text style={[styles.error, { color: colors.danger }]} accessibilityRole="alert">{formError}</Text> : null}
        <Button title="Save number" onPress={onAdd} loading={add.isPending} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.5, textTransform: "uppercase", marginTop: spacing.xl, marginBottom: spacing.sm },
  list: { padding: 0 },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  rowText: { flex: 1 },
  name: { fontSize: fontSize.body, fontWeight: "600" },
  sub: { fontSize: fontSize.caption, marginTop: spacing.xxs },
  form: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg },
  error: { fontSize: fontSize.caption },
});
