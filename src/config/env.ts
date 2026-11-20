/**
 * Environment configuration.
 *
 * Every value the app reads from the environment is declared and validated
 * here, so the rest of the code imports typed config instead of touching
 * `process.env` directly.
 *
 * Next.js only inlines `NEXT_PUBLIC_*` variables when they are referenced
 * literally, so each key below is spelled out rather than looked up by name.
 */
import { z } from "zod";

const optionalString = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .optional();

const publicEnvSchema = z.object({
  siteUrl: z.string().url().default("https://clinikkit.web.app"),
  googleSiteVerification: optionalString,
  web3formsAccessKey: optionalString,
  tmdbApiKey: optionalString,
  firebase: z.object({
    apiKey: optionalString,
    authDomain: optionalString,
    projectId: optionalString,
    storageBucket: optionalString,
    messagingSenderId: optionalString,
    appId: optionalString,
    measurementId: optionalString,
  }),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

function readPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || undefined,
    googleSiteVerification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    web3formsAccessKey: process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY,
    tmdbApiKey: process.env.NEXT_PUBLIC_TMDB_API_KEY,
    firebase: {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
    },
  });

  if (!parsed.success) {
    // Fail loudly at build time: a malformed URL here breaks canonical links,
    // the sitemap and Open Graph tags for every page.
    throw new Error(
      `Invalid environment configuration: ${parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`,
    );
  }

  return parsed.data;
}

export const env = readPublicEnv();

/** True when every Firebase key needed to boot the SDK is present. */
export const isFirebaseConfigured = Boolean(
  env.firebase.apiKey && env.firebase.projectId && env.firebase.appId,
);
