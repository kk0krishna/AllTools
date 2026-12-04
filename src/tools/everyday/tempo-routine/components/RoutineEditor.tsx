"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Routine } from "../types";
import { DAY_NAMES, EVERY_DAY, WEEKDAYS, INTERVAL_CHOICES, formatInterval } from "../utils";

export interface RoutineDraft {
  name: string;
  intervalMinutes: number;
  startTime: string;
  endTime: string;
  days: number[];
}

interface Props {
  initial?: Routine;
  onSave: (draft: RoutineDraft) => void;
  onCancel: () => void;
}

const sameDays = (a: number[], b: number[]) => a.length === b.length && b.every((d) => a.includes(d));

export function RoutineEditor({ initial, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [interval, setInterval] = useState(initial?.intervalMinutes ?? 60);
  const [customInterval, setCustomInterval] = useState(!INTERVAL_CHOICES.includes(initial?.intervalMinutes ?? 60));
  const [startTime, setStartTime] = useState(initial?.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(initial?.endTime ?? "18:00");
  const [days, setDays] = useState<number[]>(initial?.days ?? EVERY_DAY);
  const [error, setError] = useState("");

  const toggleDay = (d: number) => setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return setError("Give the reminder a name.");
    if (!Number.isFinite(interval) || interval < 1 || interval > 1440) return setError("Repeat every 1 to 1440 minutes.");
    if (days.length === 0) return setError("Pick at least one day.");
    onSave({ name: clean.slice(0, 80), intervalMinutes: interval, startTime, endTime, days });
  };

  const perDay = (() => {
    const [sh, sm] = startTime.split(":").map(Number);
    const [eh, em] = endTime.split(":").map(Number);
    let span = eh * 60 + em - (sh * 60 + sm);
    if (span < 0) span += 1440;
    return Math.floor(span / interval) + 1;
  })();

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="space-y-1.5">
        <Label htmlFor="tempo-name">Reminder</Label>
        <Input id="tempo-name" autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Drink water" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="tempo-interval">Repeat every</Label>
          {customInterval ? (
            <div className="flex items-center gap-2">
              <Input id="tempo-interval" type="number" min={1} max={1440} value={interval} onChange={(e) => setInterval(Number(e.target.value))} />
              <span className="text-sm text-muted-foreground">min</span>
            </div>
          ) : (
            <select
              id="tempo-interval"
              value={interval}
              onChange={(e) => (e.target.value === "custom" ? setCustomInterval(true) : setInterval(Number(e.target.value)))}
              className="h-9 w-full rounded-md border bg-background px-2 text-sm"
            >
              {INTERVAL_CHOICES.map((m) => (
                <option key={m} value={m}>
                  {formatInterval(m)}
                </option>
              ))}
              <option value="custom">Custom...</option>
            </select>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tempo-start">From</Label>
          <Input id="tempo-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value || "00:00")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tempo-end">Until</Label>
          <Input id="tempo-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value || "23:59")} />
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Days</legend>
        <div className="flex flex-wrap items-center gap-1.5">
          {DAY_NAMES.map((d, i) => (
            <button
              key={d}
              type="button"
              aria-pressed={days.includes(i)}
              onClick={() => toggleDay(i)}
              className={`h-9 min-w-11 rounded-full border px-3 text-xs font-semibold transition-colors ${
                days.includes(i) ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
              }`}
            >
              {d}
            </button>
          ))}
          <span className="mx-1 h-5 w-px bg-border" aria-hidden />
          <Button type="button" size="sm" variant={sameDays(days, EVERY_DAY) ? "secondary" : "ghost"} onClick={() => setDays(EVERY_DAY)}>
            Every day
          </Button>
          <Button type="button" size="sm" variant={sameDays(days, WEEKDAYS) ? "secondary" : "ghost"} onClick={() => setDays(WEEKDAYS)}>
            Weekdays
          </Button>
        </div>
      </fieldset>

      <p className="text-xs text-muted-foreground">
        {Number.isFinite(interval) && interval > 0 ? `${perDay} reminder${perDay === 1 ? "" : "s"} a day, ${startTime} to ${endTime}.` : ""}
        {endTime < startTime ? " Runs past midnight." : ""}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <Button type="submit" className="flex-1 sm:flex-none">
          {initial ? "Save changes" : "Add reminder"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
