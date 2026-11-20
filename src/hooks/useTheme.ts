"use client";

import { useSyncExternalStore } from "react";
import { themeStore, type ResolvedTheme, type ThemePreference } from "@/stores/theme-store";

export interface UseTheme {
  resolvedTheme: ResolvedTheme;
  setTheme: (preference: ThemePreference) => void;
  toggleTheme: () => void;
}

export function useTheme(): UseTheme {
  const resolvedTheme = useSyncExternalStore(
    themeStore.subscribe,
    themeStore.getSnapshot,
    themeStore.getServerSnapshot,
  );
  return { resolvedTheme, setTheme: themeStore.setPreference, toggleTheme: themeStore.toggle };
}
