export type BiologicalSex = "male" | "female";
export type WeightUnit = "kg" | "lbs";
export type HeightUnit = "cm" | "in";

export type GoalMode = "cut" | "recomp" | "maintain" | "bulk" | "custom";

export type ActivityPresetId = "sedentary" | "light" | "moderate" | "very" | "extra" | "custom";

export type DietaryPreference = "non_veg" | "eggetarian" | "vegetarian" | "vegan";

export type BodyTypeHint = "lean" | "average" | "extra_fat" | "muscular";

export type ProteinBasis = "current" | "target" | "ibw" | "custom_weight";

export type BurnTrackingMode = "fixed_pal" | "dynamic_bonus";

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack" | "custom";

export type ActivityKind = "cardio" | "resistance" | "manual" | "custom";

export type AdherenceTag = "on_track" | "hungry" | "social" | "high_activity" | "rest_day";

export interface UserProfile {
  id: string;
  name: string;
  sex: BiologicalSex;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  bodyFatPct?: number;
  useKatchMcArdle?: boolean;
  bodyType: BodyTypeHint;
  diet: DietaryPreference;
  activityPreset: ActivityPresetId;
  customPal: number;
  baselineSteps: number;
  plannedWorkoutDaysPerWeek: number;
  plannedWorkoutMinutes: number;
  goal: GoalMode;
  calorieDelta: number;
  customCalorieTarget?: number;
  proteinGPerKg: number;
  customProteinGrams?: number;
  proteinBasis: ProteinBasis;
  proteinRefWeightKg?: number;
  fatPct: number;
  burnMode: BurnTrackingMode;
  applyConstrainedCompensation: boolean;
  unitWeight: WeightUnit;
  unitHeight: HeightUnit;
}

export interface FoodEntry {
  id: string;
  name: string;
  meal: MealSlot;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
  createdAt: number;
}

export interface QuickFoodItem {
  id: string;
  name: string;
  servingLabel: string;
  meal: MealSlot;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
  diets?: DietaryPreference[];
  isDefault?: boolean;
}

export interface ActivityEntry {
  id: string;
  name: string;
  minutes: number;
  caloriesBurned: number;
  kind: ActivityKind;
  createdAt: number;
}

export type CustomFieldType = "number" | "boolean";

export interface CustomFieldDef {
  id: string;
  label: string;
  type: CustomFieldType;
  unit?: string;
  target?: number;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  foods: FoodEntry[];
  steps?: number;
  activities: ActivityEntry[];
  weightKg?: number;
  adherenceTag?: AdherenceTag;
  notes?: string;
  customValues: Record<string, number | boolean>;
}

export type ReminderSlotId = "morning_weight" | "lunch_log" | "dinner_protein" | "evening_wrap";

export interface ReminderSlot {
  id: ReminderSlotId;
  label: string;
  time: string; // HH:mm
  enabled: boolean;
  body: string;
}

export interface ReminderSettings {
  enabled: boolean;
  slots: ReminderSlot[];
}

export interface MotivationSummary {
  loggingStreak: number;
  proteinStreak: number;
  weeklyLoggedDays: number;
  nudge: string;
  tone: "neutral" | "good" | "action";
}

export interface TrackerState {
  version: 1;
  onboardingCompleted: boolean;
  activeProfileId: string;
  profiles: UserProfile[];
  logsByProfile: Record<string, Record<string, DailyLog>>;
  quickFoods: QuickFoodItem[];
  customFields: CustomFieldDef[];
  reminders: ReminderSettings;
  installPromptDismissed?: boolean;
}

export interface ActivityFactorSpec {
  id: ActivityPresetId;
  label: string;
  multiplier: number;
  stepsRange: string;
  defaultSteps: number;
  description: string;
}

export interface MetabolicPlan {
  bmr: number;
  mifflinBmr: number;
  katchBmr: number | null;
  formulaUsed: "mifflin" | "katch";
  formulaExpression: string;
  pal: number;
  tdee: number;
  targetCalories: number;
  effectiveDelta: number;
  deltaPct: number;
  tefKcal: number;
  neatKcal: number;
  eatKcal: number;
  bmi: number;
  ibwKg: number;
  proteinRefKg: number;
  proteinGrams: number;
  proteinRange: { min: number; max: number; gPerKgMin: number; gPerKgMax: number; label: string };
  rdaMinimumGrams: number;
  carbsGrams: number;
  fatGrams: number;
  weeklyChangeKg: number;
  weeklyChangeLbs: number;
  weeksToTarget: number | null;
  warnings: {
    aggressiveDeficit: boolean;
    belowBmr: boolean;
    excessSurplus: boolean;
    deskJobTrap: boolean;
    obesityProteinTip: boolean;
    macroOverflow: boolean;
  };
}

export interface DailySummary {
  date: string;
  intakeCalories: number;
  intakeProtein: number;
  intakeCarbs: number;
  intakeFat: number;
  hasMacroDetails: boolean;
  steps: number | undefined;
  stepDelta: number;
  stepDeltaKcal: number;
  loggedActivityKcal: number;
  loggedActivityMinutes: number;
  compensatedBonusKcal: number;
  targetCaloriesForDay: number;
  estimatedRealBurnToday: number;
  caloriesRemaining: number;
  proteinRemaining: number;
  netBalanceVsRealBurn: number;
  proteinPct: number;
  caloriesPct: number;
  hitRdaFloor: boolean;
  hitOptimalProtein: boolean;
}

export interface AdaptiveCalibration {
  hasEnoughData: boolean;
  confidence: "low" | "moderate" | "high";
  trackedIntakeDays: number;
  weighInCount: number;
  spanDays: number;
  avgIntake: number | null;
  avgProtein: number | null;
  startAvgWeightKg: number | null;
  latestAvgWeightKg: number | null;
  weeklyWeightDeltaKg: number | null;
  observedTdee: number | null;
  formulaTdee: number;
  tdeeGapKcal: number | null;
  suggestedCalorieTarget: number | null;
  suggestedAdjustmentKcal: number;
  message: string;
}
