/**
 * Brand palette from the existing web app's LOGO-AND-BRAND-GUIDE.md:
 * primary navy #123F78, cyan accent #16BAC6, light grey #E1E4E7, muted grey #68747E, white cards.
 * Dark values are derived from the same navy/cyan so the brand stays recognisable.
 */
export const palette = {
  navy: "#123F78",
  navyDeep: "#0B2A52",
  cyan: "#16BAC6",
  cyanSoft: "#E3F8FA",
  grey: "#E1E4E7",
  muted: "#68747E",
  white: "#FFFFFF",
  success: "#12A150",
  successSoft: "#E4F6EC",
  warning: "#D98A00",
  warningSoft: "#FFF4DC",
  danger: "#D92D20",
  dangerSoft: "#FDECEA",
  ink: "#0E1A2B",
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
  background: palette.grey,
  surface: palette.white,
  surfaceStrong: "#F5F7F9",
  border: "#D3D8DD",
  text: palette.ink,
  textMuted: palette.muted,
  primary: palette.navy,
  primaryText: palette.white,
  accent: palette.cyan,
  accentSoft: palette.cyanSoft,
  success: palette.success,
  successSoft: palette.successSoft,
  warning: palette.warning,
  warningSoft: palette.warningSoft,
  danger: palette.danger,
  dangerSoft: palette.dangerSoft,
  gradientStart: palette.navy,
  gradientEnd: palette.cyan,
  inputBackground: palette.white,
  disabled: "#B8C0C8",
};

export const darkColors: ThemeColors = {
  background: "#0A1424",
  surface: "#121F33",
  surfaceStrong: "#1A2A42",
  border: "#24364F",
  text: "#F2F5F8",
  textMuted: "#9AA8B8",
  primary: "#2D6CB5",
  primaryText: palette.white,
  accent: palette.cyan,
  accentSoft: "#0F3A41",
  success: "#38C172",
  successSoft: "#12301F",
  warning: "#F2B134",
  warningSoft: "#3A2C0C",
  danger: "#F26B60",
  dangerSoft: "#3A1715",
  gradientStart: "#123F78",
  gradientEnd: "#0F7F8A",
  inputBackground: "#0F1B2E",
  disabled: "#34445A",
};
