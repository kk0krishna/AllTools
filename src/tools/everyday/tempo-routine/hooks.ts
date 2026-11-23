import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import type { Routine, RoutineEvent, Occurrence, UserSettings } from "./types";
import {
  getNextOccurrences,
  getTodaySchedule,
  dueGraceMs,
  parseRoutineBackup,
  playNotificationSound,
  sendNotification,
  stopNotificationSound,
} from "./utils";

export const defaultSettings: UserSettings = {
  volume: 0.8,
  vibrate: true,
  soundPreset: "chime",
  alarmDuration: 15, // seconds
  snoozeDuration: 10, // minutes
  timeFormat: "12h",
  gradualVolume: true,
  fullScreenAlert: false,
  theme: "system",
};

const STORAGE_KEY = "tempo_routines";

export function useTempoRoutines() {
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [isClient, setIsClient] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [globalPauseUntil, setGlobalPauseUntil] = useState<number | null>(null);
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  // Occurrences already announced; survives re-renders without causing them
  const notifiedRef = useRef<Set<string>>(new Set());

  const requestPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      setPermission(await Notification.requestPermission());
    } catch (error) {
      console.warn("Notification permission request was not available", error);
    }
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Lenient on load: keep every stored routine, only fill missing fields (never drop user data)
        const stored: unknown[] = Array.isArray(parsed.routines) ? parsed.routines : [];
        setRoutines(
          stored
            .filter((r): r is Routine => !!r && typeof r === "object" && typeof (r as Routine).id === "string")
            .map((r) => ({
              ...r,
              name: typeof r.name === "string" ? r.name : "Reminder",
              days: Array.isArray(r.days) ? r.days : [0, 1, 2, 3, 4, 5, 6],
              events: Array.isArray(r.events) ? r.events : [],
              enabled: r.enabled !== false,
            }))
        );
        if (parsed.globalPauseUntil && parsed.globalPauseUntil > Date.now()) setGlobalPauseUntil(parsed.globalPauseUntil);
        if (parsed.settings) setSettings({ ...defaultSettings, ...parsed.settings });
      }
    } catch (e) {
      console.error("Failed to load saved routines", e);
    }
    if ("Notification" in window) setPermission(Notification.permission);
    setIsClient(true);

    // 1 s tick keeps countdowns live and alerts on time. Background tabs are throttled by
    // the browser, so also re-check the moment the tab becomes visible again.
    const tick = () => setCurrentTime(new Date());
    const timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  useEffect(() => {
    if (!isClient) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ routines, globalPauseUntil, settings }));
    } catch {
      // storage full or blocked; keep working in memory
    }
  }, [routines, globalPauseUntil, settings, isClient]);

  const pauseAll = (hours: number) => setGlobalPauseUntil(Date.now() + hours * 3600000);
  const resumeAll = () => setGlobalPauseUntil(null);

  const addRoutine = (routine: Routine) => setRoutines((prev) => [...prev, routine]);
  const toggleRoutine = (id: string) =>
    setRoutines((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  const editRoutine = (id: string, updated: Partial<Routine>) =>
    setRoutines((prev) => prev.map((r) => (r.id === id ? { ...r, ...updated } : r)));
  const deleteRoutine = (id: string) => setRoutines((prev) => prev.filter((r) => r.id !== id));

  const handleAction = useCallback(
    (routineId: string, action: RoutineEvent["action"], time: Date, note?: string) => {
      stopNotificationSound();
      setRoutines((prev) =>
        prev.map((r) => {
          if (r.id !== routineId) return r;
          const snoozeMin = { ...settings, ...r.settings }.snoozeDuration;
          const newEvent: RoutineEvent = {
            time: time.getTime(),
            action,
            snoozeUntil: action === "snooze" ? Date.now() + snoozeMin * 60000 : undefined,
            note,
          };
          return { ...r, events: [...r.events, newEvent].slice(-200) };
        })
      );
    },
    [settings]
  );

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(routines, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `tempo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /** Resolves with the number of routines imported; rejects on an invalid file. */
  const importData = (file: File) =>
    new Promise<number>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const parsed = parseRoutineBackup(JSON.parse(String(e.target?.result)));
          if (!parsed) throw new Error("not a Tempo backup");
          setRoutines(parsed);
          resolve(parsed.length);
        } catch {
          reject(new Error("That file is not a valid Tempo backup."));
        }
      };
      reader.onerror = () => reject(new Error("Could not read the file."));
      reader.readAsText(file);
    });

  const isGloballyPaused = globalPauseUntil !== null && globalPauseUntil > currentTime.getTime();

  const nextOccurrences = useMemo(() => {
    const all: Occurrence[] = [];
    routines.forEach((r) => all.push(...getNextOccurrences(r, currentTime, 3)));
    return all.sort((a, b) => a.time.getTime() - b.time.getTime());
  }, [routines, currentTime]);

  /** Everything whose time has come and that nobody has acted on yet. */
  const dueNow = useMemo(
    () => (isGloballyPaused ? [] : nextOccurrences.filter((o) => o.time.getTime() <= currentTime.getTime())),
    [nextOccurrences, currentTime, isGloballyPaused]
  );
  const upcoming = useMemo(
    () => nextOccurrences.filter((o) => o.time.getTime() > currentTime.getTime()),
    [nextOccurrences, currentTime]
  );

  // Ring once per newly-due occurrence (several can come due together)
  useEffect(() => {
    for (const occ of dueNow) {
      const key = `${occ.routineId}-${occ.time.getTime()}`;
      if (notifiedRef.current.has(key)) continue;
      notifiedRef.current.add(key);
      const r = routines.find((x) => x.id === occ.routineId);
      // Don't ring for something that came due long ago (e.g. tab was asleep for hours)
      if (r && currentTime.getTime() - occ.time.getTime() > dueGraceMs(r)) continue;
      const rSettings = r ? { ...settings, ...r.settings } : settings;
      playNotificationSound(rSettings);
      if (rSettings.vibrate && "vibrate" in navigator) navigator.vibrate([250, 100, 250, 100, 350]);
      sendNotification("Tempo", `Time for: ${occ.routineName}`, rSettings.vibrate, key);
    }
  }, [dueNow, routines, settings, currentTime]);

  const today = useMemo(() => getTodaySchedule(routines, currentTime), [routines, currentTime]);

  const allHistory = useMemo(
    () =>
      routines
        .flatMap((r) => r.events.map((e) => ({ ...e, routineName: r.name, routineId: r.id })))
        .sort((a, b) => b.time - a.time),
    [routines]
  );

  const stats = useMemo(() => {
    const done = today.filter((s) => s.status === "done").length;
    const closed = today.filter((s) => s.status === "done" || s.status === "skipped" || s.status === "missed").length;
    return {
      done,
      total: today.length,
      remaining: today.filter((s) => s.status === "upcoming" || s.status === "due" || s.status === "snoozed").length,
      completionRate: closed > 0 ? Math.round((done / closed) * 100) : 0,
    };
  }, [today]);

  /** Mark every due reminder as skipped (clears a backlog after being away). */
  const dismissOverdue = () => dueNow.forEach((o) => handleAction(o.routineId, "skip", o.time, "Dismissed"));

  return {
    routines,
    isClient,
    currentTime,
    permission,
    requestPermission,
    addRoutine,
    toggleRoutine,
    deleteRoutine,
    editRoutine,
    handleAction,
    nextOccurrences,
    dueNow,
    upcoming,
    today,
    allHistory,
    stats,
    isGloballyPaused,
    globalPauseUntil,
    pauseAll,
    resumeAll,
    exportData,
    importData,
    settings,
    setSettings,
    dismissOverdue,
  };
}
