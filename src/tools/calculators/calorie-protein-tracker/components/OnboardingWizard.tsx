"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Download,
  Flame,
  Sparkles,
  Target,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  cmToInches,
  computeMetabolicPlan,
  DEFAULT_PROFILE,
  DIETARY_LABELS,
  inchesToCm,
  kgToLbs,
  lbsToKg,
  PROTEIN_GOAL_RANGES,
  recommendPalFromRoutine,
} from "../engine";
import type {
  BiologicalSex,
  DietaryPreference,
  GoalMode,
  UserProfile,
} from "../types";
import { CloudSyncCard, type CloudSyncProps } from "./CloudSyncCard";

interface OnboardingWizardProps {
  initialProfile: UserProfile;
  canNativeInstall: boolean;
  isStandalone: boolean;
  isIos: boolean;
  notificationPermission: NotificationPermission | "unsupported";
  cloudSync: CloudSyncProps;
  onTriggerInstall: () => Promise<"accepted" | "dismissed" | "manual">;
  onRequestNotifications: () => Promise<NotificationPermission | "unsupported">;
  onComplete: (profilePatch: Partial<UserProfile>) => void;
  onSkipWithExample: () => void;
  onNotify: (msg: string) => void;
}

const STEP_TITLES = [
  "About You",
  "Goal & Diet",
  "Movement & Exercise",
  "Your Daily Plan",
];

export function OnboardingWizard({
  initialProfile,
  canNativeInstall,
  isStandalone,
  isIos,
  notificationPermission,
  cloudSync,
  onTriggerInstall,
  onRequestNotifications,
  onComplete,
  onSkipWithExample,
  onNotify,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(
    initialProfile.name && initialProfile.name !== "My Daily Plan" ? initialProfile.name : "",
  );
  const [sex, setSex] = useState<BiologicalSex>(initialProfile.sex);
  const [age, setAge] = useState(String(initialProfile.age || 28));
  const [unitWeight, setUnitWeight] = useState<"kg" | "lbs">(initialProfile.unitWeight);
  const [unitHeight, setUnitHeight] = useState<"cm" | "in">(initialProfile.unitHeight);

  const [weightInput, setWeightInput] = useState(
    initialProfile.unitWeight === "kg"
      ? String(initialProfile.weightKg)
      : kgToLbs(initialProfile.weightKg).toFixed(1),
  );
  const [heightCmInput, setHeightCmInput] = useState(String(Math.round(initialProfile.heightCm)));
  const totalIn = Math.round(cmToInches(initialProfile.heightCm));
  const [heightFt, setHeightFt] = useState(String(Math.floor(totalIn / 12)));
  const [heightIn, setHeightIn] = useState(String(totalIn % 12));

  const [goal, setGoal] = useState<GoalMode>(initialProfile.goal === "custom" ? "cut" : initialProfile.goal);
  const [targetWeightInput, setTargetWeightInput] = useState(
    initialProfile.targetWeightKg
      ? initialProfile.unitWeight === "kg"
        ? String(initialProfile.targetWeightKg)
        : kgToLbs(initialProfile.targetWeightKg).toFixed(1)
      : "",
  );
  const [diet, setDiet] = useState<DietaryPreference>(initialProfile.diet);

  const [dailySteps, setDailySteps] = useState<number>(initialProfile.baselineSteps || 7000);
  const [workoutDays, setWorkoutDays] = useState<number>(initialProfile.plannedWorkoutDaysPerWeek ?? 3);
  const [workoutMinutes, setWorkoutMinutes] = useState<number>(initialProfile.plannedWorkoutMinutes ?? 40);
  const [manualJob, setManualJob] = useState(false);

  const [installHint, setInstallHint] = useState("");

  const resolvedWeightKg = Math.max(
    30,
    unitWeight === "kg" ? Number(weightInput) || 65 : lbsToKg(Number(weightInput) || 143),
  );
  const resolvedHeightCm = Math.max(
    110,
    unitHeight === "cm"
      ? Number(heightCmInput) || 166
      : inchesToCm((Number(heightFt) || 5) * 12 + (Number(heightIn) || 5)),
  );
  const resolvedTargetKg =
    targetWeightInput.trim() !== "" && Number(targetWeightInput) > 25
      ? unitWeight === "kg"
        ? Number(targetWeightInput)
        : lbsToKg(Number(targetWeightInput))
      : undefined;

  const palRec = recommendPalFromRoutine(dailySteps, workoutDays, workoutMinutes, manualJob);

  const defaultDeltas: Record<GoalMode, number> = {
    cut: -400,
    recomp: -150,
    maintain: 0,
    bulk: 300,
    custom: 0,
  };

  const draftProfile: UserProfile = {
    ...DEFAULT_PROFILE,
    ...initialProfile,
    name: name.trim() || "My Daily Plan",
    sex,
    age: Math.min(100, Math.max(14, Number(age) || 28)),
    weightKg: Number(resolvedWeightKg.toFixed(1)),
    heightCm: Math.round(resolvedHeightCm),
    targetWeightKg: resolvedTargetKg ? Number(resolvedTargetKg.toFixed(1)) : undefined,
    diet,
    goal,
    calorieDelta: defaultDeltas[goal],
    proteinGPerKg: PROTEIN_GOAL_RANGES[goal].recommended,
    activityPreset: palRec.preset,
    customPal: palRec.suggestedPal,
    baselineSteps: dailySteps,
    plannedWorkoutDaysPerWeek: workoutDays,
    plannedWorkoutMinutes: workoutMinutes,
    unitWeight,
    unitHeight,
  };

  const previewPlan = computeMetabolicPlan(draftProfile);

  const handleFinish = () => {
    onComplete(draftProfile);
  };

  return (
    <div className="mx-auto w-full max-w-lg min-w-0 space-y-5 pb-10">
      {/* Progress Header */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="meta uppercase tracking-wider">
            Setup · Step {step + 1} of {STEP_TITLES.length}
          </span>
          <button
            type="button"
            onClick={onSkipWithExample}
            className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Skip with example
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5" aria-hidden>
          {STEP_TITLES.map((t, i) => (
            <div
              key={t}
              className={`h-1.5 rounded-full transition-colors ${
                i <= step ? "bg-signal" : "bg-muted"
              }`}
            />
          ))}
        </div>

        <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
          {step === 0 && "Let's personalize your daily targets"}
          {step === 1 && (name.trim() ? `What's your main goal, ${name.trim()}?` : "What's your main goal?")}
          {step === 2 && "How much do you move daily?"}
          {step === 3 && (name.trim() ? `${name.trim()}, your plan is ready` : "Your daily plan is ready")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {step === 0 && "Used only for your private BMR equation—everything stays on your device."}
          {step === 1 && "Sets safe calorie pacing and realistic protein options for your diet."}
          {step === 2 && "Separates daily steps (NEAT) from workouts (EAT) so you never overestimate burn."}
          {step === 3 && "Review your daily targets, turn on reminders, or install as a standalone app."}
        </p>
      </div>

      {/* Step Card */}
      {step === 0 && (
        <CloudSyncCard
          mode="compact"
          {...cloudSync}
          onNotify={onNotify}
        />
      )}

      <div className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-5">
        {step === 0 && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="ob-name" className="text-xs font-medium">
                Your Name (optional)
              </Label>
              <Input
                id="ob-name"
                placeholder="e.g., Krishna, Priya, Alex"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 text-base"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 min-w-0">
                <Label className="text-xs font-medium">Biological Sex</Label>
                <div className="grid grid-cols-2 rounded-[var(--radius)] border border-border bg-muted p-1">
                  {(["female", "male"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSex(s)}
                      className={`h-9 rounded-[calc(var(--radius)-2px)] text-sm font-medium capitalize transition-colors ${
                        sex === s ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 min-w-0">
                <Label htmlFor="ob-age" className="text-xs font-medium">
                  Age
                </Label>
                <Input
                  id="ob-age"
                  type="number"
                  inputMode="numeric"
                  min={14}
                  max={100}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="h-11 font-mono text-base tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="ob-weight" className="text-xs font-medium">
                    Current Weight
                  </Label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = unitWeight === "kg" ? "lbs" : "kg";
                      setUnitWeight(next);
                      const cur = Number(weightInput);
                      if (Number.isFinite(cur) && cur > 0) {
                        setWeightInput(next === "lbs" ? kgToLbs(cur).toFixed(1) : lbsToKg(cur).toFixed(1));
                      }
                    }}
                    className="rounded border border-border px-2 py-0.5 font-mono text-[11px]"
                  >
                    {unitWeight}
                  </button>
                </div>
                <Input
                  id="ob-weight"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="h-11 font-mono text-base tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="ob-height" className="text-xs font-medium">
                    Height
                  </Label>
                  <button
                    type="button"
                    onClick={() => setUnitHeight((u) => (u === "cm" ? "in" : "cm"))}
                    className="rounded border border-border px-2 py-0.5 font-mono text-[11px]"
                  >
                    {unitHeight === "cm" ? "cm" : "ft/in"}
                  </button>
                </div>
                {unitHeight === "cm" ? (
                  <Input
                    id="ob-height"
                    type="number"
                    inputMode="numeric"
                    value={heightCmInput}
                    onChange={(e) => setHeightCmInput(e.target.value)}
                    className="h-11 font-mono text-base tabular-nums"
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      type="number"
                      inputMode="numeric"
                      value={heightFt}
                      onChange={(e) => setHeightFt(e.target.value)}
                      className="h-11 font-mono text-base"
                      aria-label="Feet"
                    />
                    <Input
                      type="number"
                      inputMode="numeric"
                      value={heightIn}
                      onChange={(e) => setHeightIn(e.target.value)}
                      className="h-11 font-mono text-base"
                      aria-label="Inches"
                    />
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="space-y-2">
              <Label className="text-xs font-medium">Primary Goal</Label>
              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    { id: "cut", title: "Lose Body Fat", sub: "−400 kcal/day · high protein to spare muscle" },
                    { id: "recomp", title: "Body Recomposition", sub: "−150 kcal/day · slow fat loss + muscle gain" },
                    { id: "maintain", title: "Maintain & Fuel Fitness", sub: "Eat at TDEE · steady energy & habits" },
                    { id: "bulk", title: "Lean Muscle Gain", sub: "+300 kcal/day · minimize excess fat gain" },
                  ] as { id: GoalMode; title: string; sub: string }[]
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGoal(g.id)}
                    className={`flex items-center justify-between rounded-[var(--radius)] border p-3.5 text-left transition-colors ${
                      goal === g.id
                        ? "border-primary bg-primary/5"
                        : "border-border bg-background hover:border-foreground/40"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold">{g.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{g.sub}</p>
                    </div>
                    {goal === g.id && <Check className="h-4 w-4 text-signal shrink-0" />}
                  </button>
                ))}
              </div>
            </div>

            {goal !== "maintain" && (
              <div className="space-y-1.5">
                <Label htmlFor="ob-target-wt" className="text-xs font-medium">
                  Target Weight ({unitWeight}, optional)
                </Label>
                <Input
                  id="ob-target-wt"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  placeholder={goal === "cut" ? "e.g., 60" : "e.g., 75"}
                  value={targetWeightInput}
                  onChange={(e) => setTargetWeightInput(e.target.value)}
                  className="h-11 font-mono text-base tabular-nums"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label className="text-xs font-medium">Dietary Preference</Label>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(DIETARY_LABELS) as DietaryPreference[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDiet(d)}
                    className={`h-11 rounded-[var(--radius)] border px-3 text-sm font-medium transition-colors ${
                      diet === d
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {DIETARY_LABELS[d]}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="space-y-2">
              <Label className="text-xs font-medium">Daily Steps Outside Workouts (NEAT)</Label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { steps: 3000, label: "Desk / < 4,000", sub: "Mostly sitting" },
                  { steps: 6500, label: "Light / 5k–7.5k", sub: "Some walking" },
                  { steps: 8500, label: "Active / 7.5k–10k", sub: "On feet often" },
                  { steps: 11500, label: "High / 10,000+", sub: "Very mobile day" },
                ].map((opt) => (
                  <button
                    key={opt.steps}
                    type="button"
                    onClick={() => setDailySteps(opt.steps)}
                    className={`rounded-[var(--radius)] border p-3 text-left transition-colors ${
                      dailySteps === opt.steps
                        ? "border-primary bg-primary/5"
                        : "border-border bg-background hover:border-foreground/40"
                    }`}
                  >
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p className="text-[11px] text-muted-foreground">{opt.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 min-w-0">
                <Label htmlFor="ob-days" className="text-xs font-medium">
                  Workouts / Week
                </Label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[0, 2, 4, 6].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setWorkoutDays(d)}
                      className={`h-10 rounded-[var(--radius)] border font-mono text-xs font-semibold ${
                        workoutDays === d
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background"
                      }`}
                    >
                      {d === 6 ? "6+" : `${d}d`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ob-mins" className="text-xs font-medium">
                  Mins / Session
                </Label>
                <Input
                  id="ob-mins"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={180}
                  value={workoutMinutes}
                  onChange={(e) => setWorkoutMinutes(Math.max(0, Number(e.target.value) || 0))}
                  className="h-10 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-[var(--radius)] border border-border bg-muted/40 p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={manualJob}
                onChange={(e) => setManualJob(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>I work a physically active or standing manual job</span>
            </label>

            <div className="rounded-[var(--radius)] border border-border bg-background p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium">Matched Activity Factor</span>
                <span className="font-mono font-bold text-signal">×{palRec.suggestedPal}</span>
              </div>
              <p className="text-muted-foreground">{palRec.reason}</p>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[var(--radius)] border-2 border-primary bg-background p-3.5">
                <p className="meta">Daily Calorie Target</p>
                <p className="font-mono text-3xl font-bold tabular-nums mt-1">
                  {previewPlan.targetCalories.toLocaleString()}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  kcal/day (TDEE {previewPlan.tdee.toLocaleString()})
                </p>
              </div>
              <div className="rounded-[var(--radius)] border border-emerald-500/40 bg-emerald-500/5 p-3.5">
                <p className="meta">Daily Protein Target</p>
                <p className="font-mono text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                  {previewPlan.proteinGrams}g
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {draftProfile.proteinGPerKg} g/kg · Floor {previewPlan.rdaMinimumGrams}g
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius)] border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5 text-signal" />
                BMR: <strong className="font-mono">{previewPlan.bmr}</strong> kcal
              </span>
              <span className="flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5 text-signal" />
                Pace:{" "}
                <strong className="font-mono">
                  {previewPlan.weeklyChangeKg > 0 ? "+" : ""}
                  {previewPlan.weeklyChangeKg} kg/wk
                </strong>
              </span>
            </div>

            {/* Optional Install & Reminders Setup */}
            <div className="space-y-2 border-t border-border pt-4">
              <p className="meta uppercase">Stay Consistent (Optional)</p>

              <button
                type="button"
                onClick={async () => {
                  const res = await onRequestNotifications();
                  if (res === "granted") setInstallHint("Daily meal & weigh-in reminders turned on.");
                  else if (res === "denied") setInstallHint("Notifications blocked in browser settings.");
                }}
                className="flex w-full items-center justify-between gap-3 rounded-[var(--radius)] border border-border bg-background px-3.5 py-3 text-left hover:border-foreground/50 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Bell className="h-4 w-4 text-signal shrink-0" />
                  <div>
                    <p className="text-xs font-semibold">
                      {notificationPermission === "granted" ? "Reminders Enabled" : "Enable Daily Reminders"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Gentle nudges for weigh-in, lunch, and evening protein.
                    </p>
                  </div>
                </div>
                <span className="meta">
                  {notificationPermission === "granted" ? "On" : "Allow"}
                </span>
              </button>

              {!isStandalone && (
                <button
                  type="button"
                  onClick={async () => {
                    const outcome = await onTriggerInstall();
                    if (outcome === "manual") {
                      setInstallHint(
                        isIos
                          ? "On iPhone/iPad: tap Share (square with arrow) → Add to Home Screen."
                          : "Open browser menu (⋮) → Install App / Add to Home Screen.",
                      );
                    }
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-[var(--radius)] border border-border bg-background px-3.5 py-3 text-left hover:border-foreground/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Download className="h-4 w-4 text-signal shrink-0" />
                    <div>
                      <p className="text-xs font-semibold">Install Tracker as Standalone App</p>
                      <p className="text-[11px] text-muted-foreground">
                        {canNativeInstall
                          ? "One tap to install onto your home screen (works offline)."
                          : "Add to your home screen for instant offline daily access."}
                      </p>
                    </div>
                  </div>
                  <span className="meta">Install</span>
                </button>
              )}

              {installHint && (
                <p className="rounded-[var(--radius)] bg-muted px-3 py-2 text-xs text-foreground">
                  {installHint}
                </p>
              )}
            </div>
          </>
        )}

        {/* Step Navigation */}
        <div className="flex items-center justify-between gap-3 pt-2">
          {step > 0 ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 px-4"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
            </Button>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <UserCheck className="h-3.5 w-3.5" /> Private &amp; offline
            </div>
          )}

          {step < STEP_TITLES.length - 1 ? (
            <Button
              type="button"
              className="h-11 px-6"
              onClick={() => setStep((s) => Math.min(STEP_TITLES.length - 1, s + 1))}
            >
              Next <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          ) : (
            <Button type="button" className="h-11 flex-1 sm:flex-none px-6" onClick={handleFinish}>
              <Sparkles className="mr-1.5 h-4 w-4" /> Start Tracking Today
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
