import type { Routine, RoutineEvent, Occurrence, UserSettings } from "./types";

export const DAYS_OF_WEEK = ["S", "M", "T", "W", "T", "F", "S"];
export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS = [1, 2, 3, 4, 5];

export const CATEGORIES = ["Health", "Productivity", "Hygiene", "Fitness", "Other"];

export const PRESETS = [
  { name: "Drink water", category: "Health", interval: 90, start: "08:00", end: "21:00" },
  { name: "Stretch", category: "Fitness", interval: 60, start: "09:00", end: "18:00" },
  { name: "Rest your eyes (20-20-20)", category: "Health", interval: 20, start: "09:00", end: "18:00" },
  { name: "Take medicine", category: "Health", interval: 480, start: "08:00", end: "22:00" },
  { name: "Posture check", category: "Health", interval: 45, start: "09:00", end: "18:00" },
  { name: "Focus block (Pomodoro)", category: "Productivity", interval: 30, start: "09:00", end: "17:00" },
  { name: "Walk break", category: "Fitness", interval: 120, start: "10:00", end: "19:00" },
  { name: "Hourly chime", category: "Other", interval: 60, start: "08:00", end: "20:00" },
];

export const INTERVAL_CHOICES = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 480];

export const parseTime = (timeStr: string): { h: number; m: number } => {
  const [h, m] = timeStr.split(":").map(Number);
  return { h: Number.isFinite(h) ? h : 0, m: Number.isFinite(m) ? m : 0 };
};

export const formatInterval = (mins: number) => {
  const h = Math.floor(mins / 60);
  const m = Math.floor(mins % 60);
  const s = Math.round((mins * 60) % 60);
  return [h ? `${h}h` : null, m ? `${m}m` : null, s ? `${s}s` : null].filter(Boolean).join(" ") || "0s";
};

/** How close an action must be to an occurrence to count as handling it. */
export const matchWindowMs = (r: Routine) => Math.min(5 * 60000, (r.intervalMinutes * 60000) / 2);

/** How long a due reminder stays actionable before it counts as missed. */
export const dueGraceMs = (r: Routine) => Math.min(60 * 60000, r.intervalMinutes * 60000 * 0.95);

const handledBy = (r: Routine, t: number): RoutineEvent | undefined => {
  const w = matchWindowMs(r);
  return r.events.find((e) => Math.abs(e.time - t) < w);
};

/** Every scheduled instant of `routine` inside windows that overlap [from, to]. */
export function occurrencesBetween(routine: Routine, from: Date, to: Date): Date[] {
  const step = routine.intervalMinutes * 60000;
  if (!Number.isFinite(step) || step <= 0) return [];
  const out: Date[] = [];
  // Start one day back so a window that began yesterday (e.g. 22:00-02:00) is included
  const cursor = new Date(from);
  cursor.setDate(cursor.getDate() - 1);
  cursor.setHours(0, 0, 0, 0);
  while (cursor <= to) {
    if (routine.days.includes(cursor.getDay())) {
      const { h: sh, m: sm } = parseTime(routine.startTime);
      const { h: eh, m: em } = parseTime(routine.endTime);
      const start = new Date(cursor);
      start.setHours(sh, sm, 0, 0);
      const end = new Date(cursor);
      end.setHours(eh, em, 0, 0);
      if (end < start) end.setDate(end.getDate() + 1); // overnight window
      for (let t = start.getTime(); t <= end.getTime(); t += step) {
        if (t >= from.getTime() && t <= to.getTime()) out.push(new Date(t));
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

export const getNextOccurrences = (routine: Routine, now: Date, limit: number = 5): Occurrence[] => {
  if (!routine.enabled || !Number.isFinite(routine.intervalMinutes) || routine.intervalMinutes <= 0) return [];
  const occurrences: Occurrence[] = [];

  // A snooze re-surfaces the reminder at snoozeUntil, unless that has itself been handled
  // Latest snooze wins (re-snoozing a snoozed reminder pushes it out again)
  const activeSnooze = [...routine.events].reverse().find(
    (e) => e.action === "snooze" && e.snoozeUntil && e.snoozeUntil > now.getTime() - dueGraceMs(routine)
  );
  if (activeSnooze?.snoozeUntil) {
    const others = { ...routine, events: routine.events.filter((e) => e !== activeSnooze) };
    if (!handledBy(others, activeSnooze.snoozeUntil)) {
      occurrences.push({ routineId: routine.id, routineName: routine.name, time: new Date(activeSnooze.snoozeUntil), snoozed: true });
    }
  }

  const horizon = new Date(now.getTime() + 8 * 86400000);
  const from = new Date(now.getTime() - dueGraceMs(routine));
  for (const t of occurrencesBetween(routine, from, horizon)) {
    if (handledBy(routine, t.getTime())) continue;
    occurrences.push({ routineId: routine.id, routineName: routine.name, time: t });
    if (occurrences.length >= limit) break;
  }
  return occurrences.sort((a, b) => a.time.getTime() - b.time.getTime()).slice(0, limit);
};

export type SlotStatus = "done" | "skipped" | "snoozed" | "missed" | "due" | "upcoming";

export interface DaySlot {
  routineId: string;
  routineName: string;
  time: Date;
  status: SlotStatus;
}

/** Today's full plan with what happened to each slot (for the timeline and progress). */
export function getTodaySchedule(routines: Routine[], now: Date): DaySlot[] {
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart.getTime() + 86400000 - 1);
  const slots: DaySlot[] = [];
  for (const r of routines) {
    if (!r.enabled) continue;
    for (const t of occurrencesBetween(r, dayStart, dayEnd)) {
      const ev = handledBy(r, t.getTime());
      let status: SlotStatus;
      if (ev) status = ev.action === "done" ? "done" : ev.action === "skip" ? "skipped" : "snoozed";
      else if (t.getTime() > now.getTime()) status = "upcoming";
      else status = now.getTime() - t.getTime() <= dueGraceMs(r) ? "due" : "missed";
      slots.push({ routineId: r.id, routineName: r.name, time: t, status });
    }
  }
  return slots.sort((a, b) => a.time.getTime() - b.time.getTime());
}

/** Validates an imported backup; returns null when it is not a list of routines. */
export function parseRoutineBackup(raw: unknown): Routine[] | null {
  const list = Array.isArray(raw) ? raw : (raw as { routines?: unknown })?.routines;
  if (!Array.isArray(list)) return null;
  const time = /^\d{2}:\d{2}$/;
  const ok = list.filter(
    (r): r is Routine =>
      r &&
      typeof r.id === "string" &&
      typeof r.name === "string" &&
      time.test(r.startTime) &&
      time.test(r.endTime) &&
      typeof r.intervalMinutes === "number" &&
      r.intervalMinutes > 0 &&
      Array.isArray(r.days)
  );
  if (ok.length === 0) return null;
  return ok.map((r) => ({
    ...r,
    name: r.name.slice(0, 80),
    days: r.days.filter((d: unknown) => typeof d === "number" && d >= 0 && d <= 6),
    events: Array.isArray(r.events) ? r.events.filter((e) => e && typeof e.time === "number").slice(-100) : [],
    enabled: r.enabled !== false,
  }));
}

let audioCtx: AudioContext | null = null;
const activeOscillators = new Set<OscillatorNode>();

export const stopNotificationSound = () => {
  activeOscillators.forEach((oscillator) => {
    try {
      oscillator.stop();
    } catch {
      /* Oscillator already stopped. */
    }
  });
  activeOscillators.clear();
};

export const initAudio = () => {
  if (typeof window === "undefined") return;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) audioCtx = new AudioContextClass();
  }
  // Browsers start audio suspended until a user gesture
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
};

export const SOUND_PRESETS = ["digital", "chime", "bells", "soft", "rising", "ringtone", "radar", "music", "silent"] as const;

export const playNotificationSound = (settings: UserSettings) => {
  try {
    stopNotificationSound();
    if (settings.volume === 0 || settings.soundPreset === "silent") return;
    if (!audioCtx) initAudio();
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") audioCtx.resume();

    const now = audioCtx.currentTime;
    const duration = Math.max(1, Math.min(settings.alarmDuration || 30, 300));
    const presets: Record<string, { notes: number[]; gap: number; tone: OscillatorType; noteLength: number }> = {
      digital: { notes: [880, 660], gap: 0.16, tone: "sine", noteLength: 0.12 },
      chime: { notes: [659, 784, 988], gap: 0.22, tone: "sine", noteLength: 0.5 },
      bells: { notes: [784, 988, 1175], gap: 0.3, tone: "triangle", noteLength: 0.38 },
      radar: { notes: [440, 880], gap: 0.2, tone: "sawtooth", noteLength: 0.16 },
      soft: { notes: [440, 523], gap: 0.45, tone: "sine", noteLength: 0.55 },
      ringtone: { notes: [740, 587, 740, 587], gap: 0.13, tone: "square", noteLength: 0.24 },
      music: { notes: [523, 659, 784, 659, 587, 698, 880, 698], gap: 0.18, tone: "sine", noteLength: 0.28 },
      rising: { notes: [392, 494, 587, 784], gap: 0.24, tone: "triangle", noteLength: 0.35 },
    };
    const preset = presets[settings.soundPreset] || presets.digital;
    const cycleLength = preset.notes.length * preset.gap + 0.6; // short pause between rings
    const cycleCount = Math.max(1, Math.ceil(duration / cycleLength));
    for (let cycle = 0; cycle < cycleCount; cycle++) {
      // Gradual volume ramps from 30% to full over the ring
      const level = Math.max(0.005, settings.volume) * (settings.gradualVolume ? 0.3 + (0.7 * cycle) / cycleCount : 1);
      preset.notes.forEach((frequency, noteIndex) => {
        const start = now + cycle * cycleLength + noteIndex * preset.gap;
        if (start >= now + duration) return;
        const stop = Math.min(start + preset.noteLength, now + duration);
        const osc = audioCtx!.createOscillator();
        const gain = audioCtx!.createGain();
        osc.type = preset.tone;
        osc.frequency.setValueAtTime(frequency, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(level, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, stop);
        osc.connect(gain);
        gain.connect(audioCtx!.destination);
        activeOscillators.add(osc);
        osc.onended = () => activeOscillators.delete(osc);
        osc.start(start);
        osc.stop(stop);
      });
    }
  } catch {
    console.warn("AudioContext not supported or blocked");
  }
};

export const sendNotification = (title: string, body: string, vibrate: boolean, tag = "tempo-routine") => {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const fallback = () => {
    try {
      new Notification(title, { body, icon: "/icon.png", tag });
    } catch (e) {
      console.error("Notification failed", e);
    }
  };
  if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.ready
      .then((registration) =>
        registration.showNotification(title, {
          body,
          icon: "/icon.png",
          tag,
          requireInteraction: true,
          ...(vibrate ? { vibrate: [200, 100, 200] } : {}),
        } as NotificationOptions)
      )
      .catch(fallback);
  } else {
    fallback();
  }
};

export const formatCountdown = (targetDate: Date, currentTime: Date) => {
  const diff = targetDate.getTime() - currentTime.getTime();
  if (diff <= 0) return "now";
  const totalSec = Math.floor(diff / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `in ${h}h ${m}m`;
  if (m >= 10) return `in ${m} min`;
  return `in ${m}:${String(s).padStart(2, "0")}`;
};

export const formatClock = (d: Date, format: "12h" | "24h") =>
  d.toLocaleTimeString([], { hour12: format === "12h", hour: "2-digit", minute: "2-digit" });
