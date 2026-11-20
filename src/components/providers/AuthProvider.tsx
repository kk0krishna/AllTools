"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  browserLocalPersistence,
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { getFirebaseAuth, getGoogleProvider } from "@/lib/firebase";
import { AppError, getUserMessage, toAppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("auth");

export interface AuthContextValue {
  user: User | null;
  /** True until Firebase reports the initial auth state. */
  loading: boolean;
  /** Visitor-safe message for the last failed auth action. */
  authError: string | null;
  /** False when Firebase isn't configured on this deployment. */
  isAvailable: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = getFirebaseAuth();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(auth !== null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) return;
    let active = true;

    // Finish a pending Google redirect before trusting a null user.
    const redirectSettled = setPersistence(auth, browserLocalPersistence)
      .then(() => getRedirectResult(auth))
      .catch((error: unknown) => {
        log.error("Redirect sign-in failed", { error });
        if (active) setAuthError(getUserMessage(toAppError(error, "auth")));
      });

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) await redirectSettled;
      if (!active) return;
      setUser(currentUser);
      setLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    if (!auth) {
      setAuthError(new AppError("not_configured").userMessage);
      return;
    }
    try {
      await signInWithRedirect(auth, getGoogleProvider());
    } catch (error) {
      log.error("Google sign-in failed", { error });
      setAuthError(getUserMessage(toAppError(error, "auth")));
    }
  }, [auth]);

  const signOut = useCallback(async () => {
    if (!auth) return;
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      log.error("Sign-out failed", { error });
      setAuthError(getUserMessage(toAppError(error, "auth")));
    }
  }, [auth]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, authError, isAvailable: auth !== null, signInWithGoogle, signOut }),
    [user, loading, authError, auth, signInWithGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
