"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Footprints,
  Plus,
  RotateCcw,
  Scale,
  Settings2,
  Trash2,
  Utensils,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  ACTIVITY_TEMPLATES,
  DIETARY_LABELS,
  estimateActivityCalories,
  formatWeightValue,
  kgToLbs,
  lbsToKg,
  shiftDateKey,
} from "../engine";
import type {
  ActivityEntry,
  ActivityKind,
  AdherenceTag,
  CustomFieldDef,
  DailyLog,
  DailySummary,
  FoodEntry,
  MealSlot,
  MetabolicPlan,
  QuickFoodItem,
  UserProfile,
} from "../types";

interface TodayTrackerProps {
  profile: UserProfile;
  plan: MetabolicPlan;
  todayKey: string;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  logsMap: Record<string, DailyLog>;
  log: DailyLog;
  summary: DailySummary;
  rollingWeight7d: number | null;
  quickFoods: QuickFoodItem[];
  customFields: CustomFieldDef[];
  onAddFood: (entry: Omit<FoodEntry, "id" | "createdAt">) => void;
  onRemoveFood: (id: string) => void;
  onCopyYesterday: () => number;
  onSetSteps: (steps: number | undefined) => void;
  onAddActivity: (entry: Omit<ActivityEntry, "id" | "createdAt">) => void;
  onRemoveActivity: (id: string) => void;
  onSetWeight: (weightKg: number | undefined) => void;
  onSetMeta: (patch: { adherenceTag?: AdherenceTag; notes?: string }) => void;
  onSetCustomFieldValue: (fieldId: string, value: number | boolean | undefined) => void;
  onAddQuickFood: (item: Omit<QuickFoodItem, "id">) => void;
  onRemoveQuickFood: (id: string) => void;
  onRestoreQuickFoods: () => void;
  onAddCustomField: (field: Omit<CustomFieldDef, "id">) => void;
  onRemoveCustomField: (id: string) => void;
  onNotify: (msg: string) => void;
  onOpenPlanner: () => void;
}

const MEAL_LABELS: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
  custom: "Custom",
};

const TAG_LABELS: { id: AdherenceTag; label: string }[] = [
  { id: "on_track", label: "On track" },
  { id: "hungry", label: "High hunger" },
  { id: "social", label: "Social / eating out" },
  { id: "high_activity", label: "Extra active" },
  { id: "rest_day", label: "Rest day" },
];

export function TodayTracker({
  profile,
  plan,
  todayKey,
  selectedDate,
  onSelectDate,
  logsMap,
  log,
  summary,
  rollingWeight7d,
  quickFoods,
  customFields,
  onAddFood,
  onRemoveFood,
  onCopyYesterday,
  onSetSteps,
  onAddActivity,
  onRemoveActivity,
  onSetWeight,
  onSetMeta,
  onSetCustomFieldValue,
  onAddQuickFood,
  onRemoveQuickFood,
  onRestoreQuickFoods,
  onAddCustomField,
  onRemoveCustomField,
  onNotify,
  onOpenPlanner,
}: TodayTrackerProps) {
  // Food entry form
  const [foodName, setFoodName] = useState("");
  const [foodMeal, setFoodMeal] = useState<MealSlot>("breakfast");
  const [foodCalories, setFoodCalories] = useState("");
  const [foodProtein, setFoodProtein] = useState("");
  const [foodCarbs, setFoodCarbs] = useState("");
  const [foodFat, setFoodFat] = useState("");
  const [showMacroInputs, setShowMacroInputs] = useState(false);
  const [saveAsQuick, setSaveAsQuick] = useState(false);

  // Quick foods filter & multiplier
  const [qfFilter, setQfFilter] = useState<"diet" | "all">("diet");
  const [qfSearch, setQfSearch] = useState("");
  const [qfMultiplier, setQfMultiplier] = useState<number>(1);

  // Activity form
  const [actName, setActName] = useState("");
  const [actMinutes, setActMinutes] = useState("30");
  const [actKind, setActKind] = useState<ActivityKind>("cardio");
  const [actCustomKcal, setActCustomKcal] = useState("");
  const [showCustomAct, setShowCustomAct] = useState(false);

  // Weight draft (derived per date when empty)
  const [weightInput, setWeightInput] = useState("");
  const [editingWeightDate, setEditingWeightDate] = useState<string | null>(null);

  // Custom tracker builder
  const [showFieldBuilder, setShowFieldBuilder] = useState(false);
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldType, setNewFieldType] = useState<"number" | "boolean">("number");
  const [newFieldUnit, setNewFieldUnit] = useState("");
  const [newFieldTarget, setNewFieldTarget] = useState("");

  const recentWeekKeys = useMemo(
    () => Array.from({ length: 7 }, (_, i) => shiftDateKey(todayKey, i - 6)),
    [todayKey],
  );

  const visibleQuickFoods = useMemo(() => {
    const q = qfSearch.trim().toLowerCase();
    return quickFoods.filter((item) => {
      if (qfFilter === "diet" && item.diets && !item.diets.includes(profile.diet)) {
        return false;
      }
      if (q && !item.name.toLowerCase().includes(q) && !item.servingLabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [quickFoods, qfFilter, qfSearch, profile.diet]);

  const yesterdayHasFoods = (logsMap[shiftDateKey(selectedDate, -1)]?.foods?.length ?? 0) > 0;

  const handleLogFood = (e: React.FormEvent) => {
    e.preventDefault();
    const kcal = Number(foodCalories);
    const prot = Number(foodProtein) || 0;
    if (!Number.isFinite(kcal) || kcal <= 0) {
      onNotify("Enter valid calories (> 0 kcal).");
      return;
    }
    const cleanName = foodName.trim() || `${MEAL_LABELS[foodMeal]} entry`;
    const carbs = foodCarbs !== "" ? Math.max(0, Number(foodCarbs)) : undefined;
    const fat = foodFat !== "" ? Math.max(0, Number(foodFat)) : undefined;

    onAddFood({
      name: cleanName,
      meal: foodMeal,
      calories: Math.round(kcal),
      protein: Number(prot.toFixed(1)),
      carbs,
      fat,
    });

    if (saveAsQuick) {
      onAddQuickFood({
        name: cleanName,
        servingLabel: "1 custom serving",
        meal: foodMeal,
        calories: Math.round(kcal),
        protein: Number(prot.toFixed(1)),
        carbs,
        fat,
        diets: [profile.diet],
      });
    }

    setFoodName("");
    setFoodCalories("");
    setFoodProtein("");
    setFoodCarbs("");
    setFoodFat("");
    setSaveAsQuick(false);
    onNotify(`Logged "${cleanName}" (${Math.round(kcal)} kcal · ${prot.toFixed(0)}g protein).`);
  };

  const handleTapQuickFood = (item: QuickFoodItem) => {
    const cals = Math.round(item.calories * qfMultiplier);
    const prot = Number((item.protein * qfMultiplier).toFixed(1));
    const carbs = item.carbs !== undefined ? Number((item.carbs * qfMultiplier).toFixed(1)) : undefined;
    const fat = item.fat !== undefined ? Number((item.fat * qfMultiplier).toFixed(1)) : undefined;
    const label = qfMultiplier === 1 ? item.name : `${item.name} (${qfMultiplier}×)`;

    onAddFood({
      name: label,
      meal: item.meal,
      calories: cals,
      protein: prot,
      carbs,
      fat,
    });
    onNotify(`Added ${label} (+${cals} kcal · +${prot}g P).`);
  };

  const handleQuickTemplateActivity = (tpl: (typeof ACTIVITY_TEMPLATES)[number]) => {
    const kcal = estimateActivityCalories(tpl.met, profile.weightKg, tpl.defaultMinutes);
    onAddActivity({
      name: tpl.name,
      minutes: tpl.defaultMinutes,
      caloriesBurned: kcal,
      kind: tpl.kind,
    });
    onNotify(`Logged ${tpl.name} (${tpl.defaultMinutes} min ≈ ${kcal} kcal).`);
  };

  const handleAddCustomActivity = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Number(actMinutes) || 30);
    const defaultKcal = estimateActivityCalories(4.5, profile.weightKg, mins);
    const kcal = actCustomKcal !== "" ? Math.max(0, Math.round(Number(actCustomKcal))) : defaultKcal;
    const name = actName.trim() || "Custom Exercise / Extra Work";

    onAddActivity({
      name,
      minutes: mins,
      caloriesBurned: kcal,
      kind: actKind,
    });
    setActName("");
    setActCustomKcal("");
    setShowCustomAct(false);
    onNotify(`Logged "${name}" (${mins}m · ${kcal} kcal).`);
  };

  const displayWeightValue =
    editingWeightDate === selectedDate
      ? weightInput
      : log.weightKg !== undefined
        ? (profile.unitWeight === "kg" ? log.weightKg : kgToLbs(log.weightKg)).toFixed(1)
        : "";

  const commitWeight = (raw: string) => {
    setEditingWeightDate(null);
    const trimmed = raw.trim();
    if (!trimmed) {
      onSetWeight(undefined);
      return;
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 20) return;
    const kg = profile.unitWeight === "kg" ? num : lbsToKg(num);
    onSetWeight(Number(kg.toFixed(2)));
    onNotify(`Saved weight for ${selectedDate}: ${num.toFixed(1)} ${profile.unitWeight}.`);
  };

  const handleCreateCustomField = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newFieldLabel.trim();
    if (!label) return;
    onAddCustomField({
      label,
      type: newFieldType,
      unit: newFieldType === "number" ? newFieldUnit.trim() || undefined : undefined,
      target:
        newFieldType === "number" && newFieldTarget !== "" && Number(newFieldTarget) > 0
          ? Number(newFieldTarget)
          : undefined,
    });
    setNewFieldLabel("");
    setNewFieldUnit("");
    setNewFieldTarget("");
    setShowFieldBuilder(false);
    onNotify(`Added custom daily tracker "${label}".`);
  };

  const rdaPercentOfBar =
    plan.proteinGrams > 0 ? Math.min(95, Math.round((plan.rdaMinimumGrams / plan.proteinGrams) * 100)) : 45;

  const isOverCalories = summary.caloriesRemaining < -50;
  const calorieBarWidth = Math.min(100, Math.round((summary.intakeCalories / Math.max(1, summary.targetCaloriesForDay)) * 100));
  const proteinBarWidth = Math.min(100, Math.round((summary.intakeProtein / Math.max(1, plan.proteinGrams)) * 100));

  return (
    <div className="space-y-6">
      {/* Date Strip & Day Selector */}
      <div className="flex flex-col gap-3 rounded-[var(--radius)] border border-border bg-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => onSelectDate(shiftDateKey(selectedDate, -1))}
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                type="date"
                value={selectedDate}
                max={shiftDateKey(todayKey, 7)}
                onChange={(e) => e.target.value && onSelectDate(e.target.value)}
                className="h-8 w-[148px] pl-8 font-mono text-xs tabular-nums"
                aria-label="Select tracking date"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => onSelectDate(shiftDateKey(selectedDate, 1))}
              disabled={selectedDate >= todayKey}
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            {selectedDate !== todayKey && (
              <Button type="button" variant="secondary" size="sm" className="h-8 text-xs" onClick={() => onSelectDate(todayKey)}>
                Jump to Today
              </Button>
            )}
          </div>

          {/* Last 7 days quick dot strip */}
          <div className="flex items-center gap-1" aria-label="Last 7 days activity">
            {recentWeekKeys.map((dk) => {
              const dayEntry = logsMap[dk];
              const hasFood = (dayEntry?.foods?.length ?? 0) > 0;
              const hasWeight = dayEntry?.weightKg !== undefined;
              const isSelected = dk === selectedDate;
              const dayNum = dk.slice(8);
              const weekday = new Date(`${dk}T12:00:00`).toLocaleDateString(undefined, { weekday: "narrow" });
              return (
                <button
                  key={dk}
                  type="button"
                  onClick={() => onSelectDate(dk)}
                  title={`${dk}${hasFood ? " · food logged" : ""}${hasWeight ? " · weighed in" : ""}`}
                  className={`flex h-9 w-8 flex-col items-center justify-center rounded-[var(--radius)] border text-[10px] font-mono tabular-nums transition-colors ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background hover:border-foreground/50"
                  }`}
                >
                  <span className="opacity-70 leading-none">{weekday}</span>
                  <span className="font-semibold leading-tight mt-0.5">{dayNum}</span>
                  <span
                    aria-hidden
                    className={`mt-0.5 h-1 w-1 rounded-full ${
                      hasFood ? (isSelected ? "bg-signal" : "bg-emerald-500") : hasWeight ? "bg-amber-500" : "bg-transparent"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Daily Energy & Protein Budget Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Calories Card */}
        <section className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="meta uppercase tracking-wider">Daily Calorie Budget</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums tracking-tight">
                  {summary.intakeCalories.toLocaleString()}
                </span>
                <span className="font-mono text-sm text-muted-foreground tabular-nums">
                  / {summary.targetCaloriesForDay.toLocaleString()} kcal
                </span>
              </div>
            </div>
            <div className="text-right">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                  isOverCalories
                    ? "bg-signal/15 text-signal"
                    : "bg-muted text-foreground"
                }`}
              >
                {summary.caloriesRemaining >= 0
                  ? `${summary.caloriesRemaining.toLocaleString()} left`
                  : `${Math.abs(summary.caloriesRemaining).toLocaleString()} over`}
              </span>
              <p className="meta mt-1">
                {profile.burnMode === "fixed_pal"
                  ? `Includes ~${profile.baselineSteps.toLocaleString()} steps`
                  : `Dynamic from ${plan.bmr} BMR × 1.2`}
              </p>
            </div>
          </div>

          <div
            className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={calorieBarWidth}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Calorie progress"
          >
            <div
              className={`h-full transition-all duration-300 ${isOverCalories ? "bg-signal" : "bg-primary"}`}
              style={{ width: `${calorieBarWidth}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
            <span>
              Est. Real Burn Today:{" "}
              <strong className="font-mono text-foreground tabular-nums">
                {summary.estimatedRealBurnToday.toLocaleString()} kcal
              </strong>
            </span>
            <span>
              Net Balance:{" "}
              <strong
                className={`font-mono tabular-nums ${
                  summary.netBalanceVsRealBurn <= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                }`}
              >
                {summary.netBalanceVsRealBurn > 0 ? "+" : ""}
                {summary.netBalanceVsRealBurn.toLocaleString()} kcal
              </strong>
            </span>
          </div>
        </section>

        {/* Protein Card */}
        <section className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="meta uppercase tracking-wider">Daily Protein Target</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums tracking-tight">
                  {summary.intakeProtein}
                </span>
                <span className="font-mono text-sm text-muted-foreground tabular-nums">
                  / {plan.proteinGrams} g
                </span>
              </div>
            </div>
            <div className="text-right">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                  summary.hitOptimalProtein
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    : summary.hitRdaFloor
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {summary.hitOptimalProtein ? (
                  <>
                    <Check className="h-3 w-3" /> Optimal hit
                  </>
                ) : summary.hitRdaFloor ? (
                  "Above 0.8 RDA floor"
                ) : (
                  `${Math.max(0, summary.proteinRemaining).toFixed(0)}g to go`
                )}
              </span>
              <p className="meta mt-1">
                Optimal: {plan.proteinRange.min}–{plan.proteinRange.max}g · Floor: {plan.rdaMinimumGrams}g
              </p>
            </div>
          </div>

          <div className="relative">
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={proteinBarWidth}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Protein progress"
            >
              <div
                className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
                style={{ width: `${proteinBarWidth}%` }}
              />
            </div>
            {/* Clinical 0.8 g/kg RDA floor marker */}
            <div
              className="absolute -top-1 bottom-0 w-0.5 bg-signal"
              style={{ left: `${rdaPercentOfBar}%` }}
              title={`Clinical Minimum RDA (0.8 g/kg): ${plan.rdaMinimumGrams} g`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
            <span>
              Carbs:{" "}
              <strong className="font-mono text-foreground tabular-nums">
                {summary.intakeCarbs}g
              </strong>{" "}
              <span className="opacity-70">/ {plan.carbsGrams}g</span>
              {" · "}
              Fat:{" "}
              <strong className="font-mono text-foreground tabular-nums">
                {summary.intakeFat}g
              </strong>{" "}
              <span className="opacity-70">/ {plan.fatGrams}g</span>
            </span>
            <button
              type="button"
              onClick={onOpenPlanner}
              className="font-medium text-foreground underline decoration-signal underline-offset-4 hover:opacity-80"
            >
              Edit targets
            </button>
          </div>
        </section>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* LEFT: Meal & Custom Food Logging (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Add Custom Food Entry */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-semibold flex items-center gap-2">
                <Utensils className="h-4 w-4 text-signal" />
                Log Food or Custom Meal
              </h2>
              {yesterdayHasFoods && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => {
                    const count = onCopyYesterday();
                    if (count > 0) onNotify(`Copied ${count} item(s) from yesterday.`);
                  }}
                >
                  <Copy className="mr-1.5 h-3 w-3" />
                  Copy Yesterday
                </Button>
              )}
            </div>

            <form onSubmit={handleLogFood} className="space-y-3">
              {/* Meal slot chips */}
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Meal slot">
                {(Object.keys(MEAL_LABELS) as MealSlot[]).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setFoodMeal(slot)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      foodMeal === slot
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {MEAL_LABELS[slot]}
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-6 space-y-1">
                  <Label htmlFor="food-name" className="text-xs text-muted-foreground">
                    Food / Meal Description
                  </Label>
                  <Input
                    id="food-name"
                    placeholder="e.g., Paneer Bhurji + 2 Rotis"
                    value={foodName}
                    onChange={(e) => setFoodName(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <Label htmlFor="food-kcal" className="text-xs text-muted-foreground">
                    Calories (kcal) *
                  </Label>
                  <Input
                    id="food-kcal"
                    type="number"
                    min={1}
                    max={5000}
                    placeholder="420"
                    value={foodCalories}
                    onChange={(e) => setFoodCalories(e.target.value)}
                    className="h-9 font-mono text-sm tabular-nums"
                    required
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <Label htmlFor="food-prot" className="text-xs text-muted-foreground">
                    Protein (g)
                  </Label>
                  <Input
                    id="food-prot"
                    type="number"
                    min={0}
                    max={400}
                    step="0.5"
                    placeholder="28"
                    value={foodProtein}
                    onChange={(e) => setFoodProtein(e.target.value)}
                    className="h-9 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              {showMacroInputs && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <Label htmlFor="food-carbs" className="text-xs text-muted-foreground">
                      Carbs (g, optional)
                    </Label>
                    <Input
                      id="food-carbs"
                      type="number"
                      min={0}
                      step="0.5"
                      placeholder="45"
                      value={foodCarbs}
                      onChange={(e) => setFoodCarbs(e.target.value)}
                      className="h-8 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="food-fat" className="text-xs text-muted-foreground">
                      Fat (g, optional)
                    </Label>
                    <Input
                      id="food-fat"
                      type="number"
                      min={0}
                      step="0.5"
                      placeholder="14"
                      value={foodFat}
                      onChange={(e) => setFoodFat(e.target.value)}
                      className="h-8 font-mono text-sm tabular-nums"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <button
                    type="button"
                    onClick={() => setShowMacroInputs((v) => !v)}
                    className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    {showMacroInputs ? "Hide carbs/fat" : "+ Carbs & fat (optional)"}
                  </button>
                  <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground">
                    <input
                      type="checkbox"
                      checked={saveAsQuick}
                      onChange={(e) => setSaveAsQuick(e.target.checked)}
                      className="accent-primary"
                    />
                    Save to Quick Foods
                  </label>
                </div>
                <Button type="submit" size="sm" className="h-9 px-4">
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Log Entry
                </Button>
              </div>
            </form>
          </section>

          {/* Today's Logged Foods */}
          <section className="rounded-[var(--radius)] border border-border bg-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <h3 className="font-heading text-sm font-semibold">
                Logged on {selectedDate === todayKey ? "Today" : selectedDate} ({log.foods.length})
              </h3>
              <span className="meta">
                {summary.intakeCalories} kcal · {summary.intakeProtein}g P
              </span>
            </div>

            {log.foods.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                No food logged for this date yet. Add a custom meal above or tap a Quick Food below.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {log.foods.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                          {MEAL_LABELS[item.meal]}
                        </span>
                        <p className="truncate text-sm font-medium">{item.name}</p>
                      </div>
                      {(item.carbs !== undefined || item.fat !== undefined) && (
                        <p className="meta mt-0.5">
                          {item.carbs !== undefined ? `C ${item.carbs}g` : ""}
                          {item.carbs !== undefined && item.fat !== undefined ? " · " : ""}
                          {item.fat !== undefined ? `F ${item.fat}g` : ""}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right font-mono text-xs tabular-nums">
                        <p className="font-semibold text-foreground">{item.calories} kcal</p>
                        <p className="text-emerald-700 dark:text-emerald-400">{item.protein}g P</p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => onRemoveFood(item.id)}
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* My Quick Foods (1-Tap Add) */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-base font-semibold">1-Tap Quick Foods</h3>
                <p className="text-xs text-muted-foreground">
                  Tap any staple to log immediately, or save your own staples above.
                </p>
              </div>
              <div className="flex items-center gap-1">
                {[0.5, 1, 1.5, 2].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => setQfMultiplier(mult)}
                    className={`rounded border px-2 py-0.5 font-mono text-xs tabular-nums ${
                      qfMultiplier === mult
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                    title="Serving multiplier"
                  >
                    {mult}×
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Filter quick foods..."
                value={qfSearch}
                onChange={(e) => setQfSearch(e.target.value)}
                className="h-8 flex-1 min-w-[160px] text-xs"
              />
              <button
                type="button"
                onClick={() => setQfFilter((v) => (v === "diet" ? "all" : "diet"))}
                className="rounded-[var(--radius)] border border-border px-2.5 py-1 text-xs font-medium hover:border-foreground"
              >
                {qfFilter === "diet" ? `${DIETARY_LABELS[profile.diet]} Only` : "Showing All Diets"}
              </button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 text-xs text-muted-foreground"
                onClick={() => {
                  onRestoreQuickFoods();
                  onNotify("Default protein staples restored.");
                }}
                title="Restore built-in staples"
              >
                <RotateCcw className="mr-1 h-3 w-3" /> Defaults
              </Button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {visibleQuickFoods.map((item) => (
                <div
                  key={item.id}
                  className="group flex items-center justify-between gap-2 rounded-[var(--radius)] border border-border bg-background p-2.5 hover:border-foreground/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handleTapQuickFood(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium">
                      <Plus className="mr-1 inline h-3.5 w-3.5 text-signal" />
                      {item.name}
                    </p>
                    <p className="meta truncate">
                      {item.servingLabel} · {Math.round(item.calories * qfMultiplier)} kcal ·{" "}
                      {(item.protein * qfMultiplier).toFixed(1)}g P
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveQuickFood(item.id)}
                    className="opacity-60 hover:opacity-100 text-muted-foreground hover:text-destructive p-1"
                    aria-label={`Delete quick food ${item.name}`}
                    title="Remove from Quick Foods"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT: Activity/Steps, Weight, Custom Trackers & Notes (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Steps & Extra Work */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-semibold flex items-center gap-2">
                  <Footprints className="h-4 w-4 text-signal" />
                  Steps, Exercise &amp; Extra Work
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {profile.burnMode === "fixed_pal"
                    ? `Your ${plan.targetCalories} kcal target already assumes ~${profile.baselineSteps.toLocaleString()} baseline steps.`
                    : `Sedentary base (1.2) + logged steps & workouts today.`}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="daily-steps" className="text-xs font-medium">
                  Daily Steps
                </Label>
                <span className="meta">
                  {log.steps !== undefined
                    ? summary.stepDelta === 0
                      ? "Matches baseline"
                      : `${summary.stepDelta > 0 ? "+" : ""}${summary.stepDelta.toLocaleString()} steps (${summary.stepDeltaKcal > 0 ? "+" : ""}${summary.stepDeltaKcal} kcal)`
                    : "Not logged"}
                </span>
              </div>
              <div className="flex gap-2">
                <Input
                  id="daily-steps"
                  type="number"
                  min={0}
                  max={60000}
                  step={250}
                  placeholder={`Baseline: ${profile.baselineSteps}`}
                  value={log.steps ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    onSetSteps(val === "" ? undefined : Math.max(0, Math.round(Number(val))));
                  }}
                  className="h-9 font-mono text-sm tabular-nums"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 text-xs shrink-0"
                  onClick={() => onSetSteps(profile.baselineSteps)}
                >
                  {Math.round(profile.baselineSteps / 1000)}k
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 text-xs shrink-0"
                  onClick={() => onSetSteps((log.steps ?? profile.baselineSteps) + 2000)}
                >
                  +2k
                </Button>
              </div>
            </div>

            {/* Quick Exercise / Extra Work Chips */}
            <div className="space-y-2 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-muted-foreground" />
                  Add Extra Exercise / Work
                </span>
                <button
                  type="button"
                  onClick={() => setShowCustomAct((v) => !v)}
                  className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  {showCustomAct ? "Close custom" : "+ Custom activity"}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ACTIVITY_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleQuickTemplateActivity(tpl)}
                    title={tpl.note}
                    className="rounded-full border border-border bg-background px-2.5 py-1 text-xs hover:border-foreground transition-colors"
                  >
                    + {tpl.name} ({tpl.defaultMinutes}m)
                  </button>
                ))}
              </div>

              {showCustomAct && (
                <form onSubmit={handleAddCustomActivity} className="mt-2 space-y-2 rounded-[var(--radius)] border border-border bg-muted/40 p-3">
                  <Input
                    placeholder="Activity (e.g., Swimming, Moving boxes)"
                    value={actName}
                    onChange={(e) => setActName(e.target.value)}
                    className="h-8 text-xs"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      type="number"
                      min={1}
                      placeholder="Min"
                      value={actMinutes}
                      onChange={(e) => setActMinutes(e.target.value)}
                      className="h-8 font-mono text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      placeholder="kcal (auto)"
                      value={actCustomKcal}
                      onChange={(e) => setActCustomKcal(e.target.value)}
                      className="h-8 font-mono text-xs"
                    />
                    <select
                      value={actKind}
                      onChange={(e) => setActKind(e.target.value as ActivityKind)}
                      className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                      aria-label="Activity category"
                    >
                      <option value="cardio">Cardio</option>
                      <option value="resistance">Weights</option>
                      <option value="manual">Manual</option>
                      <option value="custom">Other</option>
                    </select>
                  </div>
                  <Button type="submit" size="sm" className="h-8 w-full text-xs">
                    Log Activity
                  </Button>
                </form>
              )}

              {log.activities.length > 0 && (
                <ul className="space-y-1.5 pt-2">
                  {log.activities.map((a) => (
                    <li
                      key={a.id}
                      className="flex items-center justify-between rounded-[var(--radius)] border border-border bg-background px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-medium">{a.name}</span>
                        <span className="meta ml-2">
                          {a.minutes}m · ~{a.caloriesBurned} kcal
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveActivity(a.id)}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${a.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {profile.applyConstrainedCompensation && summary.loggedActivityKcal > 0 && (
                <p className="flex items-start gap-1.5 rounded-[var(--radius)] bg-muted/60 p-2.5 text-[11px] text-muted-foreground">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    Constrained energy offset active (~25% NEAT fatigue compensation applied to extra burn, keeping real TDEE realistic).
                  </span>
                </p>
              )}
            </div>
          </section>

          {/* Morning Weight & Day Reflection */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold flex items-center gap-2">
                <Scale className="h-4 w-4 text-signal" />
                Weight &amp; Day Check-In
              </h2>
              {rollingWeight7d !== null && (
                <span className="meta">
                  7d avg: {formatWeightValue(rollingWeight7d, profile.unitWeight, 1)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 space-y-1">
                <Label htmlFor="daily-weight" className="text-xs text-muted-foreground">
                  Morning Weight ({profile.unitWeight})
                </Label>
                <Input
                  id="daily-weight"
                  type="number"
                  step="0.1"
                  min={25}
                  max={350}
                  placeholder={formatWeightValue(profile.weightKg, profile.unitWeight, 1)}
                  value={displayWeightValue}
                  onFocus={(e) => {
                    setEditingWeightDate(selectedDate);
                    setWeightInput(e.target.value);
                  }}
                  onChange={(e) => setWeightInput(e.target.value)}
                  onBlur={(e) => commitWeight(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitWeight((e.target as HTMLInputElement).value);
                    }
                  }}
                  className="h-9 font-mono text-sm tabular-nums"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 self-end text-xs"
                onClick={() => commitWeight(displayWeightValue)}
              >
                Save
              </Button>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">How did today go?</Label>
              <div className="flex flex-wrap gap-1.5">
                {TAG_LABELS.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() =>
                      onSetMeta({
                        adherenceTag: log.adherenceTag === tag.id ? undefined : tag.id,
                      })
                    }
                    className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                      log.adherenceTag === tag.id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tag.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="daily-notes" className="text-xs text-muted-foreground">
                Daily Notes (hunger, energy, workout PRs)
              </Label>
              <Textarea
                id="daily-notes"
                rows={2}
                placeholder="Optional note for this day..."
                value={log.notes ?? ""}
                onChange={(e) => onSetMeta({ notes: e.target.value })}
                className="text-xs"
              />
            </div>
          </section>

          {/* Custom User-Defined Daily Trackers */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-signal" />
                Custom Daily Trackers
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setShowFieldBuilder((v) => !v)}
              >
                <Plus className="mr-1 h-3 w-3" /> Add Field
              </Button>
            </div>

            {showFieldBuilder && (
              <form
                onSubmit={handleCreateCustomField}
                className="space-y-2.5 rounded-[var(--radius)] border border-border bg-muted/40 p-3"
              >
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Field name (e.g. Fiber, Waist)"
                    value={newFieldLabel}
                    onChange={(e) => setNewFieldLabel(e.target.value)}
                    className="h-8 text-xs"
                    required
                  />
                  <select
                    value={newFieldType}
                    onChange={(e) => setNewFieldType(e.target.value as "number" | "boolean")}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                    aria-label="Custom field type"
                  >
                    <option value="number">Number + Unit</option>
                    <option value="boolean">Yes / No Check</option>
                  </select>
                </div>
                {newFieldType === "number" && (
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      placeholder="Unit (g, L, cm, hrs)"
                      value={newFieldUnit}
                      onChange={(e) => setNewFieldUnit(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <Input
                      type="number"
                      step="any"
                      placeholder="Daily target (opt.)"
                      value={newFieldTarget}
                      onChange={(e) => setNewFieldTarget(e.target.value)}
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                )}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setShowFieldBuilder(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" className="h-7 text-xs">
                    Save Tracker
                  </Button>
                </div>
              </form>
            )}

            {customFields.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No custom daily trackers yet. Add water, sleep, fiber, waist, or supplement checks.
              </p>
            ) : (
              <ul className="space-y-2">
                {customFields.map((field) => {
                  const rawVal = log.customValues?.[field.id];
                  return (
                    <li
                      key={field.id}
                      className="flex items-center justify-between gap-3 rounded-[var(--radius)] border border-border bg-background px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {field.label}
                          {field.unit ? <span className="meta ml-1">({field.unit})</span> : null}
                        </p>
                        {field.target !== undefined && (
                          <p className="meta">
                            Target: {field.target} {field.unit ?? ""}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {field.type === "boolean" ? (
                          <Switch
                            checked={Boolean(rawVal)}
                            onCheckedChange={(checked) => onSetCustomFieldValue(field.id, checked)}
                            aria-label={field.label}
                          />
                        ) : (
                          <Input
                            type="number"
                            step="any"
                            placeholder="0"
                            value={typeof rawVal === "number" ? rawVal : ""}
                            onChange={(e) => {
                              const v = e.target.value;
                              onSetCustomFieldValue(field.id, v === "" ? undefined : Number(v));
                            }}
                            className="h-8 w-20 text-right font-mono text-xs tabular-nums"
                            aria-label={field.label}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveCustomField(field.id)}
                          className="text-muted-foreground hover:text-destructive p-1"
                          aria-label={`Delete ${field.label} tracker`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
