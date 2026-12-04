// Self-check for the Calorie, Protein & Daily Energy Tracker engine.
// Run: node scripts/check-calorie-tracker.mjs
import assert from "node:assert/strict";
import {
  buildHistoryCsv,
  computeAdaptiveCalibration,
  computeDailySummary,
  computeMetabolicPlan,
  computeRollingWeightAverage,
  computeStreaksAndMotivation,
  createInitialTrackerState,
  DEFAULT_CUSTOM_FIELDS,
  DEFAULT_PROFILE,
  mergeTrackerStates,
  recommendPalFromRoutine,
  sanitizeTrackerState,
} from "../src/tools/calculators/calorie-protein-tracker/engine.ts";
import {
  scaleFoodPer100g,
  searchLocalFoodDatabase,
} from "../src/tools/calculators/calorie-protein-tracker/food-database.ts";

// 1. Handwritten Note Profile: 28F, 65 kg, 166 cm, PAL 1.375, -500 deficit
const notePlan = computeMetabolicPlan({
  ...DEFAULT_PROFILE,
  sex: "female",
  age: 28,
  weightKg: 65,
  heightCm: 166,
  activityPreset: "light",
  customPal: 1.375,
  baselineSteps: 7000,
  goal: "cut",
  calorieDelta: -500,
});
assert.equal(notePlan.bmr, 1387);
assert.equal(notePlan.tdee, 1907);
assert.equal(notePlan.targetCalories, 1407);
assert.equal(notePlan.tefKcal + notePlan.neatKcal + notePlan.eatKcal + notePlan.bmr, notePlan.tdee);

// 2. Gemini Worked Example: 30F, 65 kg, 165 cm, PAL 1.55, -400 deficit
const workedPlan = computeMetabolicPlan({
  ...DEFAULT_PROFILE,
  sex: "female",
  age: 30,
  weightKg: 65,
  heightCm: 165,
  activityPreset: "moderate",
  customPal: 1.55,
  goal: "cut",
  calorieDelta: -400,
  proteinGPerKg: 1.9,
});
assert.equal(workedPlan.bmr, 1370);
assert.equal(workedPlan.tdee, 2124);
assert.equal(workedPlan.targetCalories, 1724);
assert.equal(workedPlan.rdaMinimumGrams, 52); // 0.8 * 65
assert.equal(workedPlan.proteinGrams, 124); // round(1.9 * 65)

// 3. Male Mifflin-St Jeor + Excess Surplus & Desk-Job Trap warnings
const maleTrapPlan = computeMetabolicPlan({
  ...DEFAULT_PROFILE,
  sex: "male",
  age: 26,
  weightKg: 72,
  heightCm: 176,
  activityPreset: "very",
  baselineSteps: 3500,
  plannedWorkoutDaysPerWeek: 4,
  goal: "bulk",
  calorieDelta: 650,
});
assert.equal(maleTrapPlan.bmr, 1695);
assert.equal(maleTrapPlan.warnings.deskJobTrap, true);
assert.equal(maleTrapPlan.warnings.excessSurplus, true);

// 4. Daily summary in Fixed PAL mode: baseline 7000 steps gives 0 step delta; +4000 extra steps raises real burn
const baseDay = {
  date: "2026-11-20",
  foods: [
    { id: "1", name: "Breakfast", meal: "breakfast", calories: 500, protein: 40, createdAt: 1 },
    { id: "2", name: "Dinner", meal: "dinner", calories: 907, protein: 80, createdAt: 2 },
  ],
  steps: 7000,
  activities: [],
  weightKg: 65,
  customValues: { "cf-water": 2.5 },
};
const sumBase = computeDailySummary(DEFAULT_PROFILE, notePlan, baseDay);
assert.equal(sumBase.intakeCalories, 1407);
assert.equal(sumBase.caloriesRemaining, 0);
assert.equal(sumBase.stepDelta, 0);
assert.equal(sumBase.estimatedRealBurnToday, 1907);

const extraStepDay = { ...baseDay, steps: 11000 };
const sumExtra = computeDailySummary(DEFAULT_PROFILE, notePlan, extraStepDay);
assert.equal(sumExtra.stepDelta, 4000);
assert.ok(sumExtra.estimatedRealBurnToday > 1907);
assert.equal(sumExtra.targetCaloriesForDay, 1407); // Fixed PAL keeps intake target steady

// 5. Rolling weight average + 2-week adaptive TDEE calibration
const logsMap = {};
for (let i = 0; i < 14; i += 1) {
  const day = String(1 + i).padStart(2, "0");
  const date = `2026-11-${day}`;
  logsMap[date] = {
    date,
    foods: [{ id: `f-${i}`, name: "Intake", meal: "lunch", calories: 1900, protein: 120, createdAt: i }],
    activities: [],
    weightKg: 65.0, // weight completely flat while eating 1900 kcal -> observed TDEE ≈ 1900
    customValues: {},
  };
}
const rolling = computeRollingWeightAverage(logsMap, "2026-11-14", 7);
assert.equal(rolling, 65);
const calib = computeAdaptiveCalibration(logsMap, notePlan);
assert.equal(calib.hasEnoughData, true);
assert.equal(calib.confidence, "high");
assert.equal(calib.observedTdee, 1900);

// 6. PAL recommendation avoids overestimating desk worker
const palRec = recommendPalFromRoutine(4000, 4, 45, false);
assert.equal(palRec.preset, "light");

// 7. Sanitization & CSV export
const csv = buildHistoryCsv(DEFAULT_PROFILE, notePlan, logsMap, DEFAULT_CUSTOM_FIELDS);
assert.ok(csv.includes("2026-11-14"));
assert.ok(csv.includes("Water (L)"));
assert.equal(sanitizeTrackerState({ invalid: true }), null);

// 8. Offline food database search, dietary filtering, and portion scaling
const paneerHits = searchLocalFoodDatabase("paneer", "vegetarian", 5);
assert.ok(paneerHits.length >= 2);
const scaled = scaleFoodPer100g(paneerHits[0], 150);
assert.ok(scaled.calories > 0 && scaled.protein > 0);
const veganChicken = searchLocalFoodDatabase("chicken", "vegan", 5);
assert.equal(veganChicken.length, 0);

// 9. Streaks & motivation summary
const mot = computeStreaksAndMotivation(logsMap, "2026-11-14", notePlan, sumBase);
assert.equal(mot.loggingStreak, 14);
assert.equal(mot.weeklyLoggedDays, 7);

// 10. Cloud merge preserves foods logged on different devices on the same day & recovers empty device
const emptyLocal = createInitialTrackerState();
const cloudState = {
  ...emptyLocal,
  onboardingCompleted: true,
  logsByProfile: {
    [DEFAULT_PROFILE.id]: {
      "2026-11-20": {
        date: "2026-11-20",
        foods: [{ id: "f-cloud", name: "Oats", meal: "breakfast", calories: 300, protein: 12, createdAt: 10 }],
        activities: [],
        weightKg: 64.8,
        customValues: {},
      },
    },
  },
};
const recovered = mergeTrackerStates(emptyLocal, cloudState, 0, 1000);
assert.equal(recovered.onboardingCompleted, true);
assert.equal(recovered.logsByProfile[DEFAULT_PROFILE.id]["2026-11-20"].foods.length, 1);

const phoneLocal = {
  ...emptyLocal,
  onboardingCompleted: true,
  logsByProfile: {
    [DEFAULT_PROFILE.id]: {
      "2026-11-20": {
        date: "2026-11-20",
        foods: [{ id: "f-phone", name: "Whey", meal: "snack", calories: 120, protein: 24, createdAt: 20 }],
        activities: [],
        steps: 8500,
        customValues: {},
      },
    },
  },
};
const mergedBoth = mergeTrackerStates(phoneLocal, cloudState, 2000, 1000);
assert.equal(mergedBoth.logsByProfile[DEFAULT_PROFILE.id]["2026-11-20"].foods.length, 2);
assert.equal(mergedBoth.logsByProfile[DEFAULT_PROFILE.id]["2026-11-20"].steps, 8500);
assert.equal(mergedBoth.logsByProfile[DEFAULT_PROFILE.id]["2026-11-20"].weightKg, 64.8);

console.log("calorie-protein-tracker engine: all checks passed");
