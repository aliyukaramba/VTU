import type { TextStyle } from "react-native";

/**
 * Plus Jakarta Sans, the same font as the website, so the app looks the same on iPhone and Android.
 * Names match @expo-google-fonts/plus-jakarta-sans, and must match the keys passed to useFonts in _layout.tsx.
 */
export const FONT_FAMILY = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
} as const;

/** Picks the font face for a text style's weight. Unknown or missing weights use regular. */
export function fontFamilyFor(weight: TextStyle["fontWeight"] | undefined): string {
  switch (String(weight ?? "400")) {
    case "500":
      return FONT_FAMILY.medium;
    case "600":
      return FONT_FAMILY.semibold;
    case "700":
    case "bold":
      return FONT_FAMILY.bold;
    case "800":
    case "900":
    case "black":
      return FONT_FAMILY.extrabold;
    default:
      return FONT_FAMILY.regular;
  }
}
