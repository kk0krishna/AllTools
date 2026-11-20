"use client";

/**
 * Every client-side provider, composed once for the root layout.
 *
 * State ownership:
 *   - Server state (Firestore reads): React Query, cached per session.
 *   - Auth session: AuthProvider (Firebase).
 *   - Theme: external store in `src/stores/theme-store.ts` (no provider needed).
 *   - Tool UI state: local to each tool component.
 */
import { Suspense, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAnalytics } from "@/hooks/useAnalytics";
import { AuthProvider } from "./AuthProvider";

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false },
    },
  });
}

/** `useSearchParams` needs a Suspense boundary in statically exported pages. */
function PageViewTracker() {
  useAnalytics();
  return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Suspense fallback={null}>
          <PageViewTracker />
        </Suspense>
        {children}
      </AuthProvider>
    </QueryClientProvider>
  );
}
