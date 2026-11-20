/**
 * Theme store.
 *
 * The `<html>` element's `dark` class is the source of truth: the inline
 * `themeInitScript` sets it before first paint (no flash), and this store
 * reads and writes it. React subscribes through `useSyncExternalStore`
 * (see `src/hooks/useTheme.ts`), so there is no provider and no
 * setState-in-effect sync.
 *
 * Persisted under localStorage["clinikkit-theme"] as "light" | "dark" | "system".
 */

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "clinikkit-theme";

/** Runs in <head> before hydration. Kept dependency-free and tiny. */
export const themeInitScript = `(function(){try{var s=localStorage.getItem('${THEME_STORAGE_KEY}');var d=s==='dark'||((!s||s==='system')&&matchMedia('(prefers-color-scheme: dark)').matches);var c=document.documentElement.classList;c.toggle('dark',d);c.toggle('light',!d);}catch(e){}})();`;

const listeners = new Set<() => void>();

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

function systemPrefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function apply(preference: ThemePreference): void {
  const dark = preference === "dark" || (preference === "system" && systemPrefersDark());
  const classes = document.documentElement.classList;
  classes.toggle("dark", dark);
  classes.toggle("light", !dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  listeners.forEach((listener) => listener());
}

export const themeStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      if (readPreference() === "system") apply("system");
    };
    media.addEventListener("change", onSystemChange);
    return () => {
      listeners.delete(listener);
      media.removeEventListener("change", onSystemChange);
    };
  },

  getSnapshot(): ResolvedTheme {
    return document.documentElement.classList.contains("dark") ? "dark" : "light";
  },

  /** The server can't know the visitor's theme; the client snapshot takes over on hydration. */
  getServerSnapshot(): ResolvedTheme {
    return "light";
  },

  getPreference: readPreference,

  setPreference(preference: ThemePreference): void {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Storage can be blocked (private mode); the class still updates for this visit.
    }
    apply(preference);
  },

  toggle(): void {
    themeStore.setPreference(themeStore.getSnapshot() === "dark" ? "light" : "dark");
  },
};
