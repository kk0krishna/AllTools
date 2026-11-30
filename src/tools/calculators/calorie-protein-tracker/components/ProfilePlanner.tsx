"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardList, Flame, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  ACTIVITY_FACTORS,
  cmToInches,
  DIETARY_LABELS,
  formatWeightValue,
  inchesToCm,
  kgToLbs,
  lbsToKg,
  PROTEIN_GOAL_RANGES,
  recommendPalFromRoutine,
  REFERENCE_PRESETS,
} from "../engine";
import type {
  ActivityPresetId,
  BodyTypeHint,
  BurnTrackingMode,
  DietaryPreference,
  GoalMode,
  MetabolicPlan,
  ProteinBasis,
  ReminderSettings,
  ReminderSlotId,
  UserProfile,
} from "../types";
import { InstallAndRemindersCard } from "./InstallAndRemindersCard";
import { CloudSyncCard, type CloudSyncProps } from "./CloudSyncCard";

interface ProfilePlannerProps {
  profiles: UserProfile[];
  activeProfile: UserProfile;
  plan: MetabolicPlan;
  canNativeInstall: boolean;
  isStandalone: boolean;
  isIos: boolean;
  reminders: ReminderSettings;
  notificationPermission: NotificationPermission | "unsupported";
  cloudSync: CloudSyncProps;
  onTriggerInstall: () => Promise<"accepted" | "dismissed" | "manual">;
  onRequestNotifications: () => Promise<NotificationPermission | "unsupported">;
  onSendTestNotification: () => Promise<boolean>;
  onUpdateReminders: (patch: Partial<ReminderSettings>) => void;
  onToggleSlot: (id: ReminderSlotId) => void;
  onUpdateSlotTime: (id: ReminderSlotId, time: string) => void;
  onReopenOnboarding: () => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onSwitchProfile: (id: string) => void;
  onCreateProfile: (name: string, patch?: Partial<UserProfile>) => void;
  onDeleteProfile: (id: string) => void;
  onNotify: (msg: string) => void;
  onDoneToToday: () => void;
}

export function ProfilePlanner({
  profiles,
  activeProfile,
  plan,
  canNativeInstall,
  isStandalone,
  isIos,
  reminders,
  notificationPermission,
  cloudSync,
  onTriggerInstall,
  onRequestNotifications,
  onSendTestNotification,
  onUpdateReminders,
  onToggleSlot,
  onUpdateSlotTime,
  onReopenOnboarding,
  onUpdateProfile,
  onSwitchProfile,
  onCreateProfile,
  onDeleteProfile,
  onNotify,
  onDoneToToday,
}: ProfilePlannerProps) {
  const [setupMode, setSetupMode] = useState<"questionnaire" | "direct">("questionnaire");
  const [newProfName, setNewProfName] = useState("");
  const [showNewProfile, setShowNewProfile] = useState(false);

  // Questionnaire helper state for recommending PAL cleanly
  const [manualJob, setManualJob] = useState(false);

  const palRecommendation = recommendPalFromRoutine(
    activeProfile.baselineSteps,
    activeProfile.plannedWorkoutDaysPerWeek,
    activeProfile.plannedWorkoutMinutes,
    manualJob,
  );

  const handleGoalChange = (goal: GoalMode) => {
    const defaultDeltas: Record<GoalMode, number> = {
      cut: -400,
      recomp: -150,
      maintain: 0,
      bulk: 300,
      custom: activeProfile.calorieDelta,
    };
    const recProtein = PROTEIN_GOAL_RANGES[goal].recommended;
    onUpdateProfile({
      goal,
      calorieDelta: defaultDeltas[goal],
      proteinGPerKg: recProtein,
      customProteinGrams: undefined,
      customCalorieTarget: goal === "custom" ? plan.targetCalories : undefined,
    });
  };

  const handleActivityPreset = (id: ActivityPresetId) => {
    if (id === "custom") {
      onUpdateProfile({ activityPreset: "custom" });
      return;
    }
    const spec = ACTIVITY_FACTORS[id];
    onUpdateProfile({
      activityPreset: id,
      customPal: spec.multiplier,
      baselineSteps: spec.defaultSteps,
    });
  };

  const weightDisplay =
    activeProfile.unitWeight === "kg"
      ? activeProfile.weightKg
      : Number(kgToLbs(activeProfile.weightKg).toFixed(1));

  const targetWeightDisplay =
    activeProfile.targetWeightKg !== undefined
      ? activeProfile.unitWeight === "kg"
        ? activeProfile.targetWeightKg
        : Number(kgToLbs(activeProfile.targetWeightKg).toFixed(1))
      : "";

  const heightTotalIn = Math.round(cmToInches(activeProfile.heightCm));
  const heightFeet = Math.floor(heightTotalIn / 12);
  const heightInchesRem = heightTotalIn % 12;

  return (
    <div className="space-y-6 min-w-0">
      {/* Top Profile & Presets Strip */}
      <section className="rounded-[var(--radius)] border border-border bg-card p-3.5 sm:p-5 space-y-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <Label htmlFor="active-profile-select" className="meta uppercase shrink-0">
              Profile
            </Label>
            <select
              id="active-profile-select"
              value={activeProfile.id}
              onChange={(e) => onSwitchProfile(e.target.value)}
              className="h-8 max-w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-sm font-medium"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => setShowNewProfile((v) => !v)}
            >
              <Plus className="mr-1 h-3.5 w-3.5" /> New
            </Button>
            {profiles.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                onClick={() => {
                  if (window.confirm(`Delete profile "${activeProfile.name}" and its logs?`)) {
                    onDeleteProfile(activeProfile.id);
                  }
                }}
                aria-label="Delete active profile"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>

          <div className="flex items-center gap-1 rounded-full border border-border p-0.5">
            <button
              type="button"
              onClick={() => setSetupMode("questionnaire")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                setupMode === "questionnaire"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              8-Question Setup
            </button>
            <button
              type="button"
              onClick={() => setSetupMode("direct")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                setupMode === "direct"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Direct Parameters
            </button>
          </div>
        </div>

        {showNewProfile && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newProfName.trim()) return;
              onCreateProfile(newProfName.trim());
              setNewProfName("");
              setShowNewProfile(false);
              onNotify("Created new profile.");
            }}
            className="flex flex-wrap items-center gap-2 border-t border-border pt-3"
          >
            <Input
              placeholder="Profile name (e.g., Cut Phase, Partner)"
              value={newProfName}
              onChange={(e) => setNewProfName(e.target.value)}
              className="h-8 max-w-xs text-sm"
              required
            />
            <Button type="submit" size="sm" className="h-8 text-xs">
              Create Profile
            </Button>
          </form>
        )}

        {/* Worked Reference Presets */}
        <div className="border-t border-border pt-3 min-w-0">
          <p className="meta mb-2">Load Reference Example into Active Profile:</p>
          <div className="flex flex-wrap gap-2 min-w-0">
            {REFERENCE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                title={preset.summary}
                onClick={() => {
                  onUpdateProfile(preset.patch);
                  onNotify(`Loaded "${preset.label}".`);
                }}
                className="w-full sm:w-auto min-w-0 whitespace-normal break-words rounded-[var(--radius)] border border-border bg-background px-3 py-2 text-left text-xs hover:border-foreground transition-colors"
              >
                <span className="font-medium block">{preset.label}</span>
                <span className="meta text-[11px] block mt-0.5">{preset.summary}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12 items-start min-w-0">
        {/* LEFT: Questionnaire / Parameters (7 cols) */}
        <div className="lg:col-span-7 space-y-5 min-w-0">
          {/* Q1 & Q2: Body Metrics */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-4 sm:p-5 space-y-4 min-w-0">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-signal" />
                {setupMode === "questionnaire" ? "1–3. Body Profile & Composition" : "Anthropometrics"}
              </h2>
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile({
                      unitWeight: activeProfile.unitWeight === "kg" ? "lbs" : "kg",
                    })
                  }
                  className="rounded border border-border px-2 py-0.5 font-mono text-xs hover:border-foreground"
                >
                  {activeProfile.unitWeight}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile({
                      unitHeight: activeProfile.unitHeight === "cm" ? "in" : "cm",
                    })
                  }
                  className="rounded border border-border px-2 py-0.5 font-mono text-xs hover:border-foreground"
                >
                  {activeProfile.unitHeight === "cm" ? "cm" : "ft/in"}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Biological Sex (BMR constant)</Label>
                <div className="grid grid-cols-2 rounded-[var(--radius)] border border-border bg-muted p-0.5">
                  {(["female", "male"] as const).map((sex) => (
                    <button
                      key={sex}
                      type="button"
                      onClick={() => onUpdateProfile({ sex })}
                      className={`rounded-[calc(var(--radius)-2px)] py-1.5 text-xs font-medium capitalize transition-colors ${
                        activeProfile.sex === sex
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {sex} ({sex === "male" ? "+5" : "−161"})
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-age" className="text-xs text-muted-foreground">
                  Age (years)
                </Label>
                <Input
                  id="prof-age"
                  type="number"
                  min={14}
                  max={100}
                  value={activeProfile.age}
                  onChange={(e) => onUpdateProfile({ age: Number(e.target.value) || 25 })}
                  className="h-9 font-mono text-sm tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-weight" className="text-xs text-muted-foreground">
                  Current Weight ({activeProfile.unitWeight})
                </Label>
                <Input
                  id="prof-weight"
                  type="number"
                  step="0.1"
                  min={25}
                  max={350}
                  value={weightDisplay}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isFinite(v) || v <= 0) return;
                    onUpdateProfile({
                      weightKg: activeProfile.unitWeight === "kg" ? v : lbsToKg(v),
                    });
                  }}
                  className="h-9 font-mono text-sm tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-target-weight" className="text-xs text-muted-foreground">
                  Target Weight ({activeProfile.unitWeight}, optional)
                </Label>
                <Input
                  id="prof-target-weight"
                  type="number"
                  step="0.1"
                  min={25}
                  max={350}
                  placeholder="Optional"
                  value={targetWeightDisplay}
                  onChange={(e) => {
                    if (e.target.value === "") {
                      onUpdateProfile({ targetWeightKg: undefined });
                      return;
                    }
                    const v = Number(e.target.value);
                    if (!Number.isFinite(v) || v <= 0) return;
                    onUpdateProfile({
                      targetWeightKg: activeProfile.unitWeight === "kg" ? v : lbsToKg(v),
                    });
                  }}
                  className="h-9 font-mono text-sm tabular-nums"
                />
              </div>

              {activeProfile.unitHeight === "cm" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="prof-height-cm" className="text-xs text-muted-foreground">
                    Height (cm)
                  </Label>
                  <Input
                    id="prof-height-cm"
                    type="number"
                    min={100}
                    max={240}
                    value={Math.round(activeProfile.heightCm)}
                    onChange={(e) =>
                      onUpdateProfile({ heightCm: Math.max(100, Number(e.target.value) || 165) })
                    }
                    className="h-9 font-mono text-sm tabular-nums"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Height (ft / in)</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="number"
                      min={3}
                      max={8}
                      value={heightFeet}
                      onChange={(e) => {
                        const ft = Number(e.target.value) || 5;
                        onUpdateProfile({ heightCm: inchesToCm(ft * 12 + heightInchesRem) });
                      }}
                      className="h-9 font-mono text-sm"
                      aria-label="Height feet"
                    />
                    <Input
                      type="number"
                      min={0}
                      max={11}
                      value={heightInchesRem}
                      onChange={(e) => {
                        const inc = Number(e.target.value) || 0;
                        onUpdateProfile({ heightCm: inchesToCm(heightFeet * 12 + inc) });
                      }}
                      className="h-9 font-mono text-sm"
                      aria-label="Height inches"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="prof-bf" className="text-xs text-muted-foreground">
                  Body Fat % (optional · enables Katch-McArdle)
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="prof-bf"
                    type="number"
                    min={4}
                    max={60}
                    placeholder="e.g., 22"
                    value={activeProfile.bodyFatPct ?? ""}
                    onChange={(e) =>
                      onUpdateProfile({
                        bodyFatPct: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                    className="h-9 font-mono text-sm tabular-nums"
                  />
                  {plan.katchBmr !== null && (
                    <label className="flex items-center gap-1.5 text-xs shrink-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(activeProfile.useKatchMcArdle)}
                        onChange={(e) => onUpdateProfile({ useKatchMcArdle: e.target.checked })}
                        className="accent-primary"
                      />
                      Use LBM
                    </label>
                  )}
                </div>
              </div>
            </div>

            {setupMode === "questionnaire" && (
              <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-border">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Approximate Body Composition</Label>
                  <select
                    value={activeProfile.bodyType}
                    onChange={(e) => onUpdateProfile({ bodyType: e.target.value as BodyTypeHint })}
                    className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                  >
                    <option value="lean">Lean</option>
                    <option value="average">Average</option>
                    <option value="extra_fat">Carrying extra body fat</option>
                    <option value="muscular">Muscular / Athletic</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Dietary Preference (Quick Foods)</Label>
                  <select
                    value={activeProfile.diet}
                    onChange={(e) => onUpdateProfile({ diet: e.target.value as DietaryPreference })}
                    className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                  >
                    {(Object.keys(DIETARY_LABELS) as DietaryPreference[]).map((d) => (
                      <option key={d} value={d}>
                        {DIETARY_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </section>

          {/* Q4 & Q7: Primary Goal & Calories */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-4">
            <h2 className="font-heading text-base font-semibold">
              {setupMode === "questionnaire" ? "4. Primary Goal & Daily Calorie Target" : "Goal & Calorie Adjustment"}
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(
                [
                  { id: "cut", label: "Fat Loss" },
                  { id: "recomp", label: "Recomp" },
                  { id: "maintain", label: "Maintain" },
                  { id: "bulk", label: "Lean Bulk" },
                  { id: "custom", label: "Custom" },
                ] as { id: GoalMode; label: string }[]
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleGoalChange(g.id)}
                  className={`rounded-[var(--radius)] border py-2 px-2 text-xs font-medium transition-colors ${
                    activeProfile.goal === g.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {activeProfile.goal === "custom" ? (
              <div className="space-y-1.5">
                <Label htmlFor="custom-cal-target" className="text-xs text-muted-foreground">
                  Custom Daily Calorie Target (kcal)
                </Label>
                <Input
                  id="custom-cal-target"
                  type="number"
                  min={800}
                  max={8000}
                  value={activeProfile.customCalorieTarget ?? plan.targetCalories}
                  onChange={(e) =>
                    onUpdateProfile({ customCalorieTarget: Math.max(800, Number(e.target.value) || 1800) })
                  }
                  className="h-9 max-w-[200px] font-mono text-sm tabular-nums"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <Label htmlFor="cal-delta-slider" className="text-muted-foreground">
                    Daily Adjustment vs TDEE ({plan.tdee} kcal)
                  </Label>
                  <span className="font-mono font-semibold tabular-nums">
                    {activeProfile.calorieDelta > 0 ? "+" : ""}
                    {activeProfile.calorieDelta} kcal/day ({plan.deltaPct > 0 ? "+" : ""}
                    {plan.deltaPct}%)
                  </span>
                </div>
                <input
                  id="cal-delta-slider"
                  type="range"
                  min={-1000}
                  max={800}
                  step={50}
                  value={activeProfile.calorieDelta}
                  onChange={(e) => onUpdateProfile({ calorieDelta: Number(e.target.value) })}
                  className="w-full accent-primary"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[-500, -400, -300, -150, 0, 250, 350].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onUpdateProfile({ calorieDelta: d })}
                      className={`rounded border px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                        activeProfile.calorieDelta === d
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {d > 0 ? `+${d}` : d}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Protein & Macro Config */}
            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="prot-gkg" className="text-xs font-medium">
                  Protein Target ({activeProfile.proteinGPerKg.toFixed(1)} g/kg = {plan.proteinGrams}g/day)
                </Label>
                <span className="meta">
                  Recommended: {plan.proteinRange.gPerKgMin}–{plan.proteinRange.gPerKgMax} g/kg
                </span>
              </div>

              <input
                id="prot-gkg"
                type="range"
                min={0.8}
                max={2.6}
                step={0.1}
                value={activeProfile.proteinGPerKg}
                onChange={(e) =>
                  onUpdateProfile({
                    proteinGPerKg: Number(e.target.value),
                    customProteinGrams: undefined,
                  })
                }
                className="w-full accent-primary"
              />

              <div className="grid gap-3 sm:grid-cols-3 pt-1">
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Protein Weight Basis</Label>
                  <select
                    value={activeProfile.proteinBasis}
                    onChange={(e) => onUpdateProfile({ proteinBasis: e.target.value as ProteinBasis })}
                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="current">Current Weight ({activeProfile.weightKg.toFixed(0)} kg)</option>
                    {activeProfile.targetWeightKg && (
                      <option value="target">Target Weight ({activeProfile.targetWeightKg.toFixed(0)} kg)</option>
                    )}
                    <option value="ibw">Ideal Weight ({plan.ibwKg} kg)</option>
                    <option value="custom_weight">Custom Reference Weight</option>
                  </select>
                </div>

                {activeProfile.proteinBasis === "custom_weight" && (
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Ref Weight (kg)</Label>
                    <Input
                      type="number"
                      min={30}
                      max={200}
                      value={activeProfile.proteinRefWeightKg ?? activeProfile.weightKg}
                      onChange={(e) => onUpdateProfile({ proteinRefWeightKg: Number(e.target.value) || 65 })}
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Fixed Protein Override (g)</Label>
                  <Input
                    type="number"
                    min={30}
                    max={400}
                    placeholder={`${plan.proteinGrams} (auto)`}
                    value={activeProfile.customProteinGrams ?? ""}
                    onChange={(e) =>
                      onUpdateProfile({
                        customProteinGrams: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                    className="h-8 font-mono text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Dietary Fat Share (%)</Label>
                  <Input
                    type="number"
                    min={15}
                    max={55}
                    value={activeProfile.fatPct}
                    onChange={(e) =>
                      onUpdateProfile({ fatPct: Math.min(55, Math.max(15, Number(e.target.value) || 28)) })
                    }
                    className="h-8 font-mono text-xs"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Q5 & Q6: Activity Factor (NEAT + EAT) & Tracking Mode */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-4">
            <h2 className="font-heading text-base font-semibold">
              {setupMode === "questionnaire" ? "5–6. Daily Steps (NEAT) & Structured Exercise (EAT)" : "Activity Factor (PAL)"}
            </h2>

            {setupMode === "questionnaire" && (
              <div className="rounded-[var(--radius)] border border-border bg-muted/40 p-3.5 space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="q-steps" className="text-xs text-muted-foreground">
                      Typical Daily Steps
                    </Label>
                    <Input
                      id="q-steps"
                      type="number"
                      step={500}
                      min={500}
                      max={30000}
                      value={activeProfile.baselineSteps}
                      onChange={(e) => onUpdateProfile({ baselineSteps: Math.max(500, Number(e.target.value) || 5000) })}
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="q-days" className="text-xs text-muted-foreground">
                      Workout Days / Week
                    </Label>
                    <Input
                      id="q-days"
                      type="number"
                      min={0}
                      max={7}
                      value={activeProfile.plannedWorkoutDaysPerWeek}
                      onChange={(e) =>
                        onUpdateProfile({ plannedWorkoutDaysPerWeek: Math.min(7, Math.max(0, Number(e.target.value) || 0)) })
                      }
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="q-mins" className="text-xs text-muted-foreground">
                      Mins per Workout
                    </Label>
                    <Input
                      id="q-mins"
                      type="number"
                      min={0}
                      max={240}
                      value={activeProfile.plannedWorkoutMinutes}
                      onChange={(e) =>
                        onUpdateProfile({ plannedWorkoutMinutes: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={manualJob}
                      onChange={(e) => setManualJob(e.target.checked)}
                      className="accent-primary"
                    />
                    Physically demanding / standing manual job
                  </label>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      onUpdateProfile({
                        activityPreset: palRecommendation.preset,
                        customPal: palRecommendation.suggestedPal,
                      });
                      onNotify(`Applied recommended PAL ×${palRecommendation.suggestedPal}.`);
                    }}
                  >
                    <Sparkles className="mr-1 h-3 w-3" />
                    Apply Suggested ×{palRecommendation.suggestedPal}
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">{palRecommendation.reason}</p>
              </div>
            )}

            <div className="space-y-2">
              {(Object.keys(ACTIVITY_FACTORS) as Array<Exclude<ActivityPresetId, "custom">>).map((key) => {
                const spec = ACTIVITY_FACTORS[key];
                const selected = activeProfile.activityPreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleActivityPreset(key)}
                    className={`flex w-full items-start justify-between gap-3 rounded-[var(--radius)] border p-3 text-left transition-colors ${
                      selected
                        ? "border-primary bg-primary/5"
                        : "border-border bg-background hover:border-foreground/40"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {spec.label}{" "}
                        <span className="meta font-normal">({spec.stepsRange})</span>
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">{spec.description}</p>
                    </div>
                    <span className="font-mono text-sm font-bold tabular-nums shrink-0">
                      ×{spec.multiplier}
                    </span>
                  </button>
                );
              })}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius)] border border-border p-3">
                <button
                  type="button"
                  onClick={() => handleActivityPreset("custom")}
                  className={`text-sm font-medium ${activeProfile.activityPreset === "custom" ? "text-foreground underline decoration-signal underline-offset-4" : "text-muted-foreground"}`}
                >
                  Custom Activity Factor
                </button>
                <Input
                  type="number"
                  step="0.025"
                  min={1.0}
                  max={2.6}
                  value={activeProfile.activityPreset === "custom" ? activeProfile.customPal : plan.pal}
                  onChange={(e) =>
                    onUpdateProfile({
                      activityPreset: "custom",
                      customPal: Math.min(2.6, Math.max(1.0, Number(e.target.value) || 1.375)),
                    })
                  }
                  className="h-8 w-24 text-right font-mono text-sm tabular-nums"
                  aria-label="Custom activity multiplier"
                />
              </div>
            </div>

            {/* Burn Mode & Constrained Energy Setting */}
            <div className="space-y-3 border-t border-border pt-4">
              <Label className="text-xs font-medium block">Daily Tracking Burn Mode</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    {
                      id: "fixed_pal",
                      title: "Fixed PAL Target (Recommended)",
                      desc: "Keep calorie target steady; baseline steps are already baked in.",
                    },
                    {
                      id: "dynamic_bonus",
                      title: "Sedentary Base + Live Activity",
                      desc: "Start at BMR × 1.2; logged steps & workouts raise today's budget.",
                    },
                  ] as { id: BurnTrackingMode; title: string; desc: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateProfile({ burnMode: m.id })}
                    className={`rounded-[var(--radius)] border p-3 text-left transition-colors ${
                      activeProfile.burnMode === m.id
                        ? "border-primary bg-primary/5"
                        : "border-border bg-background hover:border-foreground/40"
                    }`}
                  >
                    <p className="text-xs font-semibold">{m.title}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{m.desc}</p>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 rounded-[var(--radius)] border border-border px-3 py-2.5">
                <div>
                  <p className="text-xs font-medium">Constrained Energy Compensation (~25%)</p>
                  <p className="text-[11px] text-muted-foreground">
                    Accounts for subconscious NEAT drop after extra workouts.
                  </p>
                </div>
                <Switch
                  checked={activeProfile.applyConstrainedCompensation}
                  onCheckedChange={(v) => onUpdateProfile({ applyConstrainedCompensation: v })}
                  aria-label="Toggle constrained energy compensation"
                />
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT: Live Formula Output & Warnings (5 cols) */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20 min-w-0">
          <section className="rounded-[var(--radius)] border border-border bg-card p-4 sm:p-5 space-y-4 min-w-0">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-semibold flex items-center gap-2">
                <Flame className="h-4 w-4 text-signal" />
                Calculated Plan
              </h2>
              <span className="meta">
                BMI {plan.bmi}
              </span>
            </div>

            {/* Key Numbers */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[var(--radius)] border border-border bg-background p-3">
                <p className="meta">BMR (Resting)</p>
                <p className="font-mono text-2xl font-bold tabular-nums mt-0.5">
                  {plan.bmr.toLocaleString()}
                </p>
                <p className="text-[11px] text-muted-foreground">kcal/day</p>
              </div>
              <div className="rounded-[var(--radius)] border border-border bg-background p-3">
                <p className="meta">TDEE (×{plan.pal})</p>
                <p className="font-mono text-2xl font-bold tabular-nums mt-0.5">
                  {plan.tdee.toLocaleString()}
                </p>
                <p className="text-[11px] text-muted-foreground">kcal/day maintenance</p>
              </div>
            </div>

            {/* Live Equation Trace */}
            <div className="rounded-[var(--radius)] border border-border bg-muted/40 p-3 space-y-1">
              <p className="meta uppercase">
                {plan.formulaUsed === "katch" ? "Katch-McArdle BMR Equation" : "Mifflin-St Jeor BMR Equation"}
              </p>
              <p className="font-mono text-xs leading-relaxed break-words">
                {plan.formulaExpression}
              </p>
              <p className="font-mono text-xs text-muted-foreground">
                TDEE = {plan.bmr} × {plan.pal} = {plan.tdee} kcal
              </p>
            </div>

            {/* Target Output */}
            <div className="rounded-[var(--radius)] border-2 border-primary bg-background p-4 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="meta uppercase text-foreground">Daily Intake Target</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {plan.effectiveDelta > 0 ? "+" : ""}
                  {plan.effectiveDelta} kcal/day
                </span>
              </div>
              <p className="font-mono text-4xl font-bold tabular-nums tracking-tight">
                {plan.targetCalories.toLocaleString()}{" "}
                <span className="text-base font-normal text-muted-foreground">kcal/day</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Expected pace:{" "}
                <strong className="font-mono text-foreground tabular-nums">
                  {plan.weeklyChangeKg > 0 ? "+" : ""}
                  {plan.weeklyChangeKg} kg/wk
                </strong>{" "}
                ({plan.weeklyChangeLbs > 0 ? "+" : ""}
                {plan.weeklyChangeLbs} lb/wk)
                {plan.weeksToTarget !== null && activeProfile.targetWeightKg !== undefined
                  ? ` · ~${plan.weeksToTarget} weeks to ${formatWeightValue(activeProfile.targetWeightKg, activeProfile.unitWeight, 1)}`
                  : ""}
              </p>
            </div>

            {/* Macros Summary */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-[var(--radius)] border border-border bg-background p-2.5">
                <p className="meta">Protein</p>
                <p className="font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {plan.proteinGrams}g
                </p>
                <p className="text-[10px] text-muted-foreground">
                  RDA floor: {plan.rdaMinimumGrams}g
                </p>
              </div>
              <div className="rounded-[var(--radius)] border border-border bg-background p-2.5">
                <p className="meta">Carbs</p>
                <p className="font-mono text-lg font-bold tabular-nums">{plan.carbsGrams}g</p>
                <p className="text-[10px] text-muted-foreground">
                  {Math.round((plan.carbsGrams * 400) / Math.max(1, plan.targetCalories))}% kcal
                </p>
              </div>
              <div className="rounded-[var(--radius)] border border-border bg-background p-2.5">
                <p className="meta">Fat</p>
                <p className="font-mono text-lg font-bold tabular-nums">{plan.fatGrams}g</p>
                <p className="text-[10px] text-muted-foreground">
                  {Math.round((plan.fatGrams * 900) / Math.max(1, plan.targetCalories))}% kcal
                </p>
              </div>
            </div>

            {/* TDEE Component Breakdown */}
            <div className="space-y-2 pt-2 border-t border-border">
              <p className="meta uppercase">Energy Breakdown (BMR + NEAT + EAT + TEF)</p>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="bg-primary"
                  style={{ width: `${(plan.bmr / plan.tdee) * 100}%` }}
                  title={`BMR: ${plan.bmr} kcal`}
                />
                <div
                  className="bg-emerald-600"
                  style={{ width: `${(plan.neatKcal / plan.tdee) * 100}%` }}
                  title={`NEAT: ${plan.neatKcal} kcal`}
                />
                <div
                  className="bg-amber-500"
                  style={{ width: `${(plan.eatKcal / plan.tdee) * 100}%` }}
                  title={`EAT: ${plan.eatKcal} kcal`}
                />
                <div
                  className="bg-signal"
                  style={{ width: `${(plan.tefKcal / plan.tdee) * 100}%` }}
                  title={`TEF: ${plan.tefKcal} kcal`}
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-muted-foreground font-mono tabular-nums">
                <span>■ BMR: {plan.bmr} kcal ({Math.round((plan.bmr / plan.tdee) * 100)}%)</span>
                <span>■ NEAT: {plan.neatKcal} kcal</span>
                <span>■ EAT: {plan.eatKcal} kcal</span>
                <span>■ TEF: {plan.tefKcal} kcal</span>
              </div>
            </div>

            {/* Clinical Guardrails & Trap Alerts */}
            <div className="space-y-2">
              {plan.warnings.aggressiveDeficit && (
                <div className="flex items-start gap-2 rounded-[var(--radius)] border border-signal/40 bg-signal/10 p-3 text-xs">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-signal mt-0.5" />
                  <p>
                    <strong>Aggressive Deficit (&gt;750 kcal):</strong> Raises risk of muscle loss, hormonal disruption, NEAT slowdown, and binge rebound. Consider 300–500 kcal/day instead.
                  </p>
                </div>
              )}
              {plan.warnings.belowBmr && (
                <div className="flex items-start gap-2 rounded-[var(--radius)] border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <p>
                    <strong>Target is below BMR ({plan.bmr} kcal):</strong> Eating below resting organ burn is hard to sustain. Adding 3,000 daily steps lets you eat more while keeping the same deficit.
                  </p>
                </div>
              )}
              {plan.warnings.excessSurplus && (
                <div className="flex items-start gap-2 rounded-[var(--radius)] border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <p>
                    <strong>Large Surplus (&gt;500 kcal):</strong> Muscle synthesis has a biological speed limit; excess above ~400 kcal mostly stores as fat.
                  </p>
                </div>
              )}
              {plan.warnings.deskJobTrap && (
                <div className="flex items-start gap-2 rounded-[var(--radius)] border border-signal/40 bg-signal/10 p-3 text-xs">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-signal mt-0.5" />
                  <p>
                    <strong>Desk-Job PAL Trap:</strong> With under 5,000 daily steps outside workouts, ×1.725 often overestimates TDEE by 300–400 kcal. Most desk lifters belong at ×1.375–×1.55.
                  </p>
                </div>
              )}
              {plan.warnings.obesityProteinTip && (
                <div className="flex items-start justify-between gap-2 rounded-[var(--radius)] border border-border bg-muted/60 p-3 text-xs">
                  <p>
                    At BMI ≥ 30, using <strong>Target Weight</strong> or <strong>Ideal Weight ({plan.ibwKg} kg)</strong> avoids inflated protein targets.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 shrink-0 text-[11px]"
                    onClick={() => onUpdateProfile({ proteinBasis: activeProfile.targetWeightKg ? "target" : "ibw" })}
                  >
                    Switch
                  </Button>
                </div>
              )}
              {!plan.warnings.aggressiveDeficit &&
                !plan.warnings.excessSurplus &&
                !plan.warnings.deskJobTrap &&
                !plan.warnings.belowBmr && (
                  <div className="flex items-center gap-2 rounded-[var(--radius)] border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Targets sit within a sustainable evidence-based range.</span>
                  </div>
                )}
            </div>

            <Button type="button" className="w-full" onClick={onDoneToToday}>
              Track Today Against This Plan
            </Button>
            <Button type="button" variant="outline" className="w-full" onClick={onReopenOnboarding}>
              Run Guided 4-Step Setup Again
            </Button>
          </section>
        </div>
      </div>

      <CloudSyncCard mode="panel" {...cloudSync} onNotify={onNotify} />

      <InstallAndRemindersCard
        mode="panel"
        canNativeInstall={canNativeInstall}
        isStandalone={isStandalone}
        isIos={isIos}
        reminders={reminders}
        notificationPermission={notificationPermission}
        onTriggerInstall={onTriggerInstall}
        onDismissInstall={() => {}}
        onRequestNotifications={onRequestNotifications}
        onSendTestNotification={onSendTestNotification}
        onUpdateReminders={onUpdateReminders}
        onToggleSlot={onToggleSlot}
        onUpdateSlotTime={onUpdateSlotTime}
        onNotify={onNotify}
      />
    </div>
  );
}
