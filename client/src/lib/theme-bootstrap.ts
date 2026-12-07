export type ThemeMode = "light" | "dark" | "system";
export type ResolvedThemeMode = "light" | "dark";

export const THEME_COLOR_LIGHT = "#ffffff";
export const THEME_COLOR_DARK = "#121011";

/**
 * Minified blocking pre-paint theme script embedded in `client/index.html`.
 * Keep in exact sync with `theme-bootstrap.test.ts` and the CSP `'sha256-...'`
 * hash in `client/nginx.conf`.
 */
export const THEME_BOOTSTRAP_INLINE_SCRIPT =
  '!function(){try{var s=localStorage.getItem("theme"),d=window.matchMedia("(prefers-color-scheme: dark)").matches,t="light"===s||"dark"===s?s:d?"dark":"light",r=document.documentElement;r.classList.remove("light","dark"),r.classList.add(t),r.style.colorScheme=t;var m=document.querySelector(\'meta[name="theme-color"]\');m&&m.setAttribute("content","dark"===t?"#121011":"#ffffff")}catch(e){}}();';

/**
 * Resolves the concrete light/dark theme, CSS `color-scheme`, and browser
 * `theme-color` meta value from stored user preference and OS color scheme.
 */
export function resolveThemePreference(params: {
  storedTheme: string | null | undefined;
  systemPrefersDark: boolean;
}): {
  resolvedTheme: ResolvedThemeMode;
  colorScheme: ResolvedThemeMode;
  themeColor: string;
} {
  const { storedTheme, systemPrefersDark } = params;
  const resolvedTheme: ResolvedThemeMode =
    storedTheme === "light" || storedTheme === "dark"
      ? storedTheme
      : systemPrefersDark
        ? "dark"
        : "light";

  return {
    resolvedTheme,
    colorScheme: resolvedTheme,
    themeColor:
      resolvedTheme === "dark" ? THEME_COLOR_DARK : THEME_COLOR_LIGHT,
  };
}
