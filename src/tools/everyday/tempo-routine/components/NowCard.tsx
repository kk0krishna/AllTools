"use client";

import { Check, Clock, AlarmClockOff, SkipForward, BellRing, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Occurrence } from "../types";
import { formatClock, formatCountdown } from "../utils";

interface Props {
  dueNow: Occurrence[];
  next?: Occurrence;
  now: Date;
  timeFormat: "12h" | "24h";
  snoozeMinutes: number;
  pausedUntil: number | null;
  onAction: (occ: Occurrence, action: "done" | "snooze" | "skip") => void;
  onSkipAll: () => void;
  onResume: () => void;
}

const ago = (t: Date, now: Date) => {
  const m = Math.floor((now.getTime() - t.getTime()) / 60000);
  return m < 1 ? "just now" : `${m} min ago`;
};

export function NowCard({ dueNow, next, now, timeFormat, snoozeMinutes, pausedUntil, onAction, onSkipAll, onResume }: Props) {
  if (pausedUntil) {
    return (
      <section className="rounded-3xl border bg-muted/40 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Moon className="size-6 text-muted-foreground" />
          <div>
            <p className="font-semibold">Reminders paused</p>
            <p className="text-sm text-muted-foreground">Until {formatClock(new Date(pausedUntil), timeFormat)}</p>
          </div>
        </div>
        <Button onClick={onResume}>Resume now</Button>
      </section>
    );
  }

  if (dueNow.length > 0) {
    return (
      <section aria-live="assertive" className="rounded-3xl border-2 border-primary bg-primary/10 p-4 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-primary">
            <BellRing className="size-4 animate-pulse" /> Due now
          </p>
          {dueNow.length > 2 && (
            <Button size="sm" variant="ghost" onClick={onSkipAll}>
              Skip all {dueNow.length}
            </Button>
          )}
        </div>
        {dueNow.map((occ) => (
          <div key={`${occ.routineId}-${occ.time.getTime()}`} className="rounded-2xl bg-background p-4 shadow-sm space-y-3">
            <div>
              <p className="text-xl sm:text-2xl font-bold leading-tight break-words">{occ.routineName}</p>
              <p className="text-sm text-muted-foreground">
                {occ.snoozed ? "Snoozed reminder" : `Scheduled ${formatClock(occ.time, timeFormat)}`} · {ago(occ.time, now)}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Button className="h-12 text-base font-bold" onClick={() => onAction(occ, "done")}>
                <Check className="size-5 mr-1" /> Done
              </Button>
              <Button variant="outline" className="h-12" onClick={() => onAction(occ, "snooze")}>
                <AlarmClockOff className="size-4 mr-1" /> {snoozeMinutes}m
              </Button>
              <Button variant="ghost" className="h-12" onClick={() => onAction(occ, "skip")}>
                <SkipForward className="size-4 mr-1" /> Skip
              </Button>
            </div>
          </div>
        ))}
      </section>
    );
  }

  if (next) {
    return (
      <section className="rounded-3xl border bg-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Clock className="size-3.5" /> Up next
          </p>
          <p className="mt-1 text-2xl font-bold leading-tight break-words">{next.routineName}</p>
          <p className="text-sm text-muted-foreground">
            {formatClock(next.time, timeFormat)}
            {next.time.toDateString() !== now.toDateString() ? ` · ${next.time.toLocaleDateString([], { weekday: "short" })}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-3 sm:flex-col sm:items-end">
          <p className="font-mono text-3xl font-semibold tabular-nums" aria-live="off">
            {formatCountdown(next.time, now)}
          </p>
          <Button size="sm" variant="outline" onClick={() => onAction(next, "done")}>
            <Check className="size-4 mr-1" /> Done early
          </Button>
        </div>
      </section>
    );
  }

  return null;
}
