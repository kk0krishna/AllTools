"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const noop = () => () => {};

/**
 * Renders children only in the browser. The office tools start from localStorage,
 * which the static prerender cannot see, so rendering them there would mismatch on hydration.
 */
export function ClientOnly({ children }: { children: ReactNode }) {
  const isClient = useSyncExternalStore(noop, () => true, () => false);
  return isClient ? children : <div className="h-[70vh] animate-pulse rounded-xl border border-border bg-muted/40" aria-busy="true" />;
}
