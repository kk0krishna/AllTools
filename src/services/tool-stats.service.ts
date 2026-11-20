/**
 * Usage statistics backed by Firestore.
 *
 * Collections (unchanged from the original implementation):
 *   pageViews            { path, url, timestamp, userAgent, referrer }
 *   toolStats/{slug}     { views: number, lastVisited: Timestamp }
 *
 * All functions resolve to a `Result` and never throw, so analytics can
 * never break a page.
 */
import {
  addDoc,
  collection,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { logEvent } from "firebase/analytics";
import { AppError, fail, ok, toAppError, type Result } from "@/lib/errors";
import { getDb, getFirebaseAnalytics } from "@/lib/firebase";

const TOOL_PATH = /^\/tools\/[^/]+\/([^/]+)\/?$/;

export function getToolSlugFromPath(pathname: string): string | null {
  return TOOL_PATH.exec(pathname)?.[1] ?? null;
}

export async function fetchMostViewedSlugs(max = 8): Promise<Result<string[]>> {
  const db = getDb();
  if (!db) return fail(new AppError("not_configured", "Firestore is not configured"));
  try {
    const snapshot = await getDocs(query(collection(db, "toolStats"), orderBy("views", "desc"), limit(max)));
    return ok(snapshot.docs.map((entry) => entry.id));
  } catch (error) {
    return fail(toAppError(error, "network"));
  }
}

export interface PageViewInput {
  pathname: string;
  search: string;
}

export async function recordPageView({ pathname, search }: PageViewInput): Promise<Result<void>> {
  const url = search ? `${pathname}?${search}` : pathname;

  const analytics = await getFirebaseAnalytics();
  if (analytics) {
    logEvent(analytics, "page_view", {
      page_path: url,
      page_location: window.location.href,
      page_title: document.title,
    });
  }

  const db = getDb();
  if (!db) return fail(new AppError("not_configured", "Firestore is not configured"));

  try {
    const writes: Promise<unknown>[] = [
      addDoc(collection(db, "pageViews"), {
        path: pathname,
        url,
        timestamp: serverTimestamp(),
        userAgent: navigator.userAgent,
        referrer: document.referrer,
      }),
    ];

    const slug = getToolSlugFromPath(pathname);
    if (slug) {
      writes.push(
        setDoc(doc(db, "toolStats", slug), { views: increment(1), lastVisited: serverTimestamp() }, { merge: true }),
      );
    }

    await Promise.all(writes);
    return ok(undefined);
  } catch (error) {
    return fail(toAppError(error, "network"));
  }
}
