import { forwardRef } from "react";
import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from "react-native";
import { fontFamilyFor } from "@/theme/font";

/**
 * The app's text component. Use it instead of React Native's Text, so every line uses the brand font.
 * The font is picked from the style's fontWeight. A fontFamily set in a style still wins.
 */
export const Text = forwardRef<RNText, TextProps>(function AppText({ style, ...rest }, ref) {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  return <RNText ref={ref} {...rest} style={[{ fontFamily: fontFamilyFor(flat.fontWeight) }, style]} />;
});
