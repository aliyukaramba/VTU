import { forwardRef } from "react";
import { TextInput as RNTextInput, type TextInputProps } from "react-native";
import { FONT_FAMILY } from "@/theme/font";

/** The app's text input. Same brand font as Text, so typed text matches the labels around it. */
export const TextInput = forwardRef<RNTextInput, TextInputProps>(function AppTextInput({ style, ...rest }, ref) {
  return <RNTextInput ref={ref} {...rest} style={[{ fontFamily: FONT_FAMILY.regular }, style]} />;
});
