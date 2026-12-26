/** localStorage key for the chosen theme. Missing or "system" means follow the device setting. */
export const THEME_KEY = "vtu.theme";

export type ThemeMode = "system" | "light" | "dark";

/**
 * Runs before first paint so the page never flashes the wrong theme. Kept as a string so it can be
 * injected into the document head. It sets data-theme="dark" on <html>, and follows the device setting
 * live when the mode is "system".
 */
export const THEME_INIT_SCRIPT = `(function(){try{var root=document.documentElement;var mq=window.matchMedia("(prefers-color-scheme: dark)");function apply(){var m=localStorage.getItem("${THEME_KEY}");var dark=m==="dark"||(m!=="light"&&mq.matches);if(dark)root.setAttribute("data-theme","dark");else root.removeAttribute("data-theme");}apply();mq.addEventListener("change",apply);}catch(e){}})();`;
