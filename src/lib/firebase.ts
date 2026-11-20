/**
 * Firebase client bootstrap.
 *
 * The SDK is initialised lazily and only when the env config is complete
 * (see `src/config/env.ts`). Every getter returns `null` when Firebase is not
 * configured, so a missing key degrades features (sign-in, trending, mood
 * history) instead of crashing the whole page.
 */
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { env, isFirebaseConfigured } from "@/config/env";
import { createLogger } from "@/lib/logger";

const log = createLogger("firebase");

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;
let googleProvider: GoogleAuthProvider | null = null;
let analyticsPromise: Promise<Analytics | null> | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  if (app) return app;
  try {
    app = getApps().length ? getApp() : initializeApp(env.firebase);
  } catch (error) {
    log.error("Failed to initialise Firebase", { error });
    app = null;
  }
  return app;
}

export function getDb(): Firestore | null {
  if (db) return db;
  const firebaseApp = getFirebaseApp();
  db = firebaseApp ? getFirestore(firebaseApp) : null;
  return db;
}

export function getFirebaseAuth(): Auth | null {
  if (auth) return auth;
  const firebaseApp = getFirebaseApp();
  auth = firebaseApp ? getAuth(firebaseApp) : null;
  return auth;
}

export function getGoogleProvider(): GoogleAuthProvider {
  if (!googleProvider) {
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: "select_account" });
  }
  return googleProvider;
}

/** Resolves to `null` on the server, when unconfigured, or when the browser blocks analytics. */
export function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!analyticsPromise) {
    const firebaseApp = getFirebaseApp();
    analyticsPromise = firebaseApp
      ? isSupported()
          .then((supported) => (supported ? getAnalytics(firebaseApp) : null))
          .catch((error) => {
            log.warn("Analytics unavailable", { error });
            return null;
          })
      : Promise.resolve(null);
  }
  return analyticsPromise;
}
