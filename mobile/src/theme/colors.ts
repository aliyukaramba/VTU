/**
 * iOS system palette. Light and dark values follow Apple's semantic colours
 * (grouped backgrounds, labels, separators and tint), so screens look native.
 * The brand navy and cyan from the web app are kept as the hero gradient.
 */
export const palette = {
  systemBlue: "#007AFF",
  systemBlueDark: "#0A84FF",
  systemIndigo: "#5856D6",
  systemIndigoDark: "#5E5CE6",
  systemGreen: "#34C759",
  systemGreenDark: "#30D158",
  systemOrange: "#FF9500",
  systemOrangeDark: "#FF9F0A",
  systemRed: "#FF3B30",
  systemRedDark: "#FF453A",
  systemGray: "#8E8E93",
  systemGray4: "#D1D1D6",
  systemGray5: "#E5E5EA",
  systemGroupedLight: "#F2F2F7",
  white: "#FFFFFF",
  black: "#000000",
  navy: "#123F78",
  cyan: "#16BAC6",
} as const;

export type ThemeColors = {
  background: string;
  surface: string;
  surfaceStrong: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  gradientStart: string;
  gradientEnd: string;
  inputBackground: string;
  disabled: string;
};

export const lightColors: ThemeColors = {
  background: palette.systemGroupedLight,
  surface: palette.white,
  surfaceStrong: palette.systemGray5,
  border: palette.systemGray5,
  text: palette.black,
  // Darker than systemGray so secondary text stays readable on white and grouped backgrounds.
  textMuted: "#6E6E73",
  primary: palette.navy,
  primaryText: palette.white,
  accent: palette.cyan,
  accentSoft: "#E3F8FA",
  success: palette.systemGreen,
  successSoft: "#E3F7E9",
  warning: palette.systemOrange,
  warningSoft: "#FFF1DE",
  danger: palette.systemRed,
  dangerSoft: "#FFE8E6",
  gradientStart: palette.navy,
  gradientEnd: "#1D5A9E",
  inputBackground: palette.white,
  disabled: palette.systemGray4,
};

export const darkColors: ThemeColors = {
  // A deep blue-grey base instead of pure black, with lighter layers for cards, so depth reads clearly.
  background: "#0B0E13",
  surface: "#151A22",
  surfaceStrong: "#1E2530",
  border: "#262D3A",
  // Soft white rather than pure white, which is easier on the eyes at night.
  text: "#F5F7FA",
  // Lighter than systemGray so secondary text keeps good contrast on the layered surfaces.
  textMuted: "#9AA4B2",
  primary: "#5B9BEA",
  primaryText: "#FFFFFF",
  accent: "#2BC8D4",
  accentSoft: "#0F2A33",
  success: palette.systemGreenDark,
  successSoft: "#0F2A1D",
  warning: palette.systemOrangeDark,
  warningSoft: "#33270F",
  danger: palette.systemRedDark,
  dangerSoft: "#33161A",
  gradientStart: "#1D4E8C",
  gradientEnd: "#155E6B",
  inputBackground: "#151A22",
  disabled: "#2A303B",
};
