// Self-check for the Tempo routine scheduler. Run: node scripts/check-tempo.mjs
// (Node 23.6+ strips TypeScript types natively.)
import assert from "node:assert/strict";
import { getNextOccurrences, getTodaySchedule, occurrencesBetween } from "../src/tools/everyday/tempo-routine/utils.ts";

const base = { id: "r", name: "Water", category: "Health", enabled: true, events: [], days: [0, 1, 2, 3, 4, 5, 6] };
const at = (h, m = 0, dayOffset = 0) => new Date(2026, 0, 14 + dayOffset, h, m, 0, 0); // a Wednesday

// Interval slots inside the window
const r1 = { ...base, startTime: "08:00", endTime: "10:00", intervalMinutes: 60 };
assert.deepEqual(occurrencesBetween(r1, at(0), at(23, 59)).map((d) => d.getHours()), [8, 9, 10]);

// At 08:30 the 08:00 slot is still due (inside its grace window), then 09:00, 10:00
const next = getNextOccurrences(r1, at(8, 30), 3).map((o) => `${o.time.getHours()}:${o.time.getMinutes()}`);
assert.deepEqual(next, ["8:0", "9:0", "10:0"]);

// Acting on 08:00 of a 1-minute routine must not swallow 08:01-08:05
const r2 = { ...base, startTime: "08:00", endTime: "08:05", intervalMinutes: 1, events: [{ time: at(8, 0).getTime(), action: "done" }] };
assert.deepEqual(getNextOccurrences(r2, at(8, 0), 5).map((o) => o.time.getMinutes()), [1, 2, 3, 4, 5]);

// Overnight window that started yesterday still fires after midnight (00:00 is still due at 00:30)
const r3 = { ...base, startTime: "22:00", endTime: "02:00", intervalMinutes: 60 };
assert.deepEqual(getNextOccurrences(r3, at(0, 30), 3).map((o) => o.time.getHours()), [0, 1, 2]);

// Snooze re-surfaces at snoozeUntil and hides the original slot
const r4 = { ...base, startTime: "08:00", endTime: "12:00", intervalMinutes: 120,
  events: [{ time: at(8).getTime(), action: "snooze", snoozeUntil: at(8, 10).getTime() }] };
const n4 = getNextOccurrences(r4, at(8, 5), 2);
assert.equal(n4[0].snoozed, true);
assert.equal(n4[0].time.getMinutes(), 10);

// Today's schedule statuses
const r5 = { ...base, startTime: "08:00", endTime: "11:00", intervalMinutes: 60,
  events: [{ time: at(8).getTime(), action: "done" }, { time: at(9).getTime(), action: "skip" }] };
assert.deepEqual(getTodaySchedule([r5], at(10, 20)).map((s) => s.status), ["done", "skipped", "due", "upcoming"]);
assert.deepEqual(getTodaySchedule([r5], at(11, 30)).map((s) => s.status), ["done", "skipped", "missed", "due"]);

// Days not selected are skipped
const r6 = { ...base, startTime: "08:00", endTime: "08:00", intervalMinutes: 60, days: [4] }; // Thursday only
assert.equal(getNextOccurrences(r6, at(9), 1)[0].time.getDay(), 4);

console.log("tempo scheduler: all checks passed");
