import type {
  ActivityFactorSpec,
  ActivityKind,
  ActivityPresetId,
  AdaptiveCalibration,
  CustomFieldDef,
  DailyLog,
  DailySummary,
  DietaryPreference,
  GoalMode,
  MealSlot,
  MetabolicPlan,
  MotivationSummary,
  QuickFoodItem,
  ReminderSettings,
  TrackerState,
  UserProfile,
} from "./types";

export const ACTIVITY_FACTORS: Record<Exclude<ActivityPresetId, "custom">, ActivityFactorSpec> = {
  sedentary: {
    id: "sedentary",
    label: "Sedentary",
    multiplier: 1.2,
    stepsRange: "< 4,000 steps/day",
    defaultSteps: 3000,
    description: "Desk job, minimal walking, little or no formal exercise.",
  },
  light: {
    id: "light",
    label: "Lightly Active",
    multiplier: 1.375,
    stepsRange: "5,000–7,500 steps/day",
    defaultSteps: 7000,
    description: "Light daily movement (5k–7.5k steps) OR light exercise 1–3 days/week.",
  },
  moderate: {
    id: "moderate",
    label: "Moderately Active",
    multiplier: 1.55,
    stepsRange: "7,500–10,000 steps/day",
    defaultSteps: 8500,
    description: "Moderate daily movement (7.5k–10k steps) + moderate exercise 3–5 days/week.",
  },
  very: {
    id: "very",
    label: "Very Active",
    multiplier: 1.725,
    stepsRange: "10,000+ steps/day",
    defaultSteps: 11500,
    description: "Physically active job OR hard exercise 6–7 days/week + high step count.",
  },
  extra: {
    id: "extra",
    label: "Extra Active",
    multiplier: 1.9,
    stepsRange: "12,500+ steps / manual job",
    defaultSteps: 14000,
    description: "Heavy manual labor (construction, farming) OR twice-a-day athletic training.",
  },
};

export const PROTEIN_GOAL_RANGES: Record<
  GoalMode,
  { min: number; max: number; recommended: number; label: string }
> = {
  cut: { min: 1.8, max: 2.4, recommended: 2.0, label: "Fat Loss (Muscle-Sparing Deficit)" },
  recomp: { min: 1.6, max: 2.2, recommended: 1.9, label: "Body Recomposition" },
  bulk: { min: 1.6, max: 2.2, recommended: 1.8, label: "Muscle Gain (Hypertrophy)" },
  maintain: { min: 1.2, max: 1.6, recommended: 1.4, label: "General Fitness & Maintenance" },
  custom: { min: 1.2, max: 2.2, recommended: 1.6, label: "Custom Target" },
};

export interface ActivityPresetTemplate {
  id: string;
  name: string;
  kind: ActivityKind;
  met: number;
  defaultMinutes: number;
  note: string;
}

export const ACTIVITY_TEMPLATES: ActivityPresetTemplate[] = [
  { id: "walk", name: "Brisk Walk", kind: "cardio", met: 3.8, defaultMinutes: 30, note: "Low fatigue, minimal NEAT drop" },
  { id: "weights", name: "Resistance / Weights", kind: "resistance", met: 5.0, defaultMinutes: 45, note: "Supports muscle retention + modest EPOC" },
  { id: "run", name: "Running / Jogging", kind: "cardio", met: 8.5, defaultMinutes: 30, note: "High direct EAT burn" },
  { id: "cycling", name: "Cycling (Moderate)", kind: "cardio", met: 6.8, defaultMinutes: 35, note: "Joint-friendly cardio" },
  { id: "hiit", name: "HIIT / Sports", kind: "cardio", met: 8.0, defaultMinutes: 25, note: "6–15% modest EPOC afterburn" },
  { id: "chores", name: "Manual Work / House Chores", kind: "manual", met: 3.3, defaultMinutes: 45, note: "Extra NEAT output" },
];

export const DEFAULT_QUICK_FOODS: QuickFoodItem[] = [
  {
    id: "qf-whey",
    name: "Whey Protein (1 Scoop + Water)",
    servingLabel: "1 scoop (30g)",
    meal: "snack",
    calories: 120,
    protein: 24,
    carbs: 3,
    fat: 1.5,
    diets: ["non_veg", "eggetarian", "vegetarian"],
    isDefault: true,
  },
  {
    id: "qf-eggs",
    name: "Whole Boiled Eggs",
    servingLabel: "2 large eggs",
    meal: "breakfast",
    calories: 145,
    protein: 12.5,
    carbs: 1,
    fat: 10,
    diets: ["non_veg", "eggetarian"],
    isDefault: true,
  },
  {
    id: "qf-chicken",
    name: "Grilled Chicken Breast",
    servingLabel: "150g cooked",
    meal: "lunch",
    calories: 248,
    protein: 46,
    carbs: 0,
    fat: 5.5,
    diets: ["non_veg"],
    isDefault: true,
  },
  {
    id: "qf-paneer",
    name: "Low-Fat Paneer / Cottage Cheese",
    servingLabel: "100g",
    meal: "lunch",
    calories: 190,
    protein: 20,
    carbs: 3,
    fat: 10,
    diets: ["non_veg", "eggetarian", "vegetarian"],
    isDefault: true,
  },
  {
    id: "qf-tofu",
    name: "Firm Tofu",
    servingLabel: "150g",
    meal: "lunch",
    calories: 185,
    protein: 21,
    carbs: 3.5,
    fat: 10,
    diets: ["non_veg", "eggetarian", "vegetarian", "vegan"],
    isDefault: true,
  },
  {
    id: "qf-yogurt",
    name: "Greek Yogurt / Hung Curd",
    servingLabel: "150g cup",
    meal: "snack",
    calories: 105,
    protein: 15,
    carbs: 6,
    fat: 2,
    diets: ["non_veg", "eggetarian", "vegetarian"],
    isDefault: true,
  },
  {
    id: "qf-dal-rice",
    name: "Dal + Cooked Rice Bowl",
    servingLabel: "1 medium bowl",
    meal: "dinner",
    calories: 340,
    protein: 12,
    carbs: 62,
    fat: 4,
    diets: ["non_veg", "eggetarian", "vegetarian", "vegan"],
    isDefault: true,
  },
  {
    id: "qf-oats-milk",
    name: "Rolled Oats + Milk + Seeds",
    servingLabel: "1 serving (50g oats)",
    meal: "breakfast",
    calories: 320,
    protein: 14,
    carbs: 46,
    fat: 8,
    diets: ["non_veg", "eggetarian", "vegetarian"],
    isDefault: true,
  },
  {
    id: "qf-soya",
    name: "Soya Chunks (Dry 50g Boiled)",
    servingLabel: "50g dry weight",
    meal: "dinner",
    calories: 172,
    protein: 26,
    carbs: 16,
    fat: 0.3,
    diets: ["non_veg", "eggetarian", "vegetarian", "vegan"],
    isDefault: true,
  },
];

export const DEFAULT_CUSTOM_FIELDS: CustomFieldDef[] = [
  { id: "cf-water", label: "Water", type: "number", unit: "L", target: 2.5 },
  { id: "cf-sleep", label: "Sleep", type: "number", unit: "hrs", target: 7.5 },
  { id: "cf-creatine", label: "Supplements / Creatine", type: "boolean" },
];

export const DEFAULT_PROFILE: UserProfile = {
  id: "profile-default",
  name: "My Daily Plan",
  sex: "female",
  age: 28,
  heightCm: 166,
  weightKg: 65,
  targetWeightKg: 60,
  bodyType: "average",
  diet: "eggetarian",
  activityPreset: "light",
  customPal: 1.375,
  baselineSteps: 7000,
  plannedWorkoutDaysPerWeek: 3,
  plannedWorkoutMinutes: 40,
  goal: "cut",
  calorieDelta: -500,
  proteinGPerKg: 1.8,
  proteinBasis: "current",
  fatPct: 28,
  burnMode: "fixed_pal",
  applyConstrainedCompensation: true,
  unitWeight: "kg",
  unitHeight: "cm",
};

export const REFERENCE_PRESETS: { id: string; label: string; summary: string; patch: Partial<UserProfile> }[] = [
  {
    id: "handwritten-note",
    label: "Handwritten Note Profile (1,907 TDEE → 1,407 Cut)",
    summary: "BMR 1,387 × 1.375 (7,000 steps) = 1,907 kcal TDEE · −500 kcal/day = 1,407 kcal",
    patch: {
      name: "7,000-Step Fat Loss Plan",
      sex: "female",
      age: 28,
      heightCm: 166,
      weightKg: 65,
      targetWeightKg: 60,
      useKatchMcArdle: false,
      activityPreset: "light",
      customPal: 1.375,
      baselineSteps: 7000,
      plannedWorkoutDaysPerWeek: 2,
      plannedWorkoutMinutes: 35,
      goal: "cut",
      calorieDelta: -500,
      proteinGPerKg: 1.8,
      proteinBasis: "current",
      burnMode: "fixed_pal",
    },
  },
  {
    id: "gemini-worked",
    label: "Gemini Worked Example (30F · 65 kg · 165 cm · 1.55)",
    summary: "BMR 1,370 × 1.55 = 2,124 kcal TDEE · −400 kcal = 1,724 kcal · 117–130 g protein",
    patch: {
      name: "30F Lifting 4×/Wk",
      sex: "female",
      age: 30,
      heightCm: 165,
      weightKg: 65,
      targetWeightKg: 61,
      useKatchMcArdle: false,
      activityPreset: "moderate",
      customPal: 1.55,
      baselineSteps: 7500,
      plannedWorkoutDaysPerWeek: 4,
      plannedWorkoutMinutes: 45,
      goal: "cut",
      calorieDelta: -400,
      proteinGPerKg: 1.9,
      proteinBasis: "current",
      burnMode: "fixed_pal",
    },
  },
  {
    id: "male-lean-bulk",
    label: "Male Lean Bulk (26M · 72 kg · 176 cm · 1.55)",
    summary: "BMR 1,695 × 1.55 = 2,627 kcal TDEE · +300 kcal = 2,927 kcal · 130 g protein",
    patch: {
      name: "Lean Muscle Gain",
      sex: "male",
      age: 26,
      heightCm: 176,
      weightKg: 72,
      targetWeightKg: 76,
      useKatchMcArdle: false,
      activityPreset: "moderate",
      customPal: 1.55,
      baselineSteps: 8000,
      plannedWorkoutDaysPerWeek: 4,
      plannedWorkoutMinutes: 55,
      goal: "bulk",
      calorieDelta: 300,
      proteinGPerKg: 1.8,
      proteinBasis: "current",
      burnMode: "fixed_pal",
    },
  },
];

export function kgToLbs(kg: number): number {
  return kg * 2.2046226218;
}

export function lbsToKg(lbs: number): number {
  return lbs / 2.2046226218;
}

export function cmToInches(cm: number): number {
  return cm / 2.54;
}

export function inchesToCm(inches: number): number {
  return inches * 2.54;
}

export function formatWeightValue(kg: number, unit: "kg" | "lbs", decimals = 1): string {
  const val = unit === "kg" ? kg : kgToLbs(kg);
  return `${val.toFixed(decimals)} ${unit}`;
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function estimateActivityCalories(met: number, weightKg: number, minutes: number): number {
  if (minutes <= 0 || weightKg <= 0 || met <= 0) return 0;
  // Standard ACSM MET equation: kcal = MET * 3.5 * weightKg / 200 * minutes
  return Math.round(((met * 3.5 * weightKg) / 200) * minutes);
}

export function estimateStepsCalories(stepsDelta: number, weightKg: number): number {
  if (!stepsDelta || weightKg <= 0) return 0;
  // ~0.00055 kcal per step per kg (for 70 kg, 5000 steps ≈ 193 kcal)
  return Math.round(stepsDelta * 0.00055 * weightKg);
}

export function resolvePal(profile: Pick<UserProfile, "activityPreset" | "customPal">): number {
  if (profile.activityPreset === "custom") {
    return Math.min(2.6, Math.max(1.0, Number(profile.customPal) || 1.375));
  }
  return ACTIVITY_FACTORS[profile.activityPreset].multiplier;
}

export function recommendPalFromRoutine(
  dailyStepsOutsideWorkout: number,
  workoutDaysPerWeek: number,
  workoutMinutes: number,
  physicallyDemandingJob = false,
): { preset: Exclude<ActivityPresetId, "custom">; suggestedPal: number; reason: string } {
  const weeklyWorkoutHours = (Math.max(0, workoutDaysPerWeek) * Math.max(0, workoutMinutes)) / 60;
  if (physicallyDemandingJob && weeklyWorkoutHours >= 4) {
    return {
      preset: "extra",
      suggestedPal: 1.9,
      reason: "Physically demanding job combined with frequent training places you in Extra Active.",
    };
  }
  if (physicallyDemandingJob || (dailyStepsOutsideWorkout >= 9500 && weeklyWorkoutHours >= 5)) {
    return {
      preset: "very",
      suggestedPal: 1.725,
      reason: "High daily non-exercise steps or physically active work plus regular training.",
    };
  }
  if (dailyStepsOutsideWorkout >= 7000 && weeklyWorkoutHours >= 2.2) {
    return {
      preset: "moderate",
      suggestedPal: 1.55,
      reason: "Moderate daily movement (7.5k–10k steps) plus structured workouts 3–5x/week.",
    };
  }
  if (dailyStepsOutsideWorkout >= 4500 || weeklyWorkoutHours >= 1) {
    return {
      preset: "light",
      suggestedPal: 1.375,
      reason: "Desk-dominant day with 5,000–7,500 steps or 1–3 light sessions/week (avoids desk-job overestimation).",
    };
  }
  return {
    preset: "sedentary",
    suggestedPal: 1.2,
    reason: "Under 4,000 steps/day and minimal formal training.",
  };
}

export function computeMetabolicPlan(profile: UserProfile): MetabolicPlan {
  const weightKg = Math.max(25, Number(profile.weightKg) || 65);
  const heightCm = Math.max(100, Number(profile.heightCm) || 165);
  const age = Math.min(110, Math.max(12, Number(profile.age) || 30));

  const sexConst = profile.sex === "male" ? 5 : -161;
  const mifflinRaw = 10 * weightKg + 6.25 * heightCm - 5 * age + sexConst;
  const mifflinBmr = Math.round(mifflinRaw);

  let katchBmr: number | null = null;
  if (profile.bodyFatPct !== undefined && profile.bodyFatPct >= 3 && profile.bodyFatPct <= 65) {
    const leanMassKg = weightKg * (1 - profile.bodyFatPct / 100);
    katchBmr = Math.round(370 + 21.6 * leanMassKg);
  }

  const useKatch = Boolean(profile.useKatchMcArdle && katchBmr !== null);
  const bmr = useKatch && katchBmr !== null ? katchBmr : mifflinBmr;
  const formulaExpression = useKatch && katchBmr !== null
    ? `370 + (21.6 × ${(weightKg * (1 - (profile.bodyFatPct ?? 20) / 100)).toFixed(1)} kg LBM) = ${bmr} kcal`
    : `(10 × ${weightKg.toFixed(1)}) + (6.25 × ${heightCm.toFixed(0)}) − (5 × ${age}) ${profile.sex === "male" ? "+ 5" : "− 161"} = ${bmr} kcal`;

  const pal = resolvePal(profile);
  const tdee = Math.round(bmr * pal);

  let targetCalories: number;
  if (profile.goal === "custom" && profile.customCalorieTarget && profile.customCalorieTarget > 0) {
    targetCalories = Math.round(profile.customCalorieTarget);
  } else {
    targetCalories = Math.max(800, Math.round(tdee + (Number(profile.calorieDelta) || 0)));
  }

  const effectiveDelta = targetCalories - tdee;
  const deltaPct = tdee > 0 ? Math.round((effectiveDelta / tdee) * 100) : 0;

  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  const totalInches = cmToInches(heightCm);
  const ibwBase = profile.sex === "male" ? 50 : 45.5;
  const ibwKg = Number(
    (totalInches > 60 ? ibwBase + 2.3 * (totalInches - 60) : ibwBase).toFixed(1),
  );

  let proteinRefKg = weightKg;
  if (profile.proteinBasis === "target" && profile.targetWeightKg && profile.targetWeightKg > 25) {
    proteinRefKg = profile.targetWeightKg;
  } else if (profile.proteinBasis === "ibw") {
    proteinRefKg = ibwKg;
  } else if (
    profile.proteinBasis === "custom_weight" &&
    profile.proteinRefWeightKg &&
    profile.proteinRefWeightKg > 25
  ) {
    proteinRefKg = profile.proteinRefWeightKg;
  }

  const rangeSpec = PROTEIN_GOAL_RANGES[profile.goal];
  const rdaMinimumGrams = Math.round(proteinRefKg * 0.8);
  const proteinGrams =
    profile.customProteinGrams && profile.customProteinGrams > 0
      ? Math.round(profile.customProteinGrams)
      : Math.round(proteinRefKg * (Number(profile.proteinGPerKg) || rangeSpec.recommended));

  const proteinRange = {
    min: Math.round(proteinRefKg * rangeSpec.min),
    max: Math.round(proteinRefKg * rangeSpec.max),
    gPerKgMin: rangeSpec.min,
    gPerKgMax: rangeSpec.max,
    label: rangeSpec.label,
  };

  const proteinCals = proteinGrams * 4;
  const fatShare = Math.min(0.55, Math.max(0.15, (Number(profile.fatPct) || 28) / 100));
  const desiredFatCals = targetCalories * fatShare;
  const fatGrams = Math.max(0, Math.round(Math.min(desiredFatCals, Math.max(0, targetCalories - proteinCals)) / 9));
  const remainingCarbCals = Math.max(0, targetCalories - proteinCals - fatGrams * 9);
  const carbsGrams = Math.round(remainingCarbCals / 4);
  const macroOverflow = proteinCals + fatGrams * 9 > targetCalories + 20;

  // Dynamic TEF reflects protein's higher 20-30% digestion cost vs carbs (7.5%) and fat (1.5%)
  const macroTotalCals = Math.max(1, proteinCals + carbsGrams * 4 + fatGrams * 9);
  const dynamicTefRate =
    (proteinCals * 0.25 + carbsGrams * 4 * 0.075 + fatGrams * 9 * 0.015) / macroTotalCals;
  const nonBmrTdee = Math.max(0, tdee - bmr);
  const tefKcal = Math.min(nonBmrTdee, Math.round(targetCalories * dynamicTefRate));
  const activityBudget = Math.max(0, nonBmrTdee - tefKcal);

  // Split NEAT vs EAT cleanly inside activityBudget
  const weeklyWorkoutHours =
    (Math.max(0, profile.plannedWorkoutDaysPerWeek) * Math.max(0, profile.plannedWorkoutMinutes)) / 60;
  const estimatedDailyWorkoutBurn = (weeklyWorkoutHours * 5.5 * weightKg) / 7;
  const eatKcal = Math.min(activityBudget, Math.round(estimatedDailyWorkoutBurn));
  const neatKcal = Math.max(0, activityBudget - eatKcal);

  // 1 kg body fat ≈ 7,700 kcal; 1 lb ≈ 3,500 kcal
  const weeklyChangeKg = Number(((effectiveDelta * 7) / 7700).toFixed(2));
  const weeklyChangeLbs = Number(((effectiveDelta * 7) / 3500).toFixed(2));

  let weeksToTarget: number | null = null;
  if (
    profile.targetWeightKg &&
    profile.targetWeightKg > 25 &&
    Math.abs(profile.targetWeightKg - weightKg) >= 0.2 &&
    Math.abs(weeklyChangeKg) >= 0.05
  ) {
    const diff = profile.targetWeightKg - weightKg;
    if ((diff < 0 && weeklyChangeKg < 0) || (diff > 0 && weeklyChangeKg > 0)) {
      weeksToTarget = Math.max(1, Math.round(Math.abs(diff) / Math.abs(weeklyChangeKg)));
    }
  }

  return {
    bmr,
    mifflinBmr,
    katchBmr,
    formulaUsed: useKatch ? "katch" : "mifflin",
    formulaExpression,
    pal,
    tdee,
    targetCalories,
    effectiveDelta,
    deltaPct,
    tefKcal,
    neatKcal,
    eatKcal,
    bmi,
    ibwKg,
    proteinRefKg,
    proteinGrams,
    proteinRange,
    rdaMinimumGrams,
    carbsGrams,
    fatGrams,
    weeklyChangeKg,
    weeklyChangeLbs,
    weeksToTarget,
    warnings: {
      aggressiveDeficit: effectiveDelta < -750 || deltaPct < -28,
      belowBmr: targetCalories < bmr,
      excessSurplus: effectiveDelta > 500,
      deskJobTrap:
        profile.plannedWorkoutDaysPerWeek >= 3 && profile.baselineSteps < 5000 && pal >= 1.725,
      obesityProteinTip: bmi >= 30 && profile.proteinBasis === "current",
      macroOverflow,
    },
  };
}

export function createEmptyDailyLog(date: string): DailyLog {
  return {
    date,
    foods: [],
    activities: [],
    customValues: {},
  };
}

export function computeDailySummary(
  profile: UserProfile,
  plan: MetabolicPlan,
  log: DailyLog,
): DailySummary {
  let intakeCalories = 0;
  let intakeProtein = 0;
  let intakeCarbs = 0;
  let intakeFat = 0;
  let hasMacroDetails = false;

  for (const food of log.foods) {
    intakeCalories += Number(food.calories) || 0;
    intakeProtein += Number(food.protein) || 0;
    if (food.carbs !== undefined && food.carbs > 0) {
      intakeCarbs += food.carbs;
      hasMacroDetails = true;
    }
    if (food.fat !== undefined && food.fat > 0) {
      intakeFat += food.fat;
      hasMacroDetails = true;
    }
  }

  intakeCalories = Math.round(intakeCalories);
  intakeProtein = Number(intakeProtein.toFixed(1));
  intakeCarbs = Number(intakeCarbs.toFixed(1));
  intakeFat = Number(intakeFat.toFixed(1));

  const loggedActivityKcal = log.activities.reduce((sum, a) => sum + (Number(a.caloriesBurned) || 0), 0);
  const loggedActivityMinutes = log.activities.reduce((sum, a) => sum + (Number(a.minutes) || 0), 0);

  let stepDelta = 0;
  let stepDeltaKcal = 0;
  let compensatedBonusKcal = 0;
  let estimatedRealBurnToday = plan.tdee;
  let targetCaloriesForDay = plan.targetCalories;

  if (profile.burnMode === "dynamic_bonus") {
    // Sedentary baseline (1.2 already includes ~3,000 incidental steps) + logged steps & workouts
    const sedentaryBase = Math.round(plan.bmr * 1.2);
    const stepsLogged = log.steps ?? 0;
    const extraSteps = Math.max(0, stepsLogged - 3000);
    stepDelta = log.steps !== undefined ? stepsLogged - 3000 : 0;
    stepDeltaKcal = estimateStepsCalories(extraSteps, profile.weightKg);
    const compensatedWorkout = profile.applyConstrainedCompensation
      ? Math.round(loggedActivityKcal * 0.75)
      : loggedActivityKcal;
    compensatedBonusKcal = stepDeltaKcal + compensatedWorkout;
    estimatedRealBurnToday = sedentaryBase + compensatedBonusKcal;
    targetCaloriesForDay = Math.max(800, estimatedRealBurnToday + plan.effectiveDelta);
  } else {
    // Fixed PAL mode: baseline PAL already includes baselineSteps and planned workouts
    if (log.steps !== undefined) {
      stepDelta = log.steps - profile.baselineSteps;
      stepDeltaKcal = estimateStepsCalories(stepDelta, profile.weightKg);
    }
    const rawPositiveExtra = Math.max(0, stepDeltaKcal) + loggedActivityKcal;
    const negativeStepGap = Math.min(0, stepDeltaKcal);
    const compensatedPositive = profile.applyConstrainedCompensation
      ? Math.round(rawPositiveExtra * 0.75)
      : rawPositiveExtra;
    compensatedBonusKcal = compensatedPositive + negativeStepGap;
    estimatedRealBurnToday = Math.max(plan.bmr, plan.tdee + compensatedBonusKcal);
    targetCaloriesForDay = plan.targetCalories;
  }

  const caloriesRemaining = targetCaloriesForDay - intakeCalories;
  const proteinRemaining = Number((plan.proteinGrams - intakeProtein).toFixed(1));
  const netBalanceVsRealBurn = intakeCalories - estimatedRealBurnToday;

  return {
    date: log.date,
    intakeCalories,
    intakeProtein,
    intakeCarbs,
    intakeFat,
    hasMacroDetails,
    steps: log.steps,
    stepDelta,
    stepDeltaKcal,
    loggedActivityKcal,
    loggedActivityMinutes,
    compensatedBonusKcal,
    targetCaloriesForDay,
    estimatedRealBurnToday,
    caloriesRemaining,
    proteinRemaining,
    netBalanceVsRealBurn,
    proteinPct: plan.proteinGrams > 0 ? Math.min(200, Math.round((intakeProtein / plan.proteinGrams) * 100)) : 0,
    caloriesPct: targetCaloriesForDay > 0 ? Math.min(200, Math.round((intakeCalories / targetCaloriesForDay) * 100)) : 0,
    hitRdaFloor: intakeProtein >= plan.rdaMinimumGrams,
    hitOptimalProtein: intakeProtein >= plan.proteinRange.min,
  };
}

export function computeRollingWeightAverage(
  logsMap: Record<string, DailyLog>,
  endDateKey: string,
  windowDays = 7,
): number | null {
  const weights: number[] = [];
  for (let i = 0; i < windowDays; i += 1) {
    const key = shiftDateKey(endDateKey, -i);
    const w = logsMap[key]?.weightKg;
    if (typeof w === "number" && w > 0) weights.push(w);
  }
  if (weights.length === 0) return null;
  const sum = weights.reduce((a, b) => a + b, 0);
  return Number((sum / weights.length).toFixed(2));
}

export function computeAdaptiveCalibration(
  logsMap: Record<string, DailyLog>,
  plan: MetabolicPlan,
): AdaptiveCalibration {
  const allLogs = Object.values(logsMap).sort((a, b) => a.date.localeCompare(b.date));
  const intakeLogs = allLogs.filter((l) => l.foods.reduce((s, f) => s + f.calories, 0) > 0);
  const weightLogs = allLogs.filter((l) => typeof l.weightKg === "number" && l.weightKg > 0);

  if (intakeLogs.length < 3 || weightLogs.length < 2) {
    return {
      hasEnoughData: false,
      confidence: "low",
      trackedIntakeDays: intakeLogs.length,
      weighInCount: weightLogs.length,
      spanDays: 0,
      avgIntake:
        intakeLogs.length > 0
          ? Math.round(
              intakeLogs.reduce((s, l) => s + l.foods.reduce((fs, f) => fs + f.calories, 0), 0) / intakeLogs.length,
            )
          : null,
      avgProtein:
        intakeLogs.length > 0
          ? Math.round(
              intakeLogs.reduce((s, l) => s + l.foods.reduce((fs, f) => fs + f.protein, 0), 0) / intakeLogs.length,
            )
          : null,
      startAvgWeightKg: null,
      latestAvgWeightKg: null,
      weeklyWeightDeltaKg: null,
      observedTdee: null,
      formulaTdee: plan.tdee,
      tdeeGapKcal: null,
      suggestedCalorieTarget: null,
      suggestedAdjustmentKcal: 0,
      message:
        "Log at least 3 intake days and 2+ morning weights spanning 5+ days to unlock real-world TDEE calibration (2–3 weeks gives highest accuracy).",
    };
  }

  const firstWeightDate = parseDateKey(weightLogs[0].date).getTime();
  const lastWeightDate = parseDateKey(weightLogs[weightLogs.length - 1].date).getTime();
  const spanDays = Math.max(0, Math.round((lastWeightDate - firstWeightDate) / 86400000));

  const windowIntake = intakeLogs.slice(-21);
  const avgIntake = Math.round(
    windowIntake.reduce((s, l) => s + l.foods.reduce((fs, f) => fs + f.calories, 0), 0) / windowIntake.length,
  );
  const avgProtein = Math.round(
    windowIntake.reduce((s, l) => s + l.foods.reduce((fs, f) => fs + f.protein, 0), 0) / windowIntake.length,
  );

  if (spanDays < 5) {
    return {
      hasEnoughData: false,
      confidence: "low",
      trackedIntakeDays: intakeLogs.length,
      weighInCount: weightLogs.length,
      spanDays,
      avgIntake,
      avgProtein,
      startAvgWeightKg: weightLogs[0].weightKg ?? null,
      latestAvgWeightKg: weightLogs[weightLogs.length - 1].weightKg ?? null,
      weeklyWeightDeltaKg: null,
      observedTdee: null,
      formulaTdee: plan.tdee,
      tdeeGapKcal: null,
      suggestedCalorieTarget: null,
      suggestedAdjustmentKcal: 0,
      message: `Weigh-ins span ${spanDays} day(s). Keep logging for at least 5–14 days so water fluctuations smooth out before adjusting calories.`,
    };
  }

  // Linear regression over recent up-to-21 weight points for robust weekly slope
  const recentWeights = weightLogs.slice(-21);
  const t0 = parseDateKey(recentWeights[0].date).getTime();
  const points = recentWeights.map((w) => ({
    x: (parseDateKey(w.date).getTime() - t0) / 86400000, // days
    y: w.weightKg as number,
  }));
  const meanX = points.reduce((s, p) => s + p.x, 0) / points.length;
  const meanY = points.reduce((s, p) => s + p.y, 0) / points.length;
  const num = points.reduce((s, p) => s + (p.x - meanX) * (p.y - meanY), 0);
  const den = points.reduce((s, p) => s + (p.x - meanX) ** 2, 0);
  const dailySlopeKg = den > 0 ? num / den : 0;
  const weeklyWeightDeltaKg = Number((dailySlopeKg * 7).toFixed(2));

  const startSlice = recentWeights.slice(0, Math.min(3, recentWeights.length));
  const endSlice = recentWeights.slice(-Math.min(3, recentWeights.length));
  const startAvgWeightKg = Number(
    (startSlice.reduce((s, w) => s + (w.weightKg ?? 0), 0) / startSlice.length).toFixed(2),
  );
  const latestAvgWeightKg = Number(
    (endSlice.reduce((s, w) => s + (w.weightKg ?? 0), 0) / endSlice.length).toFixed(2),
  );

  // Observed TDEE = Avg Intake - (daily kg change * 7700 kcal/kg)
  const observedTdee = Math.max(900, Math.round(avgIntake - dailySlopeKg * 7700));
  const tdeeGapKcal = observedTdee - plan.tdee;

  const confidence: "low" | "moderate" | "high" =
    spanDays >= 13 && recentWeights.length >= 6 && windowIntake.length >= 10
      ? "high"
      : spanDays >= 6 && windowIntake.length >= 5
        ? "moderate"
        : "low";

  const idealTargetFromObserved = Math.max(plan.bmr, Math.round(observedTdee + plan.effectiveDelta));
  const diffFromCurrentTarget = idealTargetFromObserved - plan.targetCalories;

  let suggestedAdjustmentKcal = 0;
  let message = "";

  if (Math.abs(diffFromCurrentTarget) >= 120) {
    // Clamp suggestion to practical 150-200 kcal steps (per Gemini recommendation)
    suggestedAdjustmentKcal =
      diffFromCurrentTarget < 0
        ? -Math.min(200, Math.max(150, Math.round(Math.abs(diffFromCurrentTarget) / 50) * 50))
        : Math.min(200, Math.max(150, Math.round(Math.abs(diffFromCurrentTarget) / 50) * 50));
    const suggestedCalorieTarget = Math.max(900, plan.targetCalories + suggestedAdjustmentKcal);
    message =
      suggestedAdjustmentKcal < 0
        ? `Your actual weight trend (${weeklyWeightDeltaKg > 0 ? "+" : ""}${weeklyWeightDeltaKg} kg/wk on ~${avgIntake} kcal/day) implies an observed TDEE of ~${observedTdee} kcal. Consider lowering your target by ${Math.abs(suggestedAdjustmentKcal)} kcal (to ${suggestedCalorieTarget} kcal) or adding ~3,000 daily steps.`
        : `Your actual weight trend (${weeklyWeightDeltaKg > 0 ? "+" : ""}${weeklyWeightDeltaKg} kg/wk on ~${avgIntake} kcal/day) implies an observed TDEE of ~${observedTdee} kcal. Consider raising your target by +${suggestedAdjustmentKcal} kcal (to ${suggestedCalorieTarget} kcal).`;

    return {
      hasEnoughData: true,
      confidence,
      trackedIntakeDays: intakeLogs.length,
      weighInCount: weightLogs.length,
      spanDays,
      avgIntake,
      avgProtein,
      startAvgWeightKg,
      latestAvgWeightKg,
      weeklyWeightDeltaKg,
      observedTdee,
      formulaTdee: plan.tdee,
      tdeeGapKcal,
      suggestedCalorieTarget,
      suggestedAdjustmentKcal,
      message,
    };
  }

  message = `Your observed TDEE (~${observedTdee} kcal) aligns well with your formula estimate (${plan.tdee} kcal) at ${weeklyWeightDeltaKg > 0 ? "+" : ""}${weeklyWeightDeltaKg} kg/week. Stay consistent with your current target!`;

  return {
    hasEnoughData: true,
    confidence,
    trackedIntakeDays: intakeLogs.length,
    weighInCount: weightLogs.length,
    spanDays,
    avgIntake,
    avgProtein,
    startAvgWeightKg,
    latestAvgWeightKg,
    weeklyWeightDeltaKg,
    observedTdee,
    formulaTdee: plan.tdee,
    tdeeGapKcal,
    suggestedCalorieTarget: plan.targetCalories,
    suggestedAdjustmentKcal: 0,
    message,
  };
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  enabled: false,
  slots: [
    {
      id: "morning_weight",
      label: "Morning Weigh-In",
      time: "07:30",
      enabled: true,
      body: "Step on the scale and check today's calorie and protein target.",
    },
    {
      id: "lunch_log",
      label: "Midday Meal Check",
      time: "13:30",
      enabled: true,
      body: "Log breakfast and lunch in 10 seconds to stay ahead of the evening.",
    },
    {
      id: "dinner_protein",
      label: "Evening Protein Nudge",
      time: "19:30",
      enabled: true,
      body: "Check remaining protein before dinner so you hit your optimal target.",
    },
    {
      id: "evening_wrap",
      label: "Steps & Day Wrap-Up",
      time: "21:30",
      enabled: false,
      body: "Log today's steps and close out your daily check-in.",
    },
  ],
};

export function getDefaultMealSlotByHour(hour = new Date().getHours()): MealSlot {
  if (hour < 11) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 18) return "snack";
  return "dinner";
}

function hasDayActivity(log: DailyLog | undefined): boolean {
  if (!log) return false;
  return log.foods.length > 0 || log.weightKg !== undefined || log.steps !== undefined || log.activities.length > 0;
}

export function computeStreaksAndMotivation(
  logsMap: Record<string, DailyLog>,
  todayKey: string,
  plan: MetabolicPlan,
  todaySummary: DailySummary,
): MotivationSummary {
  // Streak counts consecutive active days ending today (or yesterday if today isn't logged yet)
  let loggingStreak = 0;
  const startOffset = hasDayActivity(logsMap[todayKey]) ? 0 : -1;
  for (let i = 0; i < 365; i += 1) {
    const key = shiftDateKey(todayKey, startOffset - i);
    if (hasDayActivity(logsMap[key])) loggingStreak += 1;
    else break;
  }

  // Consecutive logged food days hitting optimal protein minimum
  let proteinStreak = 0;
  const todayHasFood = (logsMap[todayKey]?.foods?.length ?? 0) > 0;
  const protOffset = todayHasFood ? 0 : -1;
  for (let i = 0; i < 365; i += 1) {
    const key = shiftDateKey(todayKey, protOffset - i);
    const log = logsMap[key];
    if (!log || log.foods.length === 0) break;
    const protein = log.foods.reduce((s, f) => s + (Number(f.protein) || 0), 0);
    if (protein >= plan.proteinRange.min) proteinStreak += 1;
    else break;
  }

  let weeklyLoggedDays = 0;
  for (let i = 0; i < 7; i += 1) {
    if (hasDayActivity(logsMap[shiftDateKey(todayKey, -i)])) weeklyLoggedDays += 1;
  }

  let nudge = "Log your first meal or morning weight — takes 5 seconds.";
  let tone: MotivationSummary["tone"] = "neutral";

  if (todaySummary.intakeCalories === 0) {
    if (loggingStreak >= 2) {
      nudge = `${loggingStreak}-day streak active. Log your first meal or weigh-in to keep it going.`;
      tone = "good";
    }
  } else if (todaySummary.hitOptimalProtein && todaySummary.caloriesRemaining >= -80) {
    nudge = `Optimal protein hit (${todaySummary.intakeProtein}g) with ${Math.max(0, todaySummary.caloriesRemaining)} kcal left — great control.`;
    tone = "good";
  } else if (todaySummary.caloriesRemaining < -150) {
    nudge = `${Math.abs(todaySummary.caloriesRemaining)} kcal over target today — keep protein high and reset cleanly tomorrow.`;
    tone = "action";
  } else if (!todaySummary.hitRdaFloor && todaySummary.proteinRemaining > 0) {
    nudge = `${Math.round(todaySummary.proteinRemaining)}g protein to target (${plan.rdaMinimumGrams}g is only the 0.8 g/kg survival floor).`;
    tone = "action";
  } else if (!todaySummary.hitOptimalProtein && todaySummary.proteinRemaining > 0) {
    nudge = `Past the 0.8 g/kg floor! Add ~${Math.round(todaySummary.proteinRemaining)}g protein with ${Math.max(0, todaySummary.caloriesRemaining)} kcal left.`;
    tone = "neutral";
  } else {
    nudge = `Steady day: ${todaySummary.intakeCalories} / ${todaySummary.targetCaloriesForDay} kcal logged.`;
    tone = "good";
  }

  return { loggingStreak, proteinStreak, weeklyLoggedDays, nudge, tone };
}

export function createInitialTrackerState(): TrackerState {
  return {
    version: 1,
    onboardingCompleted: false,
    activeProfileId: DEFAULT_PROFILE.id,
    profiles: [DEFAULT_PROFILE],
    logsByProfile: { [DEFAULT_PROFILE.id]: {} },
    quickFoods: DEFAULT_QUICK_FOODS,
    customFields: DEFAULT_CUSTOM_FIELDS,
    reminders: DEFAULT_REMINDERS,
    installPromptDismissed: false,
  };
}

export function sanitizeTrackerState(raw: unknown): TrackerState | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<TrackerState>;
  if (!Array.isArray(obj.profiles) || obj.profiles.length === 0) return null;

  const profiles: UserProfile[] = obj.profiles
    .filter((p): p is UserProfile => Boolean(p && typeof p === "object" && typeof p.id === "string"))
    .map((p) => ({
      ...DEFAULT_PROFILE,
      ...p,
      age: Number(p.age) || DEFAULT_PROFILE.age,
      heightCm: Number(p.heightCm) || DEFAULT_PROFILE.heightCm,
      weightKg: Number(p.weightKg) || DEFAULT_PROFILE.weightKg,
      customPal: Number(p.customPal) || DEFAULT_PROFILE.customPal,
      baselineSteps: Number(p.baselineSteps) || DEFAULT_PROFILE.baselineSteps,
      calorieDelta: Number.isFinite(Number(p.calorieDelta)) ? Number(p.calorieDelta) : DEFAULT_PROFILE.calorieDelta,
      proteinGPerKg: Number(p.proteinGPerKg) || DEFAULT_PROFILE.proteinGPerKg,
      fatPct: Number(p.fatPct) || DEFAULT_PROFILE.fatPct,
    }));

  if (profiles.length === 0) return null;

  const activeProfileId =
    typeof obj.activeProfileId === "string" && profiles.some((p) => p.id === obj.activeProfileId)
      ? obj.activeProfileId
      : profiles[0].id;

  const logsByProfile: Record<string, Record<string, DailyLog>> = {};
  if (obj.logsByProfile && typeof obj.logsByProfile === "object") {
    for (const [pid, dayMap] of Object.entries(obj.logsByProfile)) {
      if (!dayMap || typeof dayMap !== "object") continue;
      logsByProfile[pid] = {};
      for (const [dateKey, entry] of Object.entries(dayMap)) {
        if (!entry || typeof entry !== "object" || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
        logsByProfile[pid][dateKey] = {
          date: dateKey,
          foods: Array.isArray(entry.foods) ? entry.foods : [],
          steps: typeof entry.steps === "number" ? entry.steps : undefined,
          activities: Array.isArray(entry.activities) ? entry.activities : [],
          weightKg: typeof entry.weightKg === "number" ? entry.weightKg : undefined,
          adherenceTag: entry.adherenceTag,
          notes: typeof entry.notes === "string" ? entry.notes : undefined,
          customValues:
            entry.customValues && typeof entry.customValues === "object" ? entry.customValues : {},
        };
      }
    }
  }

  const hasAnyLogs = Object.values(logsByProfile).some((m) => Object.keys(m).length > 0);

  return {
    version: 1,
    onboardingCompleted:
      typeof obj.onboardingCompleted === "boolean" ? obj.onboardingCompleted : hasAnyLogs,
    activeProfileId,
    profiles,
    logsByProfile,
    quickFoods: Array.isArray(obj.quickFoods) && obj.quickFoods.length > 0 ? obj.quickFoods : DEFAULT_QUICK_FOODS,
    customFields: Array.isArray(obj.customFields) ? obj.customFields : DEFAULT_CUSTOM_FIELDS,
    reminders:
      obj.reminders && Array.isArray(obj.reminders.slots) && obj.reminders.slots.length > 0
        ? obj.reminders
        : DEFAULT_REMINDERS,
    installPromptDismissed: Boolean(obj.installPromptDismissed),
  };
}

function unionById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const seen = new Map<string, T>();
  for (const item of secondary) seen.set(item.id, item);
  for (const item of primary) seen.set(item.id, item);
  return Array.from(seen.values());
}

/**
 * Conflict-free merge between local browser state and Firestore cloud state.
 * Preserves meals & workouts logged on different devices on the same day.
 */
export function mergeTrackerStates(
  local: TrackerState,
  remote: TrackerState,
  localUpdatedAt: number,
  remoteUpdatedAt: number,
): TrackerState {
  const localHasData =
    local.onboardingCompleted ||
    Object.values(local.logsByProfile).some((m) => Object.keys(m).length > 0);
  const remoteHasData =
    remote.onboardingCompleted ||
    Object.values(remote.logsByProfile).some((m) => Object.keys(m).length > 0);

  if (!localHasData && remoteHasData) return remote;
  if (localHasData && !remoteHasData) return local;

  const remoteNewer = remoteUpdatedAt >= localUpdatedAt;
  const primary = remoteNewer ? remote : local;
  const secondary = remoteNewer ? local : remote;

  const profiles = unionById(primary.profiles, secondary.profiles);
  const activeProfileId = profiles.some((p) => p.id === primary.activeProfileId)
    ? primary.activeProfileId
    : profiles[0].id;

  const allProfileIds = new Set([
    ...Object.keys(local.logsByProfile),
    ...Object.keys(remote.logsByProfile),
  ]);

  const logsByProfile: Record<string, Record<string, DailyLog>> = {};
  for (const pid of allProfileIds) {
    const pMap = primary.logsByProfile[pid] ?? {};
    const sMap = secondary.logsByProfile[pid] ?? {};
    const allDates = new Set([...Object.keys(pMap), ...Object.keys(sMap)]);
    logsByProfile[pid] = {};

    for (const dateKey of allDates) {
      const pDay = pMap[dateKey];
      const sDay = sMap[dateKey];
      if (!pDay && sDay) {
        logsByProfile[pid][dateKey] = sDay;
      } else if (pDay && !sDay) {
        logsByProfile[pid][dateKey] = pDay;
      } else if (pDay && sDay) {
        logsByProfile[pid][dateKey] = {
          date: dateKey,
          foods: unionById(pDay.foods, sDay.foods).sort((a, b) => a.createdAt - b.createdAt),
          activities: unionById(pDay.activities, sDay.activities).sort(
            (a, b) => a.createdAt - b.createdAt,
          ),
          steps: pDay.steps ?? sDay.steps,
          weightKg: pDay.weightKg ?? sDay.weightKg,
          adherenceTag: pDay.adherenceTag ?? sDay.adherenceTag,
          notes: pDay.notes || sDay.notes,
          customValues: { ...sDay.customValues, ...pDay.customValues },
        };
      }
    }
  }

  return {
    version: 1,
    onboardingCompleted: local.onboardingCompleted || remote.onboardingCompleted,
    activeProfileId,
    profiles,
    logsByProfile,
    quickFoods: unionById(primary.quickFoods, secondary.quickFoods),
    customFields: unionById(primary.customFields, secondary.customFields),
    reminders: primary.reminders,
    installPromptDismissed: Boolean(local.installPromptDismissed || remote.installPromptDismissed),
  };
}

export function buildHistoryCsv(
  profile: UserProfile,
  plan: MetabolicPlan,
  logsMap: Record<string, DailyLog>,
  customFields: CustomFieldDef[],
): string {
  const esc = (v: string | number | boolean | undefined) => {
    const str = v === undefined ? "" : String(v);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const headers = [
    "Date",
    `Weight (${profile.unitWeight})`,
    "Calories (kcal)",
    "Target (kcal)",
    "Protein (g)",
    "Protein Target (g)",
    "Carbs (g)",
    "Fat (g)",
    "Steps",
    "Exercise (min)",
    "Exercise Burn (kcal)",
    "Est. Real TDEE Today (kcal)",
    "Tag",
    ...customFields.map((f) => (f.unit ? `${f.label} (${f.unit})` : f.label)),
    "Notes",
  ];

  const rows = Object.values(logsMap)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((log) => {
      const summary = computeDailySummary(profile, plan, log);
      const weightDisplay =
        log.weightKg !== undefined
          ? profile.unitWeight === "kg"
            ? log.weightKg.toFixed(1)
            : kgToLbs(log.weightKg).toFixed(1)
          : "";
      return [
        log.date,
        weightDisplay,
        summary.intakeCalories,
        summary.targetCaloriesForDay,
        summary.intakeProtein,
        plan.proteinGrams,
        summary.intakeCarbs || "",
        summary.intakeFat || "",
        log.steps ?? "",
        summary.loggedActivityMinutes || "",
        summary.loggedActivityKcal || "",
        summary.estimatedRealBurnToday,
        log.adherenceTag ?? "",
        ...customFields.map((f) => log.customValues?.[f.id] ?? ""),
        log.notes ?? "",
      ]
        .map(esc)
        .join(",");
    });

  return [headers.map(esc).join(","), ...rows].join("\n");
}

export const DIETARY_LABELS: Record<DietaryPreference, string> = {
  non_veg: "Non-Vegetarian",
  eggetarian: "Eggetarian",
  vegetarian: "Vegetarian",
  vegan: "Vegan",
};
