/**
 * Cookie that holds the chosen theme. The server reads it while rendering the layout, so the right theme is
 * in the first HTML the browser receives. No script runs, so the Content-Security-Policy does not matter.
 */
export const THEME_COOKIE = "vtu.theme";

export type ThemeMode = "system" | "light" | "dark";

/** Anything other than "light" or "dark" (including no cookie) means follow the device setting. */
export function parseThemeMode(value: string | undefined): ThemeMode {
  return value === "light" || value === "dark" ? value : "system";
}
