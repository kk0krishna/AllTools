"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Plus, Pencil, Trash2, Settings2, Pause, Play, Check, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useTempoRoutines } from "./hooks";
import type { Occurrence, Routine } from "./types";
import { PRESETS, EVERY_DAY, DAY_NAMES, formatInterval, formatClock, initAudio, getNextOccurrences } from "./utils";
import { NowCard } from "./components/NowCard";
import { TodayTimeline } from "./components/TodayTimeline";
import { RoutineEditor, type RoutineDraft } from "./components/RoutineEditor";
import { SettingsPanel } from "./components/SettingsPanel";

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);

const describeDays = (days: number[]) => {
  if (days.length === 7) return "Daily";
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return "Weekdays";
  if (days.length === 2 && days.includes(0) && days.includes(6)) return "Weekends";
  return [...days].sort().map((d) => DAY_NAMES[d]).join(", ");
};

export function TempoRoutine() {
  const t = useTempoRoutines();
  const { settings, currentTime: now } = t;
  const [editing, setEditing] = useState<string | null>(null); // routine id, "new", or null
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState("");

  // Browsers keep audio muted until the first user gesture; unlock it early
  useEffect(() => {
    const unlock = () => initAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const act = (occ: Occurrence, action: "done" | "snooze" | "skip") => {
    t.handleAction(occ.routineId, action, occ.time);
    setToast(
      action === "done"
        ? `Nice: "${occ.routineName}" done.`
        : action === "snooze"
          ? `Snoozed ${settings.snoozeDuration} min.`
          : "Skipped."
    );
  };

  const addPreset = (p: (typeof PRESETS)[number]) => {
    t.addRoutine({
      id: newId(),
      name: p.name,
      category: p.category,
      startTime: p.start,
      endTime: p.end,
      intervalMinutes: p.interval,
      days: EVERY_DAY,
      enabled: true,
      events: [],
    });
    setToast(`Added "${p.name}": every ${formatInterval(p.interval)}, ${p.start}-${p.end}. Tap the pencil to adjust.`);
  };

  const saveDraft = (draft: RoutineDraft) => {
    if (editing && editing !== "new") t.editRoutine(editing, draft);
    else t.addRoutine({ id: newId(), category: "Other", enabled: true, events: [], ...draft });
    setEditing(null);
  };

  if (!t.isClient) return <div className="min-h-[50vh]" aria-busy="true" />;

  const usedNames = new Set(t.routines.map((r) => r.name));
  const presetsLeft = PRESETS.filter((p) => !usedNames.has(p.name));
  const fullScreen = settings.fullScreenAlert && t.dueNow.length > 0 && !t.isGloballyPaused ? t.dueNow[0] : null;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 pb-24">
      {/* Status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm">
          {t.permission === "granted" ? (
            <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <Bell className="size-4" /> System alerts on
            </span>
          ) : t.permission === "denied" ? (
            <span
              className="flex items-center gap-1.5 text-muted-foreground"
              title="Allow notifications for this site in your browser's site settings"
            >
              <BellOff className="size-4" /> System alerts blocked (sound still plays)
            </span>
          ) : (
            <Button size="sm" variant="outline" onClick={t.requestPermission}>
              <Bell className="size-4 mr-1" /> Turn on system alerts
            </Button>
          )}
        </div>
        <div className="flex items-center gap-1">
          {t.routines.length > 0 &&
            (t.isGloballyPaused ? (
              <Button size="sm" variant="ghost" onClick={t.resumeAll}>
                <Play className="size-4 mr-1" /> Resume
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => t.pauseAll(1)} title="Pause all reminders for 1 hour">
                <Pause className="size-4 mr-1" /> Pause 1h
              </Button>
            ))}
          <Button
            size="sm"
            variant={showSettings ? "secondary" : "ghost"}
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
            aria-controls="tempo-settings"
          >
            <Settings2 className="size-4 mr-1" /> Settings
          </Button>
        </div>
      </div>

      {showSettings && (
        <section id="tempo-settings" className="rounded-3xl border bg-card p-4 sm:p-6">
          <SettingsPanel settings={settings} onChange={t.setSettings} onExport={t.exportData} onImport={t.importData} />
        </section>
      )}

      <NowCard
        dueNow={t.dueNow}
        next={t.upcoming[0]}
        now={now}
        timeFormat={settings.timeFormat}
        snoozeMinutes={settings.snoozeDuration}
        pausedUntil={t.isGloballyPaused ? t.globalPauseUntil : null}
        onAction={act}
        onSkipAll={t.dismissOverdue}
        onResume={t.resumeAll}
      />

      <TodayTimeline
        slots={t.today}
        timeFormat={settings.timeFormat}
        stats={t.stats}
        onMarkDone={(s) => act({ routineId: s.routineId, routineName: s.routineName, time: s.time }, "done")}
      />

      {/* Routines */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Your reminders</h3>
          {editing === null && (
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus className="size-4 mr-1" /> Custom
            </Button>
          )}
        </div>

        {editing === "new" && <RoutineEditor onSave={saveDraft} onCancel={() => setEditing(null)} />}

        {t.routines.length === 0 && editing === null && (
          <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
            No reminders yet. Tap one below to start it right away, or make your own with Custom.
          </p>
        )}

        <ul className="space-y-2">
          {t.routines.map((r: Routine) => {
            if (editing === r.id) {
              return (
                <li key={r.id}>
                  <RoutineEditor initial={r} onSave={saveDraft} onCancel={() => setEditing(null)} />
                </li>
              );
            }
            const next = getNextOccurrences(r, now, 1)[0];
            const todays = t.today.filter((s) => s.routineId === r.id);
            return (
              <li key={r.id} className={`flex items-center gap-3 rounded-2xl border bg-card p-3 sm:p-4 ${r.enabled ? "" : "opacity-60"}`}>
                <Switch
                  checked={r.enabled}
                  onCheckedChange={() => t.toggleRoutine(r.id)}
                  aria-label={`${r.enabled ? "Turn off" : "Turn on"} ${r.name}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate">{r.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Every {formatInterval(r.intervalMinutes)} · {r.startTime}-{r.endTime} · {describeDays(r.days)}
                  </p>
                </div>
                <div className="hidden sm:block text-right text-xs text-muted-foreground shrink-0">
                  <p>{next ? `Next ${formatClock(next.time, settings.timeFormat)}` : "Off"}</p>
                  {todays.length > 0 && (
                    <p>
                      {todays.filter((s) => s.status === "done").length}/{todays.length} today
                    </p>
                  )}
                </div>
                <Button size="icon" variant="ghost" onClick={() => setEditing(r.id)} aria-label={`Edit ${r.name}`}>
                  <Pencil className="size-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => {
                    if (window.confirm(`Delete "${r.name}" and its history?`)) t.deleteRoutine(r.id);
                  }}
                  aria-label={`Delete ${r.name}`}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            );
          })}
        </ul>

        {presetsLeft.length > 0 && (
          <div className="space-y-2 pt-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">One-tap reminders</p>
            <div className="flex flex-wrap gap-2">
              {presetsLeft.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => addPreset(p)}
                  className="rounded-full border bg-card px-3.5 py-2 text-sm hover:border-primary hover:bg-primary/5 transition-colors"
                >
                  <Plus className="inline size-3.5 mr-1 -mt-0.5" />
                  {p.name} <span className="text-muted-foreground">· {formatInterval(p.interval)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="size-3.5 mt-0.5 shrink-0" />
        Reminders ring while this page is open. A background tab can be up to a minute late, so keep it open (or
        install the app) on the device you want reminded on. Everything is stored only in this browser.
      </p>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-sm text-background shadow-lg"
        >
          {toast}
        </div>
      )}

      {fullScreen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="tempo-fs-title"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-neutral-950/95 p-6 text-white"
        >
          <p className="font-mono text-5xl font-semibold">{formatClock(now, settings.timeFormat)}</p>
          <h2 id="tempo-fs-title" className="max-w-xl text-center text-4xl font-bold break-words">
            {fullScreen.routineName}
          </h2>
          <div className="grid w-full max-w-md grid-cols-3 gap-3">
            <Button className="h-14 text-lg font-bold" onClick={() => act(fullScreen, "done")}>
              <Check className="size-5 mr-1" /> Done
            </Button>
            <Button
              variant="outline"
              className="h-14 border-white/30 bg-transparent text-white hover:bg-white/10"
              onClick={() => act(fullScreen, "snooze")}
            >
              {settings.snoozeDuration}m
            </Button>
            <Button variant="ghost" className="h-14 text-white hover:bg-white/10" onClick={() => act(fullScreen, "skip")}>
              Skip
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
