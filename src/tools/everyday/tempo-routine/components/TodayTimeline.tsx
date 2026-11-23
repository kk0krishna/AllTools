"use client";

import type { DaySlot, SlotStatus } from "../utils";
import { formatClock } from "../utils";

const STYLE: Record<SlotStatus, { dot: string; label: string }> = {
  done: { dot: "bg-emerald-500", label: "Done" },
  skipped: { dot: "bg-muted-foreground/50", label: "Skipped" },
  snoozed: { dot: "bg-amber-400", label: "Snoozed" },
  missed: { dot: "bg-red-500", label: "Missed" },
  due: { dot: "bg-primary animate-pulse", label: "Due" },
  upcoming: { dot: "border-2 border-muted-foreground/40 bg-transparent", label: "Upcoming" },
};

interface Props {
  slots: DaySlot[];
  timeFormat: "12h" | "24h";
  stats: { done: number; total: number; remaining: number; completionRate: number };
  onMarkDone: (slot: DaySlot) => void;
}

export function TodayTimeline({ slots, timeFormat, stats, onMarkDone }: Props) {
  if (slots.length === 0) return null;
  const pct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
  return (
    <section className="rounded-3xl border bg-card p-4 sm:p-6 space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h3 className="font-bold">Today</h3>
          <p className="text-sm text-muted-foreground">
            {stats.done} of {stats.total} done · {stats.remaining} left
          </p>
        </div>
        <p className="font-mono text-2xl font-semibold tabular-nums">{pct}%</p>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <ol className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
        {slots.map((s) => {
          const st = STYLE[s.status];
          const actionable = s.status === "missed" || s.status === "due";
          return (
            <li key={`${s.routineId}-${s.time.getTime()}`} className="snap-start shrink-0">
              <button
                type="button"
                disabled={!actionable}
                onClick={() => onMarkDone(s)}
                title={actionable ? "Mark as done" : st.label}
                className={`flex w-28 flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-colors ${
                  actionable ? "hover:border-primary cursor-pointer" : "cursor-default"
                } ${s.status === "due" ? "border-primary" : ""}`}
              >
                <span className="flex items-center gap-1.5 text-xs font-mono">
                  <span className={`size-2.5 rounded-full ${st.dot}`} aria-hidden />
                  {formatClock(s.time, timeFormat)}
                </span>
                <span className="w-full truncate text-xs font-medium">{s.routineName}</span>
                <span className="text-[10px] text-muted-foreground">{actionable ? `${st.label} · tap if done` : st.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
