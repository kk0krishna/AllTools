"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  FileSpreadsheet,
  History,
  Pencil,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  computeDailySummary,
  computeRollingWeightAverage,
  formatWeightValue,
  kgToLbs,
  shiftDateKey,
} from "../engine";
import type {
  AdaptiveCalibration,
  CustomFieldDef,
  DailyLog,
  MetabolicPlan,
  UserProfile,
} from "../types";

interface HistoryViewProps {
  profile: UserProfile;
  plan: MetabolicPlan;
  todayKey: string;
  logsMap: Record<string, DailyLog>;
  customFields: CustomFieldDef[];
  calibration: AdaptiveCalibration;
  onJumpToDate: (dateKey: string) => void;
  onDeleteDay: (dateKey: string) => void;
  onApplyCalorieTarget: (targetKcal: number) => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => Promise<number>;
  onSeedSample: () => void;
  onClearHistory: () => void;
  onNotify: (msg: string) => void;
}

type RangeFilter = "7" | "14" | "30" | "all";

export function HistoryView({
  profile,
  plan,
  todayKey,
  logsMap,
  customFields,
  calibration,
  onJumpToDate,
  onDeleteDay,
  onApplyCalorieTarget,
  onExportCsv,
  onExportJson,
  onImportJson,
  onSeedSample,
  onClearHistory,
  onNotify,
}: HistoryViewProps) {
  const [range, setRange] = useState<RangeFilter>("14");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sortedRows = useMemo(() => {
    const entries = Object.values(logsMap).sort((a, b) => a.date.localeCompare(b.date));
    const cutoff =
      range === "all" ? null : shiftDateKey(todayKey, -(Number(range) - 1));
    const filtered = cutoff ? entries.filter((e) => e.date >= cutoff) : entries;
    return filtered.map((log) => ({
      log,
      summary: computeDailySummary(profile, plan, log),
      rolling7d: computeRollingWeightAverage(logsMap, log.date, 7),
    }));
  }, [logsMap, range, todayKey, profile, plan]);

  const kpis = useMemo(() => {
    const foodRows = sortedRows.filter((r) => r.summary.intakeCalories > 0);
    const stepRows = sortedRows.filter((r) => r.log.steps !== undefined);
    const weightRows = sortedRows.filter((r) => r.log.weightKg !== undefined);

    const avgCals =
      foodRows.length > 0
        ? Math.round(foodRows.reduce((s, r) => s + r.summary.intakeCalories, 0) / foodRows.length)
        : null;
    const avgProt =
      foodRows.length > 0
        ? Math.round(foodRows.reduce((s, r) => s + r.summary.intakeProtein, 0) / foodRows.length)
        : null;
    const avgSteps =
      stepRows.length > 0
        ? Math.round(stepRows.reduce((s, r) => s + (r.log.steps ?? 0), 0) / stepRows.length)
        : null;
    const proteinHitRate =
      foodRows.length > 0
        ? Math.round((foodRows.filter((r) => r.summary.hitOptimalProtein).length / foodRows.length) * 100)
        : null;
    const latestWeight =
      weightRows.length > 0 ? (weightRows[weightRows.length - 1].log.weightKg ?? null) : null;

    return { avgCals, avgProt, avgSteps, proteinHitRate, latestWeight, loggedCount: sortedRows.length };
  }, [sortedRows]);

  const handleImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const count = await onImportJson(file);
      onNotify(`Imported backup with ${count} logged day(s).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to import backup.");
    } finally {
      e.target.value = "";
    }
  };

  // Chart calculations (limit chart bars to max 30 most recent points in range for readability)
  const chartRows = useMemo(() => sortedRows.slice(-30), [sortedRows]);
  const maxCal = useMemo(() => {
    const vals = chartRows.map((r) => r.summary.intakeCalories);
    return Math.max(plan.tdee + 200, plan.targetCalories + 250, ...vals, 2000);
  }, [chartRows, plan.tdee, plan.targetCalories]);

  const maxProt = useMemo(() => {
    const vals = chartRows.map((r) => r.summary.intakeProtein);
    return Math.max(plan.proteinGrams * 1.25, ...vals, 120);
  }, [chartRows, plan.proteinGrams]);

  const weightPoints = useMemo(() => {
    const pts = chartRows
      .map((r, idx) => ({
        idx,
        date: r.log.date,
        w: r.log.weightKg,
        avg: r.rolling7d,
      }))
      .filter((p) => p.w !== undefined);
    if (pts.length === 0) return { pts: [], minW: 0, maxW: 1 };
    const allVals = pts.flatMap((p) => (p.avg !== null ? [p.w as number, p.avg] : [p.w as number]));
    const minW = Math.floor(Math.min(...allVals) - 0.5);
    const maxW = Math.ceil(Math.max(...allVals) + 0.5);
    return { pts, minW, maxW: Math.max(minW + 1, maxW) };
  }, [chartRows]);

  const totalLogsCount = Object.keys(logsMap).length;

  return (
    <div className="space-y-6">
      {/* Adaptive 2-3 Week Calibration Card */}
      <section className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="meta uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-signal" />
              2–3 Week Real-World TDEE Calibration
            </p>
            <h2 className="font-heading text-lg font-semibold mt-1">
              {calibration.hasEnoughData
                ? `Observed TDEE: ~${calibration.observedTdee?.toLocaleString()} kcal/day`
                : "Track intake & weekly weight to calibrate your true TDEE"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-xs">
              Confidence: {calibration.confidence} ({calibration.trackedIntakeDays}d food · {calibration.weighInCount} weigh-ins)
            </span>
            {totalLogsCount === 0 && (
              <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={onSeedSample}>
                <Sparkles className="mr-1 h-3 w-3" /> Load 14-Day Sample
              </Button>
            )}
          </div>
        </div>

        <p className="text-sm text-muted-foreground leading-relaxed">{calibration.message}</p>

        {calibration.hasEnoughData && (
          <div className="grid gap-3 sm:grid-cols-4 pt-1">
            <div className="rounded-[var(--radius)] border border-border bg-background p-3">
              <p className="meta">Formula TDEE</p>
              <p className="font-mono text-lg font-bold tabular-nums">{calibration.formulaTdee} kcal</p>
            </div>
            <div className="rounded-[var(--radius)] border border-border bg-background p-3">
              <p className="meta">Observed TDEE</p>
              <p className="font-mono text-lg font-bold tabular-nums">
                {calibration.observedTdee} kcal
              </p>
            </div>
            <div className="rounded-[var(--radius)] border border-border bg-background p-3">
              <p className="meta">Weekly Weight Slope</p>
              <p className="font-mono text-lg font-bold tabular-nums flex items-center gap-1">
                {calibration.weeklyWeightDeltaKg !== null && calibration.weeklyWeightDeltaKg < 0 ? (
                  <ArrowDownRight className="h-4 w-4 text-emerald-600" />
                ) : (
                  <ArrowUpRight className="h-4 w-4 text-amber-600" />
                )}
                {calibration.weeklyWeightDeltaKg !== null
                  ? `${calibration.weeklyWeightDeltaKg > 0 ? "+" : ""}${
                      profile.unitWeight === "kg"
                        ? calibration.weeklyWeightDeltaKg
                        : (calibration.weeklyWeightDeltaKg * 2.20462).toFixed(2)
                    } ${profile.unitWeight}/wk`
                  : "--"}
              </p>
            </div>
            <div className="rounded-[var(--radius)] border border-border bg-background p-3 flex flex-col justify-between">
              <p className="meta">Suggested Target</p>
              {calibration.suggestedAdjustmentKcal !== 0 && calibration.suggestedCalorieTarget ? (
                <Button
                  type="button"
                  size="sm"
                  className="mt-1 h-8 w-full text-xs"
                  onClick={() => {
                    onApplyCalorieTarget(calibration.suggestedCalorieTarget as number);
                    onNotify(`Updated daily target to ${calibration.suggestedCalorieTarget} kcal.`);
                  }}
                >
                  Apply {calibration.suggestedCalorieTarget} kcal
                </Button>
              ) : (
                <p className="font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  Keep {plan.targetCalories} kcal
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Range Filter + Data Portability Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5" role="group" aria-label="History timeframe">
          {(
            [
              { id: "7", label: "7 Days" },
              { id: "14", label: "14 Days" },
              { id: "30", label: "30 Days" },
              { id: "all", label: "All Time" },
            ] as { id: RangeFilter; label: string }[]
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`chip ${range === r.id ? "" : ""}`}
              aria-pressed={range === r.id}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={onExportCsv} disabled={totalLogsCount === 0}>
            <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" /> CSV
          </Button>
          <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={onExportJson}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Backup JSON
          </Button>
          <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => fileInputRef.current?.click()}>
            <Upload className="mr-1.5 h-3.5 w-3.5" /> Restore
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportChange}
            className="hidden"
          />
          {totalLogsCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-destructive hover:text-destructive"
              onClick={() => {
                if (window.confirm(`Clear all logged history for "${profile.name}"?`)) {
                  onClearHistory();
                  onNotify("Cleared history for active profile.");
                }
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Period Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[var(--radius)] border border-border bg-card p-4">
          <p className="meta">Avg Daily Intake</p>
          <p className="font-mono text-2xl font-bold tabular-nums mt-1">
            {kpis.avgCals !== null ? `${kpis.avgCals}` : "--"}
          </p>
          <p className="text-[11px] text-muted-foreground">Target: {plan.targetCalories} kcal</p>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-card p-4">
          <p className="meta">Avg Daily Protein</p>
          <p className="font-mono text-2xl font-bold tabular-nums mt-1">
            {kpis.avgProt !== null ? `${kpis.avgProt}g` : "--"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {kpis.proteinHitRate !== null ? `${kpis.proteinHitRate}% days optimal` : `Goal: ${plan.proteinGrams}g`}
          </p>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-card p-4">
          <p className="meta">Avg Daily Steps</p>
          <p className="font-mono text-2xl font-bold tabular-nums mt-1">
            {kpis.avgSteps !== null ? kpis.avgSteps.toLocaleString() : "--"}
          </p>
          <p className="text-[11px] text-muted-foreground">Baseline: {profile.baselineSteps.toLocaleString()}</p>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-card p-4">
          <p className="meta">Latest Weight</p>
          <p className="font-mono text-2xl font-bold tabular-nums mt-1">
            {kpis.latestWeight !== null ? formatWeightValue(kpis.latestWeight, profile.unitWeight, 1) : "--"}
          </p>
          <p className="text-[11px] text-muted-foreground">{kpis.loggedCount} logged day(s)</p>
        </div>
      </div>

      {/* Charts (shown when >= 2 logged days) */}
      {chartRows.length >= 2 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Calories Chart */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-sm font-semibold">Calories vs Target &amp; TDEE</h3>
              <span className="meta">Dashed: {plan.targetCalories} target · Red: {plan.tdee} TDEE</span>
            </div>
            <svg viewBox="0 0 420 150" className="w-full h-36 overflow-visible" role="img" aria-label="Calorie intake history chart">
              {/* Target & TDEE guide lines */}
              <line
                x1="0"
                x2="420"
                y1={130 - (plan.targetCalories / maxCal) * 115}
                y2={130 - (plan.targetCalories / maxCal) * 115}
                stroke="currentColor"
                strokeOpacity="0.45"
                strokeDasharray="4 3"
              />
              <line
                x1="0"
                x2="420"
                y1={130 - (plan.tdee / maxCal) * 115}
                y2={130 - (plan.tdee / maxCal) * 115}
                stroke="var(--signal)"
                strokeOpacity="0.65"
                strokeDasharray="2 3"
              />
              {chartRows.map((row, idx) => {
                const slotW = 420 / chartRows.length;
                const barW = Math.max(4, Math.min(20, slotW * 0.68));
                const x = idx * slotW + (slotW - barW) / 2;
                const h = (row.summary.intakeCalories / maxCal) * 115;
                const y = 130 - h;
                const over = row.summary.intakeCalories > plan.targetCalories + 120;
                return (
                  <g key={row.log.date}>
                    <title>{`${row.log.date}: ${row.summary.intakeCalories} kcal (Target ${row.summary.targetCaloriesForDay})`}</title>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(2, h)}
                      rx={2}
                      fill={over ? "var(--signal)" : "currentColor"}
                      fillOpacity={row.summary.intakeCalories > 0 ? 0.85 : 0.15}
                    />
                    {(idx === 0 || idx === chartRows.length - 1 || idx === Math.floor(chartRows.length / 2)) && (
                      <text
                        x={x + barW / 2}
                        y={145}
                        textAnchor="middle"
                        fontSize="9"
                        fill="var(--muted-foreground)"
                        className="font-mono"
                      >
                        {row.log.date.slice(5)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </section>

          {/* Protein Chart */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-sm font-semibold">Protein vs Optimal &amp; 0.8 RDA Floor</h3>
              <span className="meta">Optimal: {plan.proteinGrams}g · RDA: {plan.rdaMinimumGrams}g</span>
            </div>
            <svg viewBox="0 0 420 150" className="w-full h-36 overflow-visible" role="img" aria-label="Protein intake history chart">
              <line
                x1="0"
                x2="420"
                y1={130 - (plan.proteinGrams / maxProt) * 115}
                y2={130 - (plan.proteinGrams / maxProt) * 115}
                stroke="var(--chart-3)"
                strokeDasharray="4 3"
              />
              <line
                x1="0"
                x2="420"
                y1={130 - (plan.rdaMinimumGrams / maxProt) * 115}
                y2={130 - (plan.rdaMinimumGrams / maxProt) * 115}
                stroke="var(--signal)"
                strokeOpacity="0.65"
                strokeDasharray="2 3"
              />
              {chartRows.map((row, idx) => {
                const slotW = 420 / chartRows.length;
                const barW = Math.max(4, Math.min(20, slotW * 0.68));
                const x = idx * slotW + (slotW - barW) / 2;
                const h = (row.summary.intakeProtein / maxProt) * 115;
                const y = 130 - h;
                return (
                  <g key={row.log.date}>
                    <title>{`${row.log.date}: ${row.summary.intakeProtein}g protein (Goal ${plan.proteinGrams}g)`}</title>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(2, h)}
                      rx={2}
                      fill={row.summary.hitOptimalProtein ? "var(--chart-3)" : "currentColor"}
                      fillOpacity={row.summary.intakeProtein > 0 ? 0.85 : 0.15}
                    />
                    {(idx === 0 || idx === chartRows.length - 1 || idx === Math.floor(chartRows.length / 2)) && (
                      <text
                        x={x + barW / 2}
                        y={145}
                        textAnchor="middle"
                        fontSize="9"
                        fill="var(--muted-foreground)"
                        className="font-mono"
                      >
                        {row.log.date.slice(5)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </section>

          {/* Weight Trend Chart (spans 2 columns if >= 2 weigh-ins) */}
          {weightPoints.pts.length >= 2 && (
            <section className="rounded-[var(--radius)] border border-border bg-card p-4 space-y-3 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-semibold">
                  Body Weight &amp; 7-Day Rolling Average ({profile.unitWeight})
                </h3>
                <span className="meta">Dots: daily weigh-in · Line: 7-day rolling avg</span>
              </div>
              <svg viewBox="0 0 840 150" className="w-full h-36 overflow-visible" role="img" aria-label="Body weight trend chart">
                {(() => {
                  const span = Math.max(0.5, weightPoints.maxW - weightPoints.minW);
                  const toX = (idx: number) =>
                    chartRows.length <= 1 ? 420 : 24 + (idx / (chartRows.length - 1)) * 792;
                  const toY = (kg: number) => 126 - ((kg - weightPoints.minW) / span) * 106;

                  const avgPath = weightPoints.pts
                    .filter((p) => p.avg !== null)
                    .map((p, i) => `${i === 0 ? "M" : "L"}${toX(p.idx).toFixed(1)},${toY(p.avg as number).toFixed(1)}`)
                    .join(" ");

                  return (
                    <>
                      {[weightPoints.minW, (weightPoints.minW + weightPoints.maxW) / 2, weightPoints.maxW].map((v) => {
                        const y = toY(v);
                        const lbl = profile.unitWeight === "kg" ? v.toFixed(1) : kgToLbs(v).toFixed(1);
                        return (
                          <g key={v}>
                            <line x1="24" x2="816" y1={y} y2={y} stroke="var(--border)" strokeDasharray="3 3" />
                            <text x="0" y={y + 3} fontSize="10" fill="var(--muted-foreground)" className="font-mono">
                              {lbl}
                            </text>
                          </g>
                        );
                      })}
                      {avgPath && (
                        <path d={avgPath} fill="none" stroke="var(--signal)" strokeWidth="2.5" strokeLinejoin="round" />
                      )}
                      {weightPoints.pts.map((p) => {
                        const valDisp = formatWeightValue(p.w as number, profile.unitWeight, 1);
                        return (
                          <g key={p.date}>
                            <title>{`${p.date}: ${valDisp}${p.avg ? ` (7d avg ${formatWeightValue(p.avg, profile.unitWeight, 1)})` : ""}`}</title>
                            <circle cx={toX(p.idx)} cy={toY(p.w as number)} r="3.5" fill="currentColor" />
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
            </section>
          )}
        </div>
      )}

      {/* Chronological History Log */}
      <section className="rounded-[var(--radius)] border border-border bg-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h3 className="font-heading text-base font-semibold flex items-center gap-2">
            <History className="h-4 w-4 text-signal" />
            Daily History Log ({sortedRows.length})
          </h3>
          <span className="meta">Click Edit to modify any past day</span>
        </div>

        {sortedRows.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-muted-foreground">
              No daily history logged for this timeframe yet. Log meals, steps, or morning weight on the Today tab.
            </p>
            {totalLogsCount === 0 && (
              <Button type="button" variant="outline" size="sm" onClick={onSeedSample}>
                <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Try with 14-Day Sample History
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {[...sortedRows].reverse().map(({ log, summary, rolling7d }) => {
              const customSummary = customFields
                .map((f) => {
                  const val = log.customValues?.[f.id];
                  if (val === undefined || val === false) return null;
                  if (f.type === "boolean") return `${f.label}: Yes`;
                  return `${f.label}: ${val}${f.unit ? ` ${f.unit}` : ""}`;
                })
                .filter(Boolean);

              return (
                <div key={log.date} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold tabular-nums">
                        {log.date === todayKey ? `${log.date} (Today)` : log.date}
                      </span>
                      {log.weightKg !== undefined && (
                        <span className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-xs tabular-nums">
                          {formatWeightValue(log.weightKg, profile.unitWeight, 1)}
                          {rolling7d !== null ? ` (7d ${formatWeightValue(rolling7d, profile.unitWeight, 1)})` : ""}
                        </span>
                      )}
                      {log.adherenceTag && (
                        <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                          {log.adherenceTag.replace("_", " ")}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground font-mono tabular-nums">
                      <span>
                        Intake: <strong className="text-foreground">{summary.intakeCalories}</strong> / {summary.targetCaloriesForDay} kcal
                      </span>
                      <span>
                        Protein: <strong className="text-foreground">{summary.intakeProtein}g</strong> / {plan.proteinGrams}g
                      </span>
                      {log.steps !== undefined && <span>Steps: {log.steps.toLocaleString()}</span>}
                      {summary.loggedActivityMinutes > 0 && (
                        <span>Workout: {summary.loggedActivityMinutes}m (~{summary.loggedActivityKcal} kcal)</span>
                      )}
                    </div>

                    {customSummary.length > 0 && (
                      <p className="text-xs text-muted-foreground">{customSummary.join(" · ")}</p>
                    )}
                    {log.notes && (
                      <p className="text-xs italic text-muted-foreground border-l-2 border-signal/50 pl-2">
                        {log.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => onJumpToDate(log.date)}
                    >
                      <Pencil className="mr-1 h-3 w-3" /> Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        if (window.confirm(`Delete log for ${log.date}?`)) {
                          onDeleteDay(log.date);
                        }
                      }}
                      aria-label={`Delete log for ${log.date}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
