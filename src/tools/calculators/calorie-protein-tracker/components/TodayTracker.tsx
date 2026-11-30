"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  Footprints,
  Scale,
  Settings2,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  ACTIVITY_TEMPLATES,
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
  MotivationSummary,
  QuickFoodItem,
  ReminderSettings,
  ReminderSlotId,
  UserProfile,
} from "../types";
import { FoodLogSheet } from "./FoodLogSheet";
import { InstallAndRemindersCard } from "./InstallAndRemindersCard";

interface TodayTrackerProps {
  profile: UserProfile;
  plan: MetabolicPlan;
  todayKey: string;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  logsMap: Record<string, DailyLog>;
  log: DailyLog;
  summary: DailySummary;
  motivation: MotivationSummary;
  rollingWeight7d: number | null;
  quickFoods: QuickFoodItem[];
  customFields: CustomFieldDef[];
  canNativeInstall: boolean;
  isStandalone: boolean;
  isIos: boolean;
  installPromptDismissed?: boolean;
  reminders: ReminderSettings;
  notificationPermission: NotificationPermission | "unsupported";
  onTriggerInstall: () => Promise<"accepted" | "dismissed" | "manual">;
  onDismissInstall: () => void;
  onRequestNotifications: () => Promise<NotificationPermission | "unsupported">;
  onSendTestNotification: () => Promise<boolean>;
  onUpdateReminders: (patch: Partial<ReminderSettings>) => void;
  onToggleSlot: (id: ReminderSlotId) => void;
  onUpdateSlotTime: (id: ReminderSlotId, time: string) => void;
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
  onAddCustomField: (field: Omit<CustomFieldDef, "id">) => void;
  onRemoveCustomField: (id: string) => void;
  onNotify: (msg: string) => void;
  onOpenPlanner: () => void;
}

const MEAL_ORDER: MealSlot[] = ["breakfast", "lunch", "dinner", "snack", "custom"];
const MEAL_LABELS: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snacks",
  custom: "Other",
};

const TAG_LABELS: { id: AdherenceTag; label: string }[] = [
  { id: "on_track", label: "On track" },
  { id: "hungry", label: "Hungry" },
  { id: "social", label: "Social meal" },
  { id: "high_activity", label: "High steps" },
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
  motivation,
  rollingWeight7d,
  quickFoods,
  customFields,
  canNativeInstall,
  isStandalone,
  isIos,
  installPromptDismissed,
  reminders,
  notificationPermission,
  onTriggerInstall,
  onDismissInstall,
  onRequestNotifications,
  onSendTestNotification,
  onUpdateReminders,
  onToggleSlot,
  onUpdateSlotTime,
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
  onAddCustomField,
  onRemoveCustomField,
  onNotify,
  onOpenPlanner,
}: TodayTrackerProps) {
  // Progressive disclosure panels (collapsed on mobile by default to eliminate clutter!)
  const [activityOpen, setActivityOpen] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [showCustomAct, setShowCustomAct] = useState(false);
  const [showFieldBuilder, setShowFieldBuilder] = useState(false);

  // Activity form
  const [actName, setActName] = useState("");
  const [actMinutes, setActMinutes] = useState("30");
  const [actKind, setActKind] = useState<ActivityKind>("cardio");
  const [actCustomKcal, setActCustomKcal] = useState("");

  // Weight draft
  const [weightInput, setWeightInput] = useState("");
  const [editingWeightDate, setEditingWeightDate] = useState<string | null>(null);

  // Custom tracker builder
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldType, setNewFieldType] = useState<"number" | "boolean">("number");
  const [newFieldUnit, setNewFieldUnit] = useState("");
  const [newFieldTarget, setNewFieldTarget] = useState("");

  const yesterdayHasFoods = (logsMap[shiftDateKey(selectedDate, -1)]?.foods?.length ?? 0) > 0;

  const groupedFoods = useMemo(() => {
    const map = new Map<MealSlot, FoodEntry[]>();
    for (const slot of MEAL_ORDER) map.set(slot, []);
    for (const food of log.foods) {
      const list = map.get(food.meal) ?? map.get("custom")!;
      list.push(food);
    }
    return MEAL_ORDER.map((slot) => {
      const items = map.get(slot) ?? [];
      const kcal = items.reduce((s, f) => s + f.calories, 0);
      const protein = Number(items.reduce((s, f) => s + f.protein, 0).toFixed(1));
      return { slot, items, kcal, protein };
    }).filter((g) => g.items.length > 0);
  }, [log.foods]);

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
    onNotify(`Saved weight: ${num.toFixed(1)} ${profile.unitWeight}.`);
  };

  const handleQuickTemplateActivity = (tpl: (typeof ACTIVITY_TEMPLATES)[number]) => {
    const kcal = estimateActivityCalories(tpl.met, profile.weightKg, tpl.defaultMinutes);
    onAddActivity({
      name: tpl.name,
      minutes: tpl.defaultMinutes,
      caloriesBurned: kcal,
      kind: tpl.kind,
    });
    onNotify(`Logged ${tpl.name} (${tpl.defaultMinutes}m ≈ ${kcal} kcal).`);
  };

  const handleAddCustomActivity = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Number(actMinutes) || 30);
    const defaultKcal = estimateActivityCalories(4.5, profile.weightKg, mins);
    const kcal = actCustomKcal !== "" ? Math.max(0, Math.round(Number(actCustomKcal))) : defaultKcal;
    const name = actName.trim() || "Custom Exercise";
    onAddActivity({ name, minutes: mins, caloriesBurned: kcal, kind: actKind });
    setActName("");
    setActCustomKcal("");
    setShowCustomAct(false);
    onNotify(`Logged "${name}" (${mins}m · ${kcal} kcal).`);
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
    onNotify(`Added tracker "${label}".`);
  };

  const isOverCalories = summary.caloriesRemaining < -50;
  const calorieBarWidth = Math.min(
    100,
    Math.round((summary.intakeCalories / Math.max(1, summary.targetCaloriesForDay)) * 100),
  );
  const proteinBarWidth = Math.min(
    100,
    Math.round((summary.intakeProtein / Math.max(1, plan.proteinGrams)) * 100),
  );
  const rdaPercentOfBar =
    plan.proteinGrams > 0 ? Math.min(95, Math.round((plan.rdaMinimumGrams / plan.proteinGrams) * 100)) : 45;

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      {/* Compact Date + Streak Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-1 min-w-0">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9 shrink-0"
            onClick={() => onSelectDate(shiftDateKey(selectedDate, -1))}
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="relative flex items-center min-w-0">
            <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              type="date"
              value={selectedDate}
              max={shiftDateKey(todayKey, 7)}
              onChange={(e) => e.target.value && onSelectDate(e.target.value)}
              className="h-9 w-[132px] sm:w-[144px] pl-8 font-mono text-xs tabular-nums bg-card"
              aria-label="Select date"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9 shrink-0"
            onClick={() => onSelectDate(shiftDateKey(selectedDate, 1))}
            disabled={selectedDate >= todayKey}
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          {selectedDate !== todayKey && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-9 text-xs px-2.5"
              onClick={() => onSelectDate(todayKey)}
            >
              Today
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 font-mono text-xs font-semibold tabular-nums"
            title={`${motivation.weeklyLoggedDays}/7 days logged this week`}
          >
            <Flame className="h-3.5 w-3.5 text-signal" />
            {motivation.loggingStreak}d
          </span>
        </div>
      </div>

      {/* Hero Daily Budget Card (Mobile-first focal point) */}
      <section className="rounded-[var(--radius)] border border-border bg-card p-3.5 sm:p-5 space-y-4 min-w-0">
        <div className="grid gap-4 sm:grid-cols-2 min-w-0">
          {/* Calories */}
          <div className="space-y-2 min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="meta uppercase">Calories</p>
                <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-tight mt-0.5">
                  {summary.caloriesRemaining >= 0
                    ? summary.caloriesRemaining.toLocaleString()
                    : `+${Math.abs(summary.caloriesRemaining).toLocaleString()}`}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    {summary.caloriesRemaining >= 0 ? "kcal left" : "kcal over"}
                  </span>
                </p>
              </div>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {summary.intakeCalories.toLocaleString()} / {summary.targetCaloriesForDay.toLocaleString()}
              </span>
            </div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={calorieBarWidth}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Daily calorie progress"
            >
              <div
                className={`h-full transition-all duration-300 ${isOverCalories ? "bg-signal" : "bg-primary"}`}
                style={{ width: `${calorieBarWidth}%` }}
              />
            </div>
          </div>

          {/* Protein */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="meta uppercase">Protein</p>
                <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-tight mt-0.5">
                  {summary.intakeProtein}
                  <span className="text-sm font-normal text-muted-foreground">
                    {" "}
                    / {plan.proteinGrams}g
                  </span>
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
                  summary.hitOptimalProtein
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    : summary.hitRdaFloor
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {summary.hitOptimalProtein ? (
                  <>
                    <Check className="h-3 w-3" /> Optimal
                  </>
                ) : summary.hitRdaFloor ? (
                  "Past 0.8 RDA"
                ) : (
                  `${Math.max(0, Math.round(summary.proteinRemaining))}g left`
                )}
              </span>
            </div>
            <div className="relative">
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={proteinBarWidth}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Daily protein progress"
              >
                <div
                  className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
                  style={{ width: `${proteinBarWidth}%` }}
                />
              </div>
              <div
                className="absolute -top-0.5 bottom-0 w-0.5 bg-signal"
                style={{ left: `${rdaPercentOfBar}%` }}
                title={`0.8 g/kg RDA floor: ${plan.rdaMinimumGrams}g`}
              />
            </div>
          </div>
        </div>

        {/* Motivational Coaching Nudge + Quick Tappable Stats */}
        <div className="border-t border-border pt-3 space-y-2.5">
          <p
            className={`text-xs leading-relaxed ${
              motivation.tone === "good"
                ? "text-emerald-700 dark:text-emerald-400 font-medium"
                : motivation.tone === "action"
                  ? "text-foreground font-medium"
                  : "text-muted-foreground"
            }`}
          >
            {motivation.nudge}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums min-w-0">
              <button
                type="button"
                onClick={() => setActivityOpen((v) => !v)}
                className="rounded-full border border-border bg-background px-2.5 py-1 hover:border-foreground/50 transition-colors"
              >
                Steps: {log.steps !== undefined ? log.steps.toLocaleString() : `~${profile.baselineSteps.toLocaleString()}`}
                {summary.loggedActivityMinutes > 0 ? ` · ${summary.loggedActivityMinutes}m` : ""}
              </button>
              <button
                type="button"
                onClick={() => setCheckInOpen((v) => !v)}
                className="rounded-full border border-border bg-background px-2.5 py-1 hover:border-foreground/50 transition-colors"
              >
                Wt: {log.weightKg !== undefined ? formatWeightValue(log.weightKg, profile.unitWeight, 1) : "--"}
              </button>
              <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
                TDEE: {summary.estimatedRealBurnToday}
              </span>
              <span
                className={`rounded-full px-2.5 py-1 ${
                  summary.netBalanceVsRealBurn <= 0
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                }`}
                title="Intake minus Today's Estimated TDEE"
              >
                {summary.netBalanceVsRealBurn <= 0
                  ? `Deficit: ${summary.netBalanceVsRealBurn}`
                  : `Surplus: +${summary.netBalanceVsRealBurn}`}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenPlanner}
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground shrink-0"
            >
              Edit plan
            </button>
          </div>
        </div>
      </section>

      {/* Dismissible PWA Install & Reminders Prompt */}
      <InstallAndRemindersCard
        mode="banner"
        canNativeInstall={canNativeInstall}
        isStandalone={isStandalone}
        isIos={isIos}
        installPromptDismissed={installPromptDismissed}
        reminders={reminders}
        notificationPermission={notificationPermission}
        onTriggerInstall={onTriggerInstall}
        onDismissInstall={onDismissInstall}
        onRequestNotifications={onRequestNotifications}
        onSendTestNotification={onSendTestNotification}
        onUpdateReminders={onUpdateReminders}
        onToggleSlot={onToggleSlot}
        onUpdateSlotTime={onUpdateSlotTime}
        onNotify={onNotify}
      />

      {/* Main 2-Column Responsive Layout (Single stacked column on mobile, 7/5 on desktop) */}
      <div className="grid gap-5 lg:grid-cols-12 items-start min-w-0">
        {/* PRIMARY: Food Search + Today's Meals (7 cols on lg) */}
        <div className="lg:col-span-7 space-y-4 min-w-0">
          <FoodLogSheet
            diet={profile.diet}
            quickFoods={quickFoods}
            onLogFood={onAddFood}
            onSaveQuickFood={onAddQuickFood}
            onNotify={onNotify}
          />

          {/* Logged Meals List */}
          <section className="rounded-[var(--radius)] border border-border bg-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="font-heading text-sm font-semibold">
                {selectedDate === todayKey ? "Today's Meals" : `Meals · ${selectedDate}`} ({log.foods.length})
              </h2>
              {yesterdayHasFoods && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs px-2"
                  onClick={() => {
                    const n = onCopyYesterday();
                    if (n > 0) onNotify(`Copied ${n} item(s) from yesterday.`);
                  }}
                >
                  <Copy className="mr-1 h-3 w-3" /> Copy Yesterday
                </Button>
              )}
            </div>

            {groupedFoods.length === 0 ? (
              <div className="p-6 text-center text-xs sm:text-sm text-muted-foreground">
                Nothing logged yet. Search a food above, tap a 1-tap staple, or press <strong>+ Custom</strong>.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {groupedFoods.map((group) => (
                  <div key={group.slot}>
                    <div className="flex items-center justify-between bg-muted/35 px-4 py-1.5 text-[11px] font-medium text-muted-foreground">
                      <span className="uppercase tracking-wider">{MEAL_LABELS[group.slot]}</span>
                      <span className="font-mono tabular-nums">
                        {group.kcal} kcal · {group.protein}g P
                      </span>
                    </div>
                    <ul className="divide-y divide-border/70">
                      {group.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 px-4 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{item.name}</p>
                            {(item.carbs !== undefined || item.fat !== undefined) && (
                              <p className="meta">
                                {item.carbs !== undefined ? `C ${item.carbs}g` : ""}
                                {item.carbs !== undefined && item.fat !== undefined ? " · " : ""}
                                {item.fat !== undefined ? `F ${item.fat}g` : ""}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <div className="text-right font-mono text-xs tabular-nums">
                              <span className="font-semibold block">{item.calories} kcal</span>
                              <span className="text-emerald-700 dark:text-emerald-400">
                                {item.protein}g P
                              </span>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-10 w-10 text-muted-foreground hover:text-destructive"
                              onClick={() => onRemoveFood(item.id)}
                              aria-label={`Remove ${item.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* SECONDARY: Collapsible Daily Check-Ins (5 cols on lg, clean accordions on mobile) */}
        <div className="lg:col-span-5 space-y-3 min-w-0">
          {/* 1. Steps & Workouts Accordion */}
          <section className="rounded-[var(--radius)] border border-border bg-card overflow-hidden">
            <button
              type="button"
              onClick={() => setActivityOpen((v) => !v)}
              aria-expanded={activityOpen}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-muted/40 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Footprints className="h-4 w-4 text-signal shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Steps &amp; Workouts</p>
                  <p className="meta truncate">
                    {log.steps !== undefined ? `${log.steps.toLocaleString()} steps` : `Target ~${profile.baselineSteps.toLocaleString()}`}
                    {summary.loggedActivityMinutes > 0
                      ? ` · ${summary.loggedActivityMinutes}m workout`
                      : ""}
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${
                  activityOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {activityOpen && (
              <div className="border-t border-border p-4 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="today-steps" className="text-xs font-medium">
                      Daily Steps
                    </Label>
                    <span className="meta">
                      {log.steps !== undefined
                        ? summary.stepDelta === 0
                          ? "Matches baseline"
                          : `${summary.stepDelta > 0 ? "+" : ""}${summary.stepDelta.toLocaleString()} (${summary.stepDeltaKcal > 0 ? "+" : ""}${summary.stepDeltaKcal} kcal)`
                        : `Baseline ${profile.baselineSteps.toLocaleString()}`}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      id="today-steps"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={250}
                      placeholder={String(profile.baselineSteps)}
                      value={log.steps ?? ""}
                      onChange={(e) =>
                        onSetSteps(
                          e.target.value === "" ? undefined : Math.max(0, Math.round(Number(e.target.value))),
                        )
                      }
                      className="h-10 font-mono text-sm tabular-nums"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 text-xs px-3"
                      onClick={() => onSetSteps(profile.baselineSteps)}
                    >
                      {Math.round(profile.baselineSteps / 1000)}k
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 text-xs px-3"
                      onClick={() => onSetSteps((log.steps ?? profile.baselineSteps) + 2000)}
                    >
                      +2k
                    </Button>
                  </div>
                </div>

                <div className="space-y-2 border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium flex items-center gap-1.5">
                      <Activity className="h-3.5 w-3.5 text-muted-foreground" /> Extra Exercise / Work
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCustomAct((v) => !v)}
                      className="text-xs text-muted-foreground underline underline-offset-4"
                    >
                      {showCustomAct ? "Close" : "+ Custom"}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {ACTIVITY_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleQuickTemplateActivity(tpl)}
                        className="rounded-full border border-border bg-background px-2.5 py-1.5 text-xs hover:border-foreground"
                      >
                        + {tpl.name} ({tpl.defaultMinutes}m)
                      </button>
                    ))}
                  </div>

                  {showCustomAct && (
                    <form
                      onSubmit={handleAddCustomActivity}
                      className="space-y-2 rounded-[var(--radius)] border border-border bg-muted/40 p-3"
                    >
                      <Input
                        placeholder="Activity name"
                        value={actName}
                        onChange={(e) => setActName(e.target.value)}
                        className="h-9 text-xs"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          placeholder="Min"
                          value={actMinutes}
                          onChange={(e) => setActMinutes(e.target.value)}
                          className="h-9 font-mono text-xs"
                        />
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          placeholder="kcal (auto)"
                          value={actCustomKcal}
                          onChange={(e) => setActCustomKcal(e.target.value)}
                          className="h-9 font-mono text-xs"
                        />
                        <select
                          value={actKind}
                          onChange={(e) => setActKind(e.target.value as ActivityKind)}
                          className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                          aria-label="Activity kind"
                        >
                          <option value="cardio">Cardio</option>
                          <option value="resistance">Weights</option>
                          <option value="manual">Manual</option>
                          <option value="custom">Other</option>
                        </select>
                      </div>
                      <Button type="submit" size="sm" className="h-9 w-full text-xs">
                        Add Activity
                      </Button>
                    </form>
                  )}

                  {log.activities.length > 0 && (
                    <ul className="space-y-1.5 pt-1">
                      {log.activities.map((a) => (
                        <li
                          key={a.id}
                          className="flex items-center justify-between rounded-[var(--radius)] border border-border bg-background px-3 py-2 text-xs"
                        >
                          <span>
                            <strong>{a.name}</strong>{" "}
                            <span className="meta">
                              {a.minutes}m · ~{a.caloriesBurned} kcal
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveActivity(a.id)}
                            className="p-1 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove ${a.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* 2. Morning Weight, Mood & Custom Trackers Accordion */}
          <section className="rounded-[var(--radius)] border border-border bg-card overflow-hidden">
            <button
              type="button"
              onClick={() => setCheckInOpen((v) => !v)}
              aria-expanded={checkInOpen}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-muted/40 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Scale className="h-4 w-4 text-signal shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Weight &amp; Custom Trackers</p>
                  <p className="meta truncate">
                    {log.weightKg !== undefined
                      ? formatWeightValue(log.weightKg, profile.unitWeight, 1)
                      : "No weigh-in"}
                    {rollingWeight7d !== null
                      ? ` · 7d avg ${formatWeightValue(rollingWeight7d, profile.unitWeight, 1)}`
                      : ""}
                    {customFields.length > 0 ? ` · ${customFields.length} custom` : ""}
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${
                  checkInOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {checkInOpen && (
              <div className="border-t border-border p-4 space-y-4">
                <div className="flex items-end gap-2">
                  <div className="flex-1 space-y-1">
                    <Label htmlFor="today-weight" className="text-xs text-muted-foreground">
                      Morning Weight ({profile.unitWeight})
                    </Label>
                    <Input
                      id="today-weight"
                      type="number"
                      inputMode="decimal"
                      step="0.1"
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
                      className="h-10 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 text-xs px-4"
                    onClick={() => commitWeight(displayWeightValue)}
                  >
                    Save
                  </Button>
                </div>

                {/* Custom Daily Trackers */}
                <div className="space-y-2 border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium flex items-center gap-1.5">
                      <Settings2 className="h-3.5 w-3.5 text-muted-foreground" /> Custom Trackers
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowFieldBuilder((v) => !v)}
                      className="text-xs text-muted-foreground underline underline-offset-4"
                    >
                      {showFieldBuilder ? "Cancel" : "+ Add Field"}
                    </button>
                  </div>

                  {showFieldBuilder && (
                    <form
                      onSubmit={handleCreateCustomField}
                      className="space-y-2 rounded-[var(--radius)] border border-border bg-muted/40 p-3"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          placeholder="Name (e.g. Fiber, Waist)"
                          value={newFieldLabel}
                          onChange={(e) => setNewFieldLabel(e.target.value)}
                          className="h-9 text-xs"
                          required
                        />
                        <select
                          value={newFieldType}
                          onChange={(e) => setNewFieldType(e.target.value as "number" | "boolean")}
                          className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                          aria-label="Custom field type"
                        >
                          <option value="number">Number + Unit</option>
                          <option value="boolean">Yes / No</option>
                        </select>
                      </div>
                      {newFieldType === "number" && (
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            placeholder="Unit (L, hrs, g, cm)"
                            value={newFieldUnit}
                            onChange={(e) => setNewFieldUnit(e.target.value)}
                            className="h-9 text-xs"
                          />
                          <Input
                            type="number"
                            step="any"
                            placeholder="Target (opt.)"
                            value={newFieldTarget}
                            onChange={(e) => setNewFieldTarget(e.target.value)}
                            className="h-9 font-mono text-xs"
                          />
                        </div>
                      )}
                      <Button type="submit" size="sm" className="h-9 w-full text-xs">
                        Save Custom Tracker
                      </Button>
                    </form>
                  )}

                  {customFields.map((field) => {
                    const rawVal = log.customValues?.[field.id];
                    return (
                      <div
                        key={field.id}
                        className="flex items-center justify-between gap-2 rounded-[var(--radius)] border border-border bg-background px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            {field.label}
                            {field.unit ? <span className="meta ml-1">({field.unit})</span> : null}
                          </p>
                          {field.target !== undefined && (
                            <p className="meta">Target: {field.target}</p>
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
                              inputMode="decimal"
                              step="any"
                              placeholder="0"
                              value={typeof rawVal === "number" ? rawVal : ""}
                              onChange={(e) =>
                                onSetCustomFieldValue(
                                  field.id,
                                  e.target.value === "" ? undefined : Number(e.target.value),
                                )
                              }
                              className="h-9 w-20 text-right font-mono text-xs tabular-nums"
                              aria-label={field.label}
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveCustomField(field.id)}
                            className="p-1 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove ${field.label}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tags & Notes */}
                <div className="space-y-2 border-t border-border pt-3">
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
                        className={`rounded-full border px-2.5 py-1 text-xs ${
                          log.adherenceTag === tag.id
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-muted-foreground"
                        }`}
                      >
                        {tag.label}
                      </button>
                    ))}
                  </div>
                  <Textarea
                    rows={2}
                    placeholder="Optional daily note (hunger, energy, PRs)..."
                    value={log.notes ?? ""}
                    onChange={(e) => onSetMeta({ notes: e.target.value })}
                    className="text-xs"
                  />
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
