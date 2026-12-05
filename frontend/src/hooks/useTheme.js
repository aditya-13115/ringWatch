import { useCallback, useState } from "react";

// Light is the default theme. The choice is saved only when the person
// toggles it, so an unset preference never gets pinned. The key is new
// ("rw-theme"): the old "theme" key was written on every visit and would
// otherwise keep returning visitors on the previous dark default.
const STORAGE_KEY = "rw-theme";
const THEME_COLOR = { light: "#e4e7ea", dark: "#161314" };

function readInitial() {
  if (typeof document === "undefined") return "light";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function apply(theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_COLOR[theme]);
}

export default function useTheme() {
  const [theme, setTheme] = useState(readInitial);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === "dark" ? "light" : "dark";
      apply(next);
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Storage can be blocked; the theme still applies for this visit.
      }
      return next;
    });
  }, []);

  return { theme, isDark: theme === "dark", toggle };
}
