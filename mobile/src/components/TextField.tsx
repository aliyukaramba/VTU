import { View, StyleSheet, type TextInputProps } from "react-native";
import { TextInput } from "@/components/TextInput";
import { Text } from "@/components/Text";
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { useTheme, radius, fontSize, spacing } from "@/theme";

type BaseProps = TextInputProps & { label: string; error?: string; hint?: string };

/** Plain input with label, error and hint. Use with React Hook Form via `FormField` below. */
export function TextField({ label, error, hint, style, ...rest }: BaseProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        {...rest}
        style={[
          styles.input,
          { backgroundColor: colors.inputBackground, borderColor: error ? colors.danger : colors.border, color: colors.text },
          style,
        ]}
      />
      {error ? <Text style={[styles.help, { color: colors.danger }]}>{error}</Text> : hint ? <Text style={[styles.help, { color: colors.textMuted }]}>{hint}</Text> : null}
    </View>
  );
}

type FormFieldProps<T extends FieldValues> = BaseProps & { control: Control<T>; name: Path<T> };

/** Binds a TextField to React Hook Form, so validation errors from Zod show inline. */
export function FormField<T extends FieldValues>({ control, name, ...rest }: FormFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
        <TextField
          {...rest}
          value={typeof value === "number" ? String(value) : (value ?? "")}
          onChangeText={(text) => onChange(text)}
          onBlur={onBlur}
          error={error?.message ?? rest.error}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xxs, marginBottom: spacing.md },
  label: { fontSize: fontSize.caption, fontWeight: "600", letterSpacing: 0.3, textTransform: "uppercase" },
  input: { minHeight: 52, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: spacing.md, fontSize: fontSize.body },
  help: { fontSize: fontSize.caption, marginTop: spacing.xxs },
});
