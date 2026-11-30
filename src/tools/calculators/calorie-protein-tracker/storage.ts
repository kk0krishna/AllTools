"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  fetchCloudTrackerState,
  saveCloudTrackerState,
  subscribeCloudTrackerState,
} from "@/services/calorie-sync.service";
import {
  buildHistoryCsv,
  computeAdaptiveCalibration,
  computeDailySummary,
  computeMetabolicPlan,
  computeRollingWeightAverage,
  computeStreaksAndMotivation,
  createEmptyDailyLog,
  createInitialTrackerState,
  DEFAULT_PROFILE,
  DEFAULT_QUICK_FOODS,
  DEFAULT_REMINDERS,
  getLocalDateKey,
  mergeTrackerStates,
  sanitizeTrackerState,
  shiftDateKey,
} from "./engine";
import type {
  ActivityEntry,
  AdherenceTag,
  CustomFieldDef,
  DailyLog,
  FoodEntry,
  QuickFoodItem,
  ReminderSettings,
  ReminderSlot,
  ReminderSlotId,
  TrackerState,
  UserProfile,
} from "./types";

const STORAGE_KEY = "clinikkit_calorie_protein_tracker_v1";
const UPDATED_AT_KEY = "clinikkit_calorie_updated_at_v1";
const NOTIFIED_KEY = "clinikkit_calorie_notified_slots_v1";
const SERVER_SNAPSHOT: TrackerState = createInitialTrackerState();

const newId = (prefix = "id") =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? `${prefix}-${crypto.randomUUID().slice(0, 8)}`
    : `${prefix}-${Math.random().toString(36).slice(2, 10)}`;

const listeners = new Set<() => void>();
let clientStateCache: TrackerState | null = null;
let clientUpdatedAtCache = 0;

function readUpdatedAt(): number {
  if (clientUpdatedAtCache > 0) return clientUpdatedAtCache;
  try {
    const raw = window.localStorage.getItem(UPDATED_AT_KEY);
    const num = Number(raw);
    if (Number.isFinite(num) && num > 0) {
      clientUpdatedAtCache = num;
      return num;
    }
  } catch {
    // ignore
  }
  return 0;
}

function writeUpdatedAt(ts: number) {
  clientUpdatedAtCache = ts;
  try {
    window.localStorage.setItem(UPDATED_AT_KEY, String(ts));
  } catch {
    // ignore
  }
}

function readClientState(): TrackerState {
  if (clientStateCache) return clientStateCache;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = sanitizeTrackerState(JSON.parse(saved));
      if (parsed) {
        clientStateCache = parsed;
        readUpdatedAt();
        return clientStateCache;
      }
    }
  } catch {
    // Fall back to fresh initial state when localStorage is blocked or invalid
  }
  clientStateCache = createInitialTrackerState();
  return clientStateCache;
}

function updateTrackerStore(
  updater: (prev: TrackerState) => TrackerState,
  options?: { updatedAt?: number; skipTimestamp?: boolean },
) {
  const prev = readClientState();
  const next = updater(prev);
  clientStateCache = next;
  if (!options?.skipTimestamp) {
    writeUpdatedAt(options?.updatedAt ?? Date.now());
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Keep updated state in memory if storage quota is full
  }
  listeners.forEach((listener) => listener());
}

function subscribeStore(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      clientStateCache = null;
      clientUpdatedAtCache = 0;
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

const subscribeNoop = () => () => {};
const getIsClient = () => true;
const getIsServer = () => false;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function usePwaInstall(isClient: boolean) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setInstalledNow(true);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const isStandalone = useMemo(() => {
    if (!isClient) return false;
    return (
      installedNow ||
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  }, [isClient, installedNow]);

  const isIos = useMemo(() => {
    if (!isClient) return false;
    return /iPad|iPhone|iPod/.test(window.navigator.userAgent);
  }, [isClient]);

  const triggerInstall = useCallback(async (): Promise<"accepted" | "dismissed" | "manual"> => {
    if (!deferredPrompt) return "manual";
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice.outcome === "accepted") setInstalledNow(true);
      return choice.outcome;
    } catch {
      return "manual";
    }
  }, [deferredPrompt]);

  return {
    canNativeInstall: Boolean(deferredPrompt),
    isStandalone,
    isIos,
    triggerInstall,
  };
}

async function deliverBrowserNotification(title: string, body: string, tag: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission !== "granted") return false;
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && "showNotification" in reg) {
        await reg.showNotification(title, {
          body,
          tag,
          icon: "/tools-icons/calorie-protein-tracker/icon-192x192.png",
          badge: "/tools-icons/calorie-protein-tracker/icon-192x192.png",
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      tag,
      icon: "/tools-icons/calorie-protein-tracker/icon-192x192.png",
    });
    return true;
  } catch {
    return false;
  }
}

export type CloudSyncStatus = "idle" | "syncing" | "synced" | "error";

export function useCalorieTracker() {
  const auth = useAuth();
  const isClient = useSyncExternalStore(subscribeNoop, getIsClient, getIsServer);
  const state = useSyncExternalStore(
    subscribeStore,
    readClientState,
    () => SERVER_SNAPSHOT,
  );
  const todayKey = useMemo(() => (isClient ? getLocalDateKey() : "2026-01-01"), [isClient]);
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const selectedDate = pickedDate ?? todayKey;

  const [permissionOverride, setPermissionOverride] = useState<NotificationPermission | null>(null);
  const [dueReminder, setDueReminder] = useState<ReminderSlot | null>(null);
  const notifiedSetRef = useRef<Set<string> | null>(null);

  // Cloud sync state
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const lastCloudHandledAtRef = useRef<number>(0);
  const debounceTimerRef = useRef<number | null>(null);
  const initialHydratedUidRef = useRef<string | null>(null);

  const notificationPermission: NotificationPermission | "unsupported" = useMemo(() => {
    if (!isClient) return "default";
    if (!("Notification" in window)) return "unsupported";
    return permissionOverride ?? Notification.permission;
  }, [isClient, permissionOverride]);

  const setSelectedDate = useCallback((dateKey: string) => {
    setPickedDate(dateKey);
  }, []);

  const pushStateToCloud = useCallback(
    async (uid: string, snapshot: TrackerState, ts: number) => {
      setSyncStatus("syncing");
      setSyncError(null);
      lastCloudHandledAtRef.current = ts;
      const res = await saveCloudTrackerState(uid, snapshot, ts);
      if (!res.ok) {
        setSyncStatus("error");
        setSyncError(res.error.userMessage);
        return false;
      }
      setSyncStatus("synced");
      setLastSyncedAt(res.data);
      return true;
    },
    [],
  );

  // Sync & subscribe when user signs in
  useEffect(() => {
    const uid = auth.user?.uid;
    if (!isClient || !uid) {
      initialHydratedUidRef.current = null;
      return;
    }

    let active = true;

    const bootstrapSync = async () => {
      setSyncStatus("syncing");
      setSyncError(null);
      const remoteRes = await fetchCloudTrackerState(uid);
      if (!active) return;

      if (!remoteRes.ok) {
        setSyncStatus("error");
        setSyncError(remoteRes.error.userMessage);
        return;
      }

      const localState = readClientState();
      const localTs = readUpdatedAt();
      const remoteSnap = remoteRes.data;

      if (remoteSnap) {
        const merged = mergeTrackerStates(
          localState,
          remoteSnap.state,
          localTs,
          remoteSnap.updatedAt,
        );
        const mergedTs = Math.max(localTs, remoteSnap.updatedAt, Date.now());
        lastCloudHandledAtRef.current = mergedTs;
        updateTrackerStore(() => merged, { updatedAt: mergedTs });

        // Push merged result back if local held new data or different timestamp
        const localHasData =
          localState.onboardingCompleted ||
          Object.values(localState.logsByProfile).some((m) => Object.keys(m).length > 0);
        if (localHasData && localTs > remoteSnap.updatedAt) {
          await pushStateToCloud(uid, merged, mergedTs);
        } else {
          setSyncStatus("synced");
          setLastSyncedAt(remoteSnap.updatedAt);
        }
      } else {
        // First time syncing this account: upload local progress if user has started
        const localHasData =
          localState.onboardingCompleted ||
          Object.values(localState.logsByProfile).some((m) => Object.keys(m).length > 0);
        if (localHasData) {
          const ts = localTs || Date.now();
          await pushStateToCloud(uid, localState, ts);
        } else {
          setSyncStatus("synced");
          setLastSyncedAt(Date.now());
        }
      }

      initialHydratedUidRef.current = uid;
    };

    void bootstrapSync();

    const unsubscribe = subscribeCloudTrackerState(
      uid,
      (remoteSnap) => {
        if (!active || !remoteSnap) return;
        if (initialHydratedUidRef.current !== uid) return;
        if (remoteSnap.updatedAt <= lastCloudHandledAtRef.current) return;

        const localState = readClientState();
        const localTs = readUpdatedAt();
        if (remoteSnap.updatedAt <= localTs) return;

        lastCloudHandledAtRef.current = remoteSnap.updatedAt;
        const merged = mergeTrackerStates(
          localState,
          remoteSnap.state,
          localTs,
          remoteSnap.updatedAt,
        );
        updateTrackerStore(() => merged, { updatedAt: remoteSnap.updatedAt });
        setSyncStatus("synced");
        setLastSyncedAt(remoteSnap.updatedAt);
      },
      (msg) => {
        if (!active) return;
        setSyncStatus("error");
        setSyncError(msg);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth.user?.uid, isClient, pushStateToCloud]);

  // Debounced background push whenever local state changes while signed in
  const scheduleCloudPush = useCallback(
    (nextState: TrackerState) => {
      const uid = auth.user?.uid;
      if (!uid) return;
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        const ts = readUpdatedAt() || Date.now();
        void pushStateToCloud(uid, nextState, ts);
      }, 1200);
    },
    [auth.user?.uid, pushStateToCloud],
  );

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const mutateAndSync = useCallback(
    (updater: (prev: TrackerState) => TrackerState) => {
      updateTrackerStore(updater);
      scheduleCloudPush(readClientState());
    },
    [scheduleCloudPush],
  );

  const syncNow = useCallback(async () => {
    const uid = auth.user?.uid;
    if (!uid) return false;
    setSyncStatus("syncing");
    setSyncError(null);
    const remoteRes = await fetchCloudTrackerState(uid);
    if (!remoteRes.ok) {
      setSyncStatus("error");
      setSyncError(remoteRes.error.userMessage);
      return false;
    }
    const local = readClientState();
    const localTs = readUpdatedAt() || Date.now();
    const merged = remoteRes.data
      ? mergeTrackerStates(local, remoteRes.data.state, localTs, remoteRes.data.updatedAt)
      : local;
    const ts = Date.now();
    updateTrackerStore(() => merged, { updatedAt: ts });
    return pushStateToCloud(uid, merged, ts);
  }, [auth.user?.uid, pushStateToCloud]);

  const restoreFromCloud = useCallback(async () => {
    const uid = auth.user?.uid;
    if (!uid) return { ok: false as const, message: "Sign in first to restore." };
    setSyncStatus("syncing");
    setSyncError(null);
    const remoteRes = await fetchCloudTrackerState(uid);
    if (!remoteRes.ok) {
      setSyncStatus("error");
      setSyncError(remoteRes.error.userMessage);
      return { ok: false as const, message: remoteRes.error.userMessage };
    }
    if (!remoteRes.data) {
      setSyncStatus("synced");
      return { ok: false as const, message: "No cloud backup found for this account yet." };
    }
    const ts = remoteRes.data.updatedAt || Date.now();
    lastCloudHandledAtRef.current = ts;
    updateTrackerStore(() => remoteRes.data!.state, { updatedAt: ts });
    setSyncStatus("synced");
    setLastSyncedAt(ts);
    return { ok: true as const, message: "Restored progress from your cloud account." };
  }, [auth.user?.uid]);

  const activeProfile = useMemo(
    () => state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0],
    [state.profiles, state.activeProfileId],
  );

  const plan = useMemo(() => computeMetabolicPlan(activeProfile), [activeProfile]);

  const activeLogsMap = useMemo(
    () => state.logsByProfile[activeProfile.id] ?? {},
    [state.logsByProfile, activeProfile.id],
  );

  const selectedLog = useMemo(
    () => activeLogsMap[selectedDate] ?? createEmptyDailyLog(selectedDate),
    [activeLogsMap, selectedDate],
  );

  const todayLog = useMemo(
    () => activeLogsMap[todayKey] ?? createEmptyDailyLog(todayKey),
    [activeLogsMap, todayKey],
  );

  const dailySummary = useMemo(
    () => computeDailySummary(activeProfile, plan, selectedLog),
    [activeProfile, plan, selectedLog],
  );

  const todaySummary = useMemo(
    () => computeDailySummary(activeProfile, plan, todayLog),
    [activeProfile, plan, todayLog],
  );

  const motivation = useMemo(
    () => computeStreaksAndMotivation(activeLogsMap, todayKey, plan, todaySummary),
    [activeLogsMap, todayKey, plan, todaySummary],
  );

  const rollingWeight7d = useMemo(
    () => computeRollingWeightAverage(activeLogsMap, selectedDate, 7),
    [activeLogsMap, selectedDate],
  );

  const calibration = useMemo(
    () => computeAdaptiveCalibration(activeLogsMap, plan),
    [activeLogsMap, plan],
  );

  const reminders = state.reminders ?? DEFAULT_REMINDERS;

  // Periodic reminder check
  useEffect(() => {
    if (!isClient || !reminders.enabled) return;

    if (!notifiedSetRef.current) {
      try {
        const raw = window.localStorage.getItem(NOTIFIED_KEY);
        notifiedSetRef.current = new Set(raw ? (JSON.parse(raw) as string[]) : []);
      } catch {
        notifiedSetRef.current = new Set();
      }
    }

    const checkSlots = async () => {
      const now = new Date();
      const dateKey = getLocalDateKey(now);
      const nowMins = now.getHours() * 60 + now.getMinutes();

      for (const slot of reminders.slots) {
        if (!slot.enabled) continue;
        const [hh, mm] = slot.time.split(":").map(Number);
        const slotMins = (hh || 0) * 60 + (mm || 0);
        const diff = nowMins - slotMins;
        if (diff >= 0 && diff <= 45) {
          const key = `${dateKey}:${slot.id}`;
          if (notifiedSetRef.current?.has(key)) continue;
          notifiedSetRef.current?.add(key);
          try {
            const recent = Array.from(notifiedSetRef.current ?? []).slice(-30);
            window.localStorage.setItem(NOTIFIED_KEY, JSON.stringify(recent));
          } catch {
            // ignore
          }
          setDueReminder(slot);
          await deliverBrowserNotification(
            `${slot.label} · Calorie & Protein`,
            slot.body,
            key,
          );
        }
      }
    };

    const timer = window.setInterval(() => {
      void checkSlots();
    }, 30_000);
    const initialKick = window.setTimeout(() => {
      void checkSlots();
    }, 1200);
    const onVisible = () => {
      if (document.visibilityState === "visible") void checkSlots();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(timer);
      window.clearTimeout(initialKick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isClient, reminders]);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported" as const;
    }
    try {
      const result = await Notification.requestPermission();
      setPermissionOverride(result);
      if (result === "granted") {
        mutateAndSync((prev) => ({
          ...prev,
          reminders: { ...(prev.reminders ?? DEFAULT_REMINDERS), enabled: true },
        }));
      }
      return result;
    } catch {
      return "denied" as const;
    }
  }, [mutateAndSync]);

  const sendTestNotification = useCallback(async () => {
    return deliverBrowserNotification(
      "Calorie & Protein Tracker",
      `Reminders active! Today's target: ${plan.targetCalories} kcal · ${plan.proteinGrams}g protein.`,
      `test-${Date.now()}`,
    );
  }, [plan.targetCalories, plan.proteinGrams]);

  const updateReminders = useCallback(
    (patch: Partial<ReminderSettings>) => {
      mutateAndSync((prev) => ({
        ...prev,
        reminders: { ...(prev.reminders ?? DEFAULT_REMINDERS), ...patch },
      }));
    },
    [mutateAndSync],
  );

  const toggleReminderSlot = useCallback(
    (slotId: ReminderSlotId) => {
      mutateAndSync((prev) => {
        const current = prev.reminders ?? DEFAULT_REMINDERS;
        return {
          ...prev,
          reminders: {
            ...current,
            slots: current.slots.map((s) => (s.id === slotId ? { ...s, enabled: !s.enabled } : s)),
          },
        };
      });
    },
    [mutateAndSync],
  );

  const updateReminderSlotTime = useCallback(
    (slotId: ReminderSlotId, time: string) => {
      mutateAndSync((prev) => {
        const current = prev.reminders ?? DEFAULT_REMINDERS;
        return {
          ...prev,
          reminders: {
            ...current,
            slots: current.slots.map((s) => (s.id === slotId ? { ...s, time } : s)),
          },
        };
      });
    },
    [mutateAndSync],
  );

  const dismissInstallPrompt = useCallback(() => {
    mutateAndSync((prev) => ({ ...prev, installPromptDismissed: true }));
  }, [mutateAndSync]);

  const completeOnboarding = useCallback(
    (patch?: Partial<UserProfile>) => {
      mutateAndSync((prev) => ({
        ...prev,
        onboardingCompleted: true,
        profiles: patch
          ? prev.profiles.map((p) => (p.id === prev.activeProfileId ? { ...p, ...patch } : p))
          : prev.profiles,
      }));
    },
    [mutateAndSync],
  );

  const reopenOnboarding = useCallback(() => {
    mutateAndSync((prev) => ({ ...prev, onboardingCompleted: false }));
  }, [mutateAndSync]);

  const updateActiveProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      mutateAndSync((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === prev.activeProfileId ? { ...p, ...patch } : p)),
      }));
    },
    [mutateAndSync],
  );

  const switchProfile = useCallback(
    (profileId: string) => {
      mutateAndSync((prev) => {
        if (!prev.profiles.some((p) => p.id === profileId)) return prev;
        return { ...prev, activeProfileId: profileId };
      });
    },
    [mutateAndSync],
  );

  const createProfile = useCallback(
    (name: string, patch?: Partial<UserProfile>) => {
      const id = newId("prof");
      const created: UserProfile = {
        ...DEFAULT_PROFILE,
        ...patch,
        id,
        name: name.trim() || "New Profile",
      };
      mutateAndSync((prev) => ({
        ...prev,
        activeProfileId: id,
        profiles: [...prev.profiles, created],
        logsByProfile: { ...prev.logsByProfile, [id]: {} },
      }));
      return id;
    },
    [mutateAndSync],
  );

  const deleteProfile = useCallback(
    (profileId: string) => {
      mutateAndSync((prev) => {
        if (prev.profiles.length <= 1) return prev;
        const nextProfiles = prev.profiles.filter((p) => p.id !== profileId);
        const nextLogs = { ...prev.logsByProfile };
        delete nextLogs[profileId];
        const nextActive =
          prev.activeProfileId === profileId ? nextProfiles[0].id : prev.activeProfileId;
        return {
          ...prev,
          activeProfileId: nextActive,
          profiles: nextProfiles,
          logsByProfile: nextLogs,
        };
      });
    },
    [mutateAndSync],
  );

  const mutateLogForDate = useCallback(
    (dateKey: string, updater: (current: DailyLog) => DailyLog) => {
      mutateAndSync((prev) => {
        const pid = prev.activeProfileId;
        const profileLogs = prev.logsByProfile[pid] ?? {};
        const current = profileLogs[dateKey] ?? createEmptyDailyLog(dateKey);
        const next = updater(current);
        return {
          ...prev,
          logsByProfile: {
            ...prev.logsByProfile,
            [pid]: {
              ...profileLogs,
              [dateKey]: next,
            },
          },
        };
      });
    },
    [mutateAndSync],
  );

  const addFood = useCallback(
    (entry: Omit<FoodEntry, "id" | "createdAt">, dateKey = selectedDate) => {
      const item: FoodEntry = {
        ...entry,
        id: newId("food"),
        createdAt: Date.now(),
      };
      mutateLogForDate(dateKey, (log) => ({
        ...log,
        foods: [...log.foods, item],
      }));
    },
    [mutateLogForDate, selectedDate],
  );

  const removeFood = useCallback(
    (foodId: string, dateKey = selectedDate) => {
      mutateLogForDate(dateKey, (log) => ({
        ...log,
        foods: log.foods.filter((f) => f.id !== foodId),
      }));
    },
    [mutateLogForDate, selectedDate],
  );

  const copyFoodsFromPreviousDay = useCallback(
    (targetDateKey = selectedDate) => {
      const prevKey = shiftDateKey(targetDateKey, -1);
      const prevFoods = activeLogsMap[prevKey]?.foods ?? [];
      if (prevFoods.length === 0) return 0;
      const cloned = prevFoods.map((f) => ({
        ...f,
        id: newId("food"),
        createdAt: Date.now(),
      }));
      mutateLogForDate(targetDateKey, (log) => ({
        ...log,
        foods: [...log.foods, ...cloned],
      }));
      return cloned.length;
    },
    [activeLogsMap, mutateLogForDate, selectedDate],
  );

  const setSteps = useCallback(
    (steps: number | undefined, dateKey = selectedDate) => {
      mutateLogForDate(dateKey, (log) => ({
        ...log,
        steps,
      }));
    },
    [mutateLogForDate, selectedDate],
  );

  const addActivity = useCallback(
    (entry: Omit<ActivityEntry, "id" | "createdAt">, dateKey = selectedDate) => {
      const item: ActivityEntry = {
        ...entry,
        id: newId("act"),
        createdAt: Date.now(),
      };
      mutateLogForDate(dateKey, (log) => ({
        ...log,
        activities: [...log.activities, item],
      }));
    },
    [mutateLogForDate, selectedDate],
  );

  const removeActivity = useCallback(
    (activityId: string, dateKey = selectedDate) => {
      mutateLogForDate(dateKey, (log) => ({
        ...log,
        activities: log.activities.filter((a) => a.id !== activityId),
      }));
    },
    [mutateLogForDate, selectedDate],
  );

  const setDailyWeight = useCallback(
    (weightKg: number | undefined, dateKey = selectedDate) => {
      mutateLogForDate(dateKey, (log) => ({
        ...log,
        weightKg,
      }));
      if (weightKg && weightKg > 25 && dateKey === todayKey) {
        updateActiveProfile({ weightKg: Number(weightKg.toFixed(1)) });
      }
    },
    [mutateLogForDate, selectedDate, todayKey, updateActiveProfile],
  );

  const setDailyMeta = useCallback(
    (
      patch: { adherenceTag?: AdherenceTag; notes?: string },
      dateKey = selectedDate,
    ) => {
      mutateLogForDate(dateKey, (log) => ({
        ...log,
        ...patch,
      }));
    },
    [mutateLogForDate, selectedDate],
  );

  const setCustomFieldValue = useCallback(
    (fieldId: string, value: number | boolean | undefined, dateKey = selectedDate) => {
      mutateLogForDate(dateKey, (log) => {
        const nextValues = { ...log.customValues };
        if (value === undefined) delete nextValues[fieldId];
        else nextValues[fieldId] = value;
        return { ...log, customValues: nextValues };
      });
    },
    [mutateLogForDate, selectedDate],
  );

  const deleteDayLog = useCallback(
    (dateKey: string) => {
      mutateAndSync((prev) => {
        const pid = prev.activeProfileId;
        const nextProfileLogs = { ...(prev.logsByProfile[pid] ?? {}) };
        delete nextProfileLogs[dateKey];
        return {
          ...prev,
          logsByProfile: {
            ...prev.logsByProfile,
            [pid]: nextProfileLogs,
          },
        };
      });
    },
    [mutateAndSync],
  );

  const addQuickFood = useCallback(
    (item: Omit<QuickFoodItem, "id">) => {
      const created: QuickFoodItem = { ...item, id: newId("qf"), isDefault: false };
      mutateAndSync((prev) => ({
        ...prev,
        quickFoods: [created, ...prev.quickFoods],
      }));
    },
    [mutateAndSync],
  );

  const removeQuickFood = useCallback(
    (id: string) => {
      mutateAndSync((prev) => ({
        ...prev,
        quickFoods: prev.quickFoods.filter((q) => q.id !== id),
      }));
    },
    [mutateAndSync],
  );

  const restoreDefaultQuickFoods = useCallback(() => {
    mutateAndSync((prev) => {
      const existingIds = new Set(prev.quickFoods.map((q) => q.id));
      const missing = DEFAULT_QUICK_FOODS.filter((q) => !existingIds.has(q.id));
      return {
        ...prev,
        quickFoods: [...prev.quickFoods, ...missing],
      };
    });
  }, [mutateAndSync]);

  const addCustomField = useCallback(
    (field: Omit<CustomFieldDef, "id">) => {
      const created: CustomFieldDef = { ...field, id: newId("cf") };
      mutateAndSync((prev) => ({
        ...prev,
        customFields: [...prev.customFields, created],
      }));
    },
    [mutateAndSync],
  );

  const removeCustomField = useCallback(
    (fieldId: string) => {
      mutateAndSync((prev) => ({
        ...prev,
        customFields: prev.customFields.filter((f) => f.id !== fieldId),
      }));
    },
    [mutateAndSync],
  );

  const exportCsv = useCallback(() => {
    const csv = buildHistoryCsv(activeProfile, plan, activeLogsMap, state.customFields);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `clinikkit-nutrition-history-${todayKey}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [activeProfile, plan, activeLogsMap, state.customFields, todayKey]);

  const exportBackupJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `calorie-tracker-backup-${todayKey}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [state, todayKey]);

  const importBackupJson = useCallback(
    (file: File) =>
      new Promise<number>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const parsed = sanitizeTrackerState(JSON.parse(String(e.target?.result)));
            if (!parsed) throw new Error("Invalid backup format");
            mutateAndSync(() => parsed);
            const count = Object.keys(parsed.logsByProfile[parsed.activeProfileId] ?? {}).length;
            resolve(count);
          } catch {
            reject(new Error("That file is not a valid Calorie & Protein Tracker backup."));
          }
        };
        reader.onerror = () => reject(new Error("Could not read the selected file."));
        reader.readAsText(file);
      }),
    [mutateAndSync],
  );

  const seedSampleHistory = useCallback(() => {
    const baseWeight = activeProfile.weightKg;
    const isCutting = plan.effectiveDelta < -100;
    const isBulking = plan.effectiveDelta > 100;
    const weeklyTrend = isCutting ? -0.38 : isBulking ? 0.28 : 0.0;

    mutateAndSync((prev) => {
      const pid = prev.activeProfileId;
      const nextLogs: Record<string, DailyLog> = { ...(prev.logsByProfile[pid] ?? {}) };
      for (let i = 13; i >= 0; i -= 1) {
        const dateKey = shiftDateKey(todayKey, -i);
        if (nextLogs[dateKey]) continue;
        const dayIndex = 13 - i;
        const calJitter = ((dayIndex * 73) % 190) - 95;
        const protJitter = ((dayIndex * 29) % 24) - 10;
        const stepJitter = ((dayIndex * 1103) % 3200) - 1400;
        const waterFluctuation = ((dayIndex * 37) % 5) * 0.08 - 0.16;
        const dayWeight = Number(
          (baseWeight - (weeklyTrend * (13 - dayIndex)) / 7 + waterFluctuation).toFixed(1),
        );
        const dayCals = Math.max(1000, plan.targetCalories + calJitter);
        const dayProt = Math.max(45, Math.round(plan.proteinGrams + protJitter));
        const daySteps = Math.max(2500, activeProfile.baselineSteps + stepJitter);

        nextLogs[dateKey] = {
          date: dateKey,
          weightKg: dayWeight,
          steps: daySteps,
          adherenceTag: Math.abs(calJitter) <= 75 ? "on_track" : calJitter > 75 ? "social" : "hungry",
          foods: [
            {
              id: newId("food"),
              name: "Breakfast + Morning Protein",
              meal: "breakfast",
              calories: Math.round(dayCals * 0.28),
              protein: Math.round(dayProt * 0.3),
              createdAt: Date.now() - i * 86400000,
            },
            {
              id: newId("food"),
              name: "Lunch Meal",
              meal: "lunch",
              calories: Math.round(dayCals * 0.37),
              protein: Math.round(dayProt * 0.38),
              createdAt: Date.now() - i * 86400000,
            },
            {
              id: newId("food"),
              name: "Dinner + Evening Snack",
              meal: "dinner",
              calories: Math.max(200, dayCals - Math.round(dayCals * 0.65)),
              protein: Math.max(10, dayProt - Math.round(dayProt * 0.68)),
              createdAt: Date.now() - i * 86400000,
            },
          ],
          activities:
            dayIndex % 2 === 0
              ? [
                  {
                    id: newId("act"),
                    name: "Resistance / Walk Session",
                    minutes: 40,
                    caloriesBurned: 210,
                    kind: "resistance",
                    createdAt: Date.now() - i * 86400000,
                  },
                ]
              : [],
          customValues: {
            "cf-water": Number((2.2 + (dayIndex % 4) * 0.2).toFixed(1)),
            "cf-sleep": Number((6.8 + (dayIndex % 3) * 0.5).toFixed(1)),
            "cf-creatine": dayIndex % 5 !== 0,
          },
        };
      }

      return {
        ...prev,
        logsByProfile: {
          ...prev.logsByProfile,
          [pid]: nextLogs,
        },
      };
    });
  }, [activeProfile.weightKg, activeProfile.baselineSteps, mutateAndSync, plan.effectiveDelta, plan.proteinGrams, plan.targetCalories, todayKey]);

  const clearActiveProfileHistory = useCallback(() => {
    mutateAndSync((prev) => ({
      ...prev,
      logsByProfile: {
        ...prev.logsByProfile,
        [prev.activeProfileId]: {},
      },
    }));
  }, [mutateAndSync]);

  return {
    state,
    isClient,
    todayKey,
    selectedDate,
    setSelectedDate,
    activeProfile,
    plan,
    activeLogsMap,
    selectedLog,
    dailySummary,
    motivation,
    rollingWeight7d,
    calibration,
    reminders,
    notificationPermission,
    dueReminder,
    dismissDueReminder: () => setDueReminder(null),
    requestNotificationPermission,
    sendTestNotification,
    updateReminders,
    toggleReminderSlot,
    updateReminderSlotTime,
    dismissInstallPrompt,
    completeOnboarding,
    reopenOnboarding,
    updateActiveProfile,
    switchProfile,
    createProfile,
    deleteProfile,
    addFood,
    removeFood,
    copyFoodsFromPreviousDay,
    setSteps,
    addActivity,
    removeActivity,
    setDailyWeight,
    setDailyMeta,
    setCustomFieldValue,
    deleteDayLog,
    addQuickFood,
    removeQuickFood,
    restoreDefaultQuickFoods,
    addCustomField,
    removeCustomField,
    exportCsv,
    exportBackupJson,
    importBackupJson,
    seedSampleHistory,
    clearActiveProfileHistory,
    cloudSync: {
      isAvailable: auth.isAvailable,
      user: auth.user,
      authLoading: auth.loading,
      authError: auth.authError,
      syncStatus,
      lastSyncedAt,
      syncError,
      signInWithGoogle: auth.signInWithGoogle,
      signOut: auth.signOut,
      syncNow,
      restoreFromCloud,
    },
  };
}
