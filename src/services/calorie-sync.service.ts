/**
 * Cloud sync & recovery service for the Calorie, Protein & Daily Energy Tracker.
 *
 * Stores each authenticated user's sanitized state at:
 *   users/{uid}/calorie_tracker/state
 *
 * Never throws; always returns Result<T> per ToolVerse service conventions.
 */
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { AppError, fail, ok, toAppError, type Result } from "@/lib/errors";
import { getDb } from "@/lib/firebase";
import { sanitizeTrackerState } from "@/tools/calculators/calorie-protein-tracker/engine";
import type { TrackerState } from "@/tools/calculators/calorie-protein-tracker/types";

export interface CloudTrackerSnapshot {
  state: TrackerState;
  updatedAt: number;
}

const DOC_COLLECTION = "calorie_tracker";
const DOC_ID = "state";

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function fetchCloudTrackerState(
  uid: string,
): Promise<Result<CloudTrackerSnapshot | null>> {
  const db = getDb();
  if (!db) {
    return fail(new AppError("not_configured", "Cloud sync is not configured."));
  }
  try {
    const ref = doc(db, "users", uid, DOC_COLLECTION, DOC_ID);
    const snap = await getDoc(ref);
    if (!snap.exists()) return ok(null);
    const data = snap.data();
    const parsed = sanitizeTrackerState(data?.state);
    if (!parsed) return ok(null);
    const updatedAt = typeof data?.updatedAt === "number" ? data.updatedAt : Date.now();
    return ok({ state: parsed, updatedAt });
  } catch (error) {
    return fail(toAppError(error, "network"));
  }
}

export async function saveCloudTrackerState(
  uid: string,
  state: TrackerState,
  updatedAt: number,
): Promise<Result<number>> {
  const db = getDb();
  if (!db) {
    return fail(new AppError("not_configured", "Cloud sync is not configured."));
  }
  try {
    const ref = doc(db, "users", uid, DOC_COLLECTION, DOC_ID);
    const cleanState = stripUndefinedDeep(state);
    await setDoc(ref, {
      state: cleanState,
      updatedAt,
      schemaVersion: 1,
    });
    return ok(updatedAt);
  } catch (error) {
    return fail(toAppError(error, "network"));
  }
}

export function subscribeCloudTrackerState(
  uid: string,
  onSnapshotData: (snapshot: CloudTrackerSnapshot | null) => void,
  onError: (message: string) => void,
): () => void {
  const db = getDb();
  if (!db) return () => {};
  const ref = doc(db, "users", uid, DOC_COLLECTION, DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onSnapshotData(null);
        return;
      }
      const data = snap.data();
      const parsed = sanitizeTrackerState(data?.state);
      if (!parsed) {
        onSnapshotData(null);
        return;
      }
      const updatedAt = typeof data?.updatedAt === "number" ? data.updatedAt : 0;
      onSnapshotData({ state: parsed, updatedAt });
    },
    (error) => {
      const appErr = toAppError(error, "network");
      onError(appErr.userMessage);
    },
  );
}
