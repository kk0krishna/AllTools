"use client";

import { useState } from "react";
import { BookOpen, Dumbbell, Footprints, Info, Scale } from "lucide-react";
import { ACTIVITY_FACTORS, estimateStepsCalories, PROTEIN_GOAL_RANGES } from "../engine";
import type { ActivityPresetId, MetabolicPlan, UserProfile } from "../types";

interface EnergyGuidePanelProps {
  profile: UserProfile;
  plan: MetabolicPlan;
}

export function EnergyGuidePanel({ profile, plan }: EnergyGuidePanelProps) {
  // Interactive Exercise & Extra Work Simulator
  const [simExtraSteps, setSimExtraSteps] = useState(4000);
  const [simCardioKcal, setSimCardioKcal] = useState(300);
  const [simWeightsEpoc, setSimWeightsEpoc] = useState(true);
  const [simMuscleKg, setSimMuscleKg] = useState(0);
  const [simCompensation, setSimCompensation] = useState(true);

  const genericKcal = profile.sex === "male" ? 2500 : 2000;
  const genericVsTdee = genericKcal - plan.tdee;
  const genericWeeklyKg = Number(((genericVsTdee * 7) / 7700).toFixed(2));

  const simStepsKcal = estimateStepsCalories(simExtraSteps, profile.weightKg);
  const simEpocKcal = simWeightsEpoc ? Math.round(simCardioKcal * 0.1) : 0;
  const simMuscleBmrDelta = Math.round(simMuscleKg * 13); // ~13 kcal/day per kg resting muscle
  const rawActivityAddition = simStepsKcal + simCardioKcal + simEpocKcal;
  const compensationPenalty = simCompensation ? Math.round(simCardioKcal * 0.28) : 0;
  const netSimulatedBurn = plan.tdee + simMuscleBmrDelta + rawActivityAddition - compensationPenalty;

  return (
    <div className="space-y-6 min-w-0">
      {/* Why Standard Guidelines Confuse People (vs Your Numbers) */}
      <section className="rounded-[var(--radius)] border border-border bg-card p-4 sm:p-5 space-y-5 min-w-0">
        <div>
          <p className="meta uppercase tracking-wider flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-signal" />
            Guideline Myth vs Personalized Math
          </p>
          <h2 className="font-heading text-xl font-semibold mt-1">
            Why &ldquo;2,000 / 2,500 kcal&rdquo; &amp; &ldquo;0.8 g/kg Protein&rdquo; Mislead You
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2 min-w-0">
          {/* Calorie Confusion Box */}
          <div className="rounded-[var(--radius)] border border-border bg-background p-4 space-y-3 min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">1. Generic Calorie Benchmark</span>
              <span className="font-mono text-xs text-muted-foreground">
                FDA/NHS: {genericKcal} kcal ({profile.sex})
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
              <div className="rounded border border-border p-2.5">
                <span className="text-muted-foreground block">Generic Label</span>
                <span className="text-lg font-bold">{genericKcal} kcal</span>
              </div>
              <div className="rounded border border-border p-2.5">
                <span className="text-muted-foreground block">Your True TDEE</span>
                <span className="text-lg font-bold">{plan.tdee} kcal</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              If you ate the generic <strong>{genericKcal} kcal/day</strong>, you would be{" "}
              <strong className="text-foreground">
                {genericVsTdee > 0 ? `+${genericVsTdee}` : genericVsTdee} kcal/day
              </strong>{" "}
              {genericVsTdee >= 0 ? "above" : "below"} your actual maintenance (~
              <strong className="font-mono">{genericWeeklyKg > 0 ? `+${genericWeeklyKg}` : genericWeeklyKg} kg/week</strong>{" "}
              change). Height, muscle mass, age, and NEAT drive expenditure far more than gender labels alone.
            </p>
          </div>

          {/* Protein Confusion Box */}
          <div className="rounded-[var(--radius)] border border-border bg-background p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">2. Protein: Clinical Floor vs Optimal</span>
              <span className="font-mono text-xs text-muted-foreground">
                Ref weight: {plan.proteinRefKg.toFixed(0)} kg
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
              <div className="rounded border border-signal/40 bg-signal/5 p-2.5">
                <span className="text-muted-foreground block">0.8 g/kg RDA Floor</span>
                <span className="text-lg font-bold">{plan.rdaMinimumGrams} g/day</span>
              </div>
              <div className="rounded border border-emerald-500/40 bg-emerald-500/5 p-2.5">
                <span className="text-muted-foreground block">Your Active Target</span>
                <span className="text-lg font-bold">{plan.proteinGrams} g/day</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong>0.8 g/kg</strong> ({plan.rdaMinimumGrams}g) is only the survival floor to prevent nitrogen deficiency in sedentary adults. In a calorie deficit or training plan,{" "}
              <strong>{plan.proteinRange.gPerKgMin}–{plan.proteinRange.gPerKgMax} g/kg</strong> ({plan.proteinRange.min}–{plan.proteinRange.max}g) preserves lean muscle, boosts satiety, and burns{" "}
              <strong>20–30%</strong> of its calories via digestion (TEF).
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Simulator: How Exercise, Extra Steps & Muscle Change Burn */}
      <section className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-5">
        <div>
          <p className="meta uppercase tracking-wider flex items-center gap-1.5">
            <Dumbbell className="h-3.5 w-3.5 text-signal" />
            Interactive Burn Physics Simulator
          </p>
          <h2 className="font-heading text-xl font-semibold mt-1">
            How Extra Steps, Exercise, EPOC &amp; Muscle Actually Change Your TDEE
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            See why daily NEAT steps often outperform punishing cardio, and how the Constrained Energy Model offsets part of heavy cardio.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-12 items-start min-w-0">
          <div className="md:col-span-7 space-y-4 min-w-0">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium">
                  <Footprints className="h-3.5 w-3.5 text-muted-foreground" /> Extra Daily Steps (NEAT)
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  +{simExtraSteps.toLocaleString()} steps (+{simStepsKcal} kcal)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={10000}
                step={500}
                value={simExtraSteps}
                onChange={(e) => setSimExtraSteps(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium">Intense Cardio / Workout Session (EAT)</span>
                <span className="font-mono font-semibold tabular-nums">+{simCardioKcal} kcal gross</span>
              </div>
              <input
                type="range"
                min={0}
                max={700}
                step={50}
                value={simCardioKcal}
                onChange={(e) => setSimCardioKcal(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium">
                  <Scale className="h-3.5 w-3.5 text-muted-foreground" /> Long-Term Skeletal Muscle Gained
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  +{simMuscleKg} kg (+{simMuscleBmrDelta} kcal/day resting BMR)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={8}
                step={1}
                value={simMuscleKg}
                onChange={(e) => setSimMuscleKg(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <p className="text-[11px] text-muted-foreground">
                1 kg of resting muscle burns ~13 kcal/day at rest (vs ~4.5 kcal/day for 1 kg of fat), plus extra burn during movement.
              </p>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simWeightsEpoc}
                  onChange={(e) => setSimWeightsEpoc(e.target.checked)}
                  className="accent-primary"
                />
                Include EPOC Afterburn (~10% of workout)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simCompensation}
                  onChange={(e) => setSimCompensation(e.target.checked)}
                  className="accent-primary"
                />
                Include Compensatory Fatigue (~28% NEAT drop after hard cardio)
              </label>
            </div>
          </div>

          <div className="md:col-span-5 min-w-0 rounded-[var(--radius)] border border-border bg-background p-4 space-y-3 font-mono text-xs tabular-nums">
            <p className="meta uppercase">Simulated Daily Burn</p>
            <p className="text-3xl font-bold">{netSimulatedBurn.toLocaleString()} kcal</p>
            <div className="space-y-1.5 border-t border-border pt-2.5 text-muted-foreground">
              <div className="flex justify-between">
                <span>Your Baseline TDEE</span>
                <span className="text-foreground">{plan.tdee} kcal</span>
              </div>
              <div className="flex justify-between">
                <span>+ Extra NEAT Steps</span>
                <span className="text-emerald-600 dark:text-emerald-400">+{simStepsKcal} kcal</span>
              </div>
              <div className="flex justify-between">
                <span>+ Structured Workout (EAT)</span>
                <span className="text-emerald-600 dark:text-emerald-400">+{simCardioKcal} kcal</span>
              </div>
              <div className="flex justify-between">
                <span>+ EPOC Afterburn</span>
                <span className="text-emerald-600 dark:text-emerald-400">+{simEpocKcal} kcal</span>
              </div>
              <div className="flex justify-between">
                <span>+ Muscle Resting BMR</span>
                <span className="text-emerald-600 dark:text-emerald-400">+{simMuscleBmrDelta} kcal</span>
              </div>
              <div className="flex justify-between">
                <span>− Compensatory Fatigue</span>
                <span className="text-signal">−{compensationPenalty} kcal</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Reference Tables */}
      <div className="grid gap-4 md:grid-cols-2 min-w-0">
        <section className="rounded-[var(--radius)] border border-border bg-card p-4 sm:p-5 space-y-3 min-w-0">
          <h3 className="font-heading text-base font-semibold flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-signal" />
            Activity Factor Reference (PAL)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-2 font-medium">Level</th>
                  <th className="py-2 pr-2 font-mono font-medium">Factor</th>
                  <th className="py-2 font-medium">Typical Daily Pattern</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(Object.keys(ACTIVITY_FACTORS) as Array<Exclude<ActivityPresetId, "custom">>).map((k) => {
                  const item = ACTIVITY_FACTORS[k];
                  return (
                    <tr key={k} className={profile.activityPreset === k ? "bg-muted/60 font-medium" : ""}>
                      <td className="py-2 pr-2">{item.label}</td>
                      <td className="py-2 pr-2 font-mono tabular-nums">×{item.multiplier}</td>
                      <td className="py-2 text-muted-foreground">{item.stepsRange}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-[var(--radius)] border border-border bg-card p-4 sm:p-5 space-y-3 min-w-0">
          <h3 className="font-heading text-base font-semibold">
            Protein Targets for Your Reference Weight ({plan.proteinRefKg.toFixed(0)} kg)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-2 font-medium">Goal / Lifestyle</th>
                  <th className="py-2 pr-2 font-mono font-medium">g/kg</th>
                  <th className="py-2 font-mono font-medium">For You</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="py-2 pr-2">Sedentary Minimum (RDA Floor)</td>
                  <td className="py-2 pr-2 font-mono">0.8–1.0</td>
                  <td className="py-2 font-mono tabular-nums">
                    {Math.round(plan.proteinRefKg * 0.8)}–{Math.round(plan.proteinRefKg * 1.0)} g
                  </td>
                </tr>
                {(["maintain", "bulk", "recomp", "cut"] as const).map((g) => {
                  const r = PROTEIN_GOAL_RANGES[g];
                  return (
                    <tr key={g} className={profile.goal === g ? "bg-muted/60 font-medium" : ""}>
                      <td className="py-2 pr-2">{r.label}</td>
                      <td className="py-2 pr-2 font-mono">
                        {r.min}–{r.max}
                      </td>
                      <td className="py-2 font-mono tabular-nums">
                        {Math.round(plan.proteinRefKg * r.min)}–{Math.round(plan.proteinRefKg * r.max)} g
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
