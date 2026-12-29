export type ThemeMode = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "xanifly-theme";

export function getSavedThemeMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  return saved === "light" || saved === "dark" ? saved : "system";
}

export function setDarkClassInstant(isDark: boolean): void {
  if (typeof document === "undefined") return;
  const style = document.createElement("style");
  style.appendChild(
    document.createTextNode(
      "*,*::before,*::after{-webkit-transition:none!important;-moz-transition:none!important;-o-transition:none!important;-ms-transition:none!important;transition:none!important}",
    ),
  );
  document.head.appendChild(style);
  document.documentElement.classList.toggle("dark", isDark);
  // Flush style recalculation before paint while transitions are disabled.
  void window.getComputedStyle(document.body).backgroundColor;
  window.setTimeout(() => {
    style.remove();
  }, 1);
}

export function applyThemeMode(mode: ThemeMode): void {
  if (typeof window === "undefined") return;
  if (mode === "system") {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDarkClassInstant(prefersDark);
  } else {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    setDarkClassInstant(mode === "dark");
  }
}
