import { useEffect, useState, useSyncExternalStore } from "react";

export type Theme = "dark" | "light";
export type ThemePreference = Theme | "system";

const key = "envarly-theme";
const query = "(prefers-color-scheme: dark)";

function subscribeToSystemTheme(notify: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

function systemIsDark() {
  return window.matchMedia(query).matches;
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(() => {
    const stored = localStorage.getItem(key);
    return stored === "dark" || stored === "light" ? stored : "system";
  });
  const dark = useSyncExternalStore(subscribeToSystemTheme, systemIsDark);
  const theme: Theme = preference === "system" ? (dark ? "dark" : "light") : preference;

  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle("light", theme === "light");
    html.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(key, preference);
  }, [preference]);

  return { theme, preference, setPreference };
}
