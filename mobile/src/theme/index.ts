import { useColorScheme } from "react-native";
import { darkColors, lightColors, type ThemeColors } from "./colors";

export const spacing = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32 } as const;
/** iOS-style corner radii: rounded cards and buttons, with pill for badges. */
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
/** Mirrors the iOS text styles: footnote, body, headline, title 2, large title. */
export const fontSize = { caption: 13, body: 17, subtitle: 17, title: 22, display: 34 } as const;

export function useTheme(): { colors: ThemeColors; isDark: boolean } {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  return { colors: isDark ? darkColors : lightColors, isDark };
}
