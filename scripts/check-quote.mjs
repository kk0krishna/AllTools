// Self-check for the Project Reality Matrix quote calculator. Run: node scripts/check-quote.mjs
import assert from "node:assert/strict";
import { computeQuote } from "../src/tools/freelancing/project-reality-matrix/utils/quote.ts";

// Comfortable: 40 h production work, 20% buffer = 48 h; 10 days × 6 h = 60 h available
const calm = computeQuote({ hours: 40, rate: 50, deadlineDays: 10, hoursPerDay: 6, quality: "production", bufferPct: 20 });
assert.equal(calm.effectiveHours, 48);
assert.equal(calm.rushFactor, 1);
assert.equal(calm.calmPrice, 2400);
assert.equal(calm.realisticDays, 8);
assert.deepEqual(calm.pillars, ["quality"]);
assert.equal(calm.options.length, 1);

// Rushed + underpaid: 48 h needed in 4 days × 6 h = 24 h → 2× overload, budget 1000 of 2400
const rushed = computeQuote({ hours: 40, rate: 50, deadlineDays: 4, hoursPerDay: 6, quality: "production", bufferPct: 20, clientBudget: 1000 });
assert.equal(rushed.overload, 2);
assert.equal(rushed.rushFactor, 1.5);
assert.equal(rushed.fairPrice, 3600);
assert.deepEqual(rushed.pillars, ["fast", "cheap", "quality"]); // the "Dream On" request
assert.equal(rushed.budgetGapPct, 58);
assert.deepEqual(rushed.options.map((o) => o.id), ["full", "budget-scope", "budget-time"]);
assert.equal(rushed.options[1].scopePct, 42); // 1000/50 = 20 h of 48 h
assert.equal(rushed.options[2].days, 8);

// Free request lands on "free", prototype drops "quality"
const free = computeQuote({ hours: 10, rate: 40, deadlineDays: 5, hoursPerDay: 4, quality: "prototype", bufferPct: 0, clientBudget: 1 });
assert.deepEqual(free.pillars, ["free"]);

console.log("quote calculator: all checks passed");
