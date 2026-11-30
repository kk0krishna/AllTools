"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Copy,
  Download,
  FileSpreadsheet,
  History,
  LayoutList,
  Pencil,
  Sparkles,
  Table2,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  buildHistoryCsv,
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
import { CloudSyncCard, type CloudSyncProps } from "./CloudSyncCard";

interface HistoryViewProps {
  profile: UserProfile;
  plan: MetabolicPlan;
  todayKey: string;
  logsMap: Record<string, DailyLog>;
  customFields: CustomFieldDef[];
  calibration: AdaptiveCalibration;
  cloudSync: CloudSyncProps;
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
type ViewMode = "charts" | "sheet";

export function HistoryView({
  profile,
  plan,
  todayKey,
  logsMap,
  customFields,
  calibration,
  cloudSync,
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
  const [viewMode, setViewMode] = useState<ViewMode>("charts");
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
    const avgTdee =
      sortedRows.length > 0
        ? Math.round(sortedRows.reduce((s, r) => s + r.summary.estimatedRealBurnToday, 0) / sortedRows.length)
        : null;
    const avgDeficit =
      foodRows.length > 0
        ? Math.round(foodRows.reduce((s, r) => s + r.summary.netBalanceVsRealBurn, 0) / foodRows.length)
        : null;
    const avgSteps =
      stepRows.length > 0
        ? Math.round(stepRows.reduce((s, r) => s + (r.log.steps ?? 0), 0) / stepRows.length)
        : null;
    const totalWorkoutMin = sortedRows.reduce((s, r) => s + r.summary.loggedActivityMinutes, 0);
    const proteinHitRate =
      foodRows.length > 0
        ? Math.round((foodRows.filter((r) => r.summary.hitOptimalProtein).length / foodRows.length) * 100)
        : null;
    const latestWeight =
      weightRows.length > 0 ? (weightRows[weightRows.length - 1].log.weightKg ?? null) : null;

    return {
      avgCals,
      avgProt,
      avgTdee,
      avgDeficit,
      avgSteps,
      totalWorkoutMin,
      proteinHitRate,
      latestWeight,
      loggedCount: sortedRows.length,
    };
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

  const handleCopyTsv = async () => {
    const csv = buildHistoryCsv(profile, plan, logsMap, customFields);
    // Convert quoted CSV cleanly to tab-separated lines for instant paste into Excel / Google Sheets
    const tsv = csv
      .split("\n")
      .map((line) =>
        line
          .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
          .map((cell) => cell.replace(/^"|"$/g, "").replace(/""/g, '"').replace(/\t/g, " "))
          .join("\t"),
      )
      .join("\n");
    try {
      await navigator.clipboard.writeText(tsv);
      onNotify("Copied report as TSV—paste directly into Excel or Google Sheets.");
    } catch {
      onNotify("Could not copy to clipboard; use CSV download instead.");
    }
  };

  const chartRows = useMemo(() => sortedRows.slice(-30), [sortedRows]);
  const maxCal = useMemo(() => {
    const vals = chartRows.flatMap((r) => [r.summary.intakeCalories, r.summary.estimatedRealBurnToday]);
    return Math.max(plan.tdee + 200, plan.targetCalories + 250, ...vals, 2000);
  }, [chartRows, plan.tdee, plan.targetCalories]);

  const maxProt = useMemo(() => {
    const vals = chartRows.map((r) => r.summary.intakeProtein);
    return Math.max(plan.proteinGrams * 1.25, ...vals, 120);
  }, [chartRows, plan.proteinGrams]);

  const maxSteps = useMemo(() => {
    const vals = chartRows.map((r) => r.log.steps ?? 0);
    return Math.max(profile.baselineSteps * 1.3, 10000, ...vals);
  }, [chartRows, profile.baselineSteps]);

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
    <div className="space-y-5 min-w-0">
      <CloudSyncCard mode="panel" {...cloudSync} onNotify={onNotify} />

      {/* Adaptive 2-3 Week Calibration Card */}
      <section className="rounded-[var(--radius)] border border-border bg-card p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="meta uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-signal shrink-0" />
              2–3 Week Real-World TDEE Calibration
            </p>
            <h2 className="font-heading text-base sm:text-lg font-semibold mt-1">
              {calibration.hasEnoughData
                ? `Observed TDEE: ~${calibration.observedTdee?.toLocaleString()} kcal/day`
                : "Track intake & weekly weight to calibrate your true TDEE"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-[11px]">
              {calibration.confidence} ({calibration.trackedIntakeDays}d food · {calibration.weighInCount} wt)
            </span>
            {totalLogsCount === 0 && (
              <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={onSeedSample}>
                <Sparkles className="mr-1 h-3 w-3" /> Load 14-Day Sample
              </Button>
            )}
          </div>
        </div>

        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{calibration.message}</p>

        {calibration.hasEnoughData && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 pt-1 min-w-0">
            <div className="rounded-[var(--radius)] border border-border bg-background p-3 min-w-0">
              <p className="meta">Formula TDEE</p>
              <p className="font-mono text-base sm:text-lg font-bold tabular-nums">{calibration.formulaTdee} kcal</p>
            </div>
            <div className="rounded-[var(--radius)] border border-border bg-background p-3 min-w-0">
              <p className="meta">Observed TDEE</p>
              <p className="font-mono text-base sm:text-lg font-bold tabular-nums">
                {calibration.observedTdee} kcal
              </p>
            </div>
            <div className="rounded-[var(--radius)] border border-border bg-background p-3 min-w-0">
              <p className="meta">Weekly Slope</p>
              <p className="font-mono text-base sm:text-lg font-bold tabular-nums flex items-center gap-1">
                {calibration.weeklyWeightDeltaKg !== null && calibration.weeklyWeightDeltaKg < 0 ? (
                  <ArrowDownRight className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <ArrowUpRight className="h-4 w-4 text-amber-600 shrink-0" />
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
            <div className="rounded-[var(--radius)] border border-border bg-background p-3 flex flex-col justify-between min-w-0">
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
                  Apply {calibration.suggestedCalorieTarget}
                </Button>
              ) : (
                <p className="font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  Keep {plan.targetCalories}
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Range Filter + View Switcher + Export Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between min-w-0">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="History timeframe">
          {(
            [
              { id: "7", label: "7D" },
              { id: "14", label: "14D" },
              { id: "30", label: "30D" },
              { id: "all", label: "All" },
            ] as { id: RangeFilter; label: string }[]
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className="chip"
              aria-pressed={range === r.id}
            >
              {r.label}
            </button>
          ))}

          <div className="ml-auto sm:ml-2 flex items-center rounded-[var(--radius)] border border-border bg-card p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("charts")}
              className={`inline-flex items-center gap-1 rounded-[calc(var(--radius)-2px)] px-2.5 py-1 text-xs font-medium ${
                viewMode === "charts" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" /> Graphs
            </button>
            <button
              type="button"
              onClick={() => setViewMode("sheet")}
              className={`inline-flex items-center gap-1 rounded-[calc(var(--radius)-2px)] px-2.5 py-1 text-xs font-medium ${
                viewMode === "sheet" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" /> Sheet
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={handleCopyTsv} disabled={totalLogsCount === 0}>
            <Copy className="mr-1 h-3.5 w-3.5" /> Copy Sheet
          </Button>
          <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={onExportCsv} disabled={totalLogsCount === 0}>
            <FileSpreadsheet className="mr-1 h-3.5 w-3.5" /> CSV
          </Button>
          <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={onExportJson}>
            <Download className="mr-1 h-3.5 w-3.5" /> JSON
          </Button>
          <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => fileInputRef.current?.click()}>
            <Upload className="mr-1 h-3.5 w-3.5" /> Restore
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

      {/* Period Summary KPIs (includes Daily TDEE, Deficit, Protein, Steps, Workouts) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 min-w-0">
        <div className="rounded-[var(--radius)] border border-border bg-card p-3 min-w-0">
          <p className="meta">Avg Intake</p>
          <p className="font-mono text-xl font-bold tabular-nums mt-0.5">
            {kpis.avgCals !== null ? kpis.avgCals : "--"}
          </p>
          <p className="text-[11px] text-muted-foreground">Target {plan.targetCalories}</p>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-card p-3 min-w-0">
          <p className="meta">Avg Daily TDEE</p>
          <p className="font-mono text-xl font-bold tabular-nums mt-0.5">
            {kpis.avgTdee !== null ? kpis.avgTdee : "--"}
          </p>
          <p className="text-[11px] text-muted-foreground">Formula {plan.tdee}</p>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-card p-3 min-w-0">
          <p className="meta">Avg Balance</p>
          <p
            className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${
              kpis.avgDeficit !== null && kpis.avgDeficit <= 0
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-amber-600"
            }`}
          >
            {kpis.avgDeficit !== null ? `${kpis.avgDeficit > 0 ? "+" : ""}${kpis.avgDeficit}` : "--"}
          </p>
          <p className="text-[11px] text-muted-foreground">kcal/day vs TDEE</p>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-card p-3 min-w-0">
          <p className="meta">Avg Protein</p>
          <p className="font-mono text-xl font-bold tabular-nums mt-0.5">
            {kpis.avgProt !== null ? `${kpis.avgProt}g` : "--"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {kpis.proteinHitRate !== null ? `${kpis.proteinHitRate}% optimal` : `Goal ${plan.proteinGrams}g`}
          </p>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-card p-3 min-w-0">
          <p className="meta">Avg Steps</p>
          <p className="font-mono text-xl font-bold tabular-nums mt-0.5">
            {kpis.avgSteps !== null ? kpis.avgSteps.toLocaleString() : "--"}
          </p>
          <p className="text-[11px] text-muted-foreground">Workout: {kpis.totalWorkoutMin}m</p>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-card p-3 min-w-0">
          <p className="meta">Latest Weight</p>
          <p className="font-mono text-xl font-bold tabular-nums mt-0.5">
            {kpis.latestWeight !== null ? formatWeightValue(kpis.latestWeight, profile.unitWeight, 1) : "--"}
          </p>
          <p className="text-[11px] text-muted-foreground">{kpis.loggedCount} logged day(s)</p>
        </div>
      </div>

      {/* EXCEL / SPREADSHEET REPORT VIEW */}
      {viewMode === "sheet" && (
        <section className="rounded-[var(--radius)] border border-border bg-card overflow-hidden min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h3 className="font-heading text-sm font-semibold flex items-center gap-2">
              <Table2 className="h-4 w-4 text-signal" />
              Spreadsheet Report ({sortedRows.length} days)
            </h3>
            <span className="meta">Scroll sideways on mobile · Tap row to edit</span>
          </div>

          {sortedRows.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-muted-foreground">No rows yet for this timeframe.</p>
              {totalLogsCount === 0 && (
                <Button type="button" variant="outline" size="sm" onClick={onSeedSample}>
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Load 14-Day Sample
                </Button>
              )}
            </div>
          ) : (
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-border bg-muted/60 text-muted-foreground">
                    <th className="sticky left-0 z-10 bg-muted/95 px-3 py-2.5 font-semibold">Date</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Wt ({profile.unitWeight})</th>
                    <th className="px-3 py-2.5 text-right font-semibold">7d Avg</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Intake</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Target</th>
                    <th className="px-3 py-2.5 text-right font-semibold">TDEE Today</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Deficit / Bal</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Protein</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Steps</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Workout</th>
                    {customFields.map((f) => (
                      <th key={f.id} className="px-3 py-2.5 text-right font-semibold">
                        {f.label}
                        {f.unit ? ` (${f.unit})` : ""}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right font-semibold">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[...sortedRows].reverse().map(({ log, summary, rolling7d }) => {
                    const wt =
                      log.weightKg !== undefined
                        ? (profile.unitWeight === "kg" ? log.weightKg : kgToLbs(log.weightKg)).toFixed(1)
                        : "--";
                    const avgWt =
                      rolling7d !== null
                        ? (profile.unitWeight === "kg" ? rolling7d : kgToLbs(rolling7d)).toFixed(1)
                        : "--";
                    const bal = summary.intakeCalories > 0 ? summary.netBalanceVsRealBurn : null;
                    return (
                      <tr key={log.date} className="hover:bg-muted/30">
                        <td className="sticky left-0 z-10 bg-card px-3 py-2 font-semibold whitespace-nowrap">
                          {log.date}
                        </td>
                        <td className="px-3 py-2 text-right">{wt}</td>
                        <td className="px-3 py-2 text-right text-muted-foreground">{avgWt}</td>
                        <td className="px-3 py-2 text-right font-semibold">{summary.intakeCalories}</td>
                        <td className="px-3 py-2 text-right text-muted-foreground">{summary.targetCaloriesForDay}</td>
                        <td className="px-3 py-2 text-right">{summary.estimatedRealBurnToday}</td>
                        <td
                          className={`px-3 py-2 text-right font-semibold ${
                            bal === null
                              ? "text-muted-foreground"
                              : bal <= 0
                                ? "text-emerald-700 dark:text-emerald-400"
                                : "text-amber-600"
                          }`}
                        >
                          {bal === null ? "--" : `${bal > 0 ? "+" : ""}${bal}`}
                        </td>
                        <td
                          className={`px-3 py-2 text-right ${
                            summary.hitOptimalProtein ? "text-emerald-700 dark:text-emerald-400 font-semibold" : ""
                          }`}
                        >
                          {summary.intakeProtein}g
                        </td>
                        <td className="px-3 py-2 text-right">
                          {log.steps !== undefined ? log.steps.toLocaleString() : "--"}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {summary.loggedActivityMinutes > 0
                            ? `${summary.loggedActivityMinutes}m (${summary.loggedActivityKcal})`
                            : "--"}
                        </td>
                        {customFields.map((f) => {
                          const v = log.customValues?.[f.id];
                          return (
                            <td key={f.id} className="px-3 py-2 text-right">
                              {v === undefined ? "--" : typeof v === "boolean" ? (v ? "Yes" : "No") : v}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => onJumpToDate(log.date)}
                            className="underline underline-offset-2 text-foreground hover:text-signal"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-border bg-muted/50 font-semibold">
                    <td className="sticky left-0 z-10 bg-muted/95 px-3 py-2.5">Period Avg</td>
                    <td className="px-3 py-2.5 text-right">
                      {kpis.latestWeight !== null
                        ? (profile.unitWeight === "kg" ? kpis.latestWeight : kgToLbs(kpis.latestWeight)).toFixed(1)
                        : "--"}
                    </td>
                    <td className="px-3 py-2.5 text-right">--</td>
                    <td className="px-3 py-2.5 text-right">{kpis.avgCals ?? "--"}</td>
                    <td className="px-3 py-2.5 text-right">{plan.targetCalories}</td>
                    <td className="px-3 py-2.5 text-right">{kpis.avgTdee ?? "--"}</td>
                    <td className="px-3 py-2.5 text-right">
                      {kpis.avgDeficit !== null ? `${kpis.avgDeficit > 0 ? "+" : ""}${kpis.avgDeficit}` : "--"}
                    </td>
                    <td className="px-3 py-2.5 text-right">{kpis.avgProt !== null ? `${kpis.avgProt}g` : "--"}</td>
                    <td className="px-3 py-2.5 text-right">
                      {kpis.avgSteps !== null ? kpis.avgSteps.toLocaleString() : "--"}
                    </td>
                    <td className="px-3 py-2.5 text-right">{kpis.totalWorkoutMin}m tot</td>
                    {customFields.map((f) => (
                      <td key={f.id} className="px-3 py-2.5 text-right">--</td>
                    ))}
                    <td className="px-3 py-2.5" />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      )}

      {/* GRAPHS VIEW */}
      {viewMode === "charts" && chartRows.length >= 2 && (
        <div className="grid gap-4 lg:grid-cols-2 min-w-0">
          {/* 1. Intake vs Daily TDEE & Target */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-4 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-semibold">Intake vs Daily TDEE &amp; Target</h3>
              <span className="meta">Bars: Intake · Red line: Est. TDEE · Dashed: Target</span>
            </div>
            <svg viewBox="0 0 420 150" className="w-full h-36 overflow-hidden" role="img" aria-label="Calorie intake vs TDEE chart">
              <line
                x1="0"
                x2="420"
                y1={130 - (plan.targetCalories / maxCal) * 115}
                y2={130 - (plan.targetCalories / maxCal) * 115}
                stroke="currentColor"
                strokeOpacity="0.45"
                strokeDasharray="4 3"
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
                    <title>{`${row.log.date}: Intake ${row.summary.intakeCalories} kcal · TDEE ${row.summary.estimatedRealBurnToday} kcal · Balance ${row.summary.netBalanceVsRealBurn}`}</title>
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
                        x={Math.min(402, Math.max(18, x + barW / 2))}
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
              {/* Polyline of actual daily TDEE (reflecting steps & workouts!) */}
              <path
                d={chartRows
                  .map((row, idx) => {
                    const slotW = 420 / chartRows.length;
                    const cx = idx * slotW + slotW / 2;
                    const cy = 130 - (row.summary.estimatedRealBurnToday / maxCal) * 115;
                    return `${idx === 0 ? "M" : "L"}${cx.toFixed(1)},${cy.toFixed(1)}`;
                  })
                  .join(" ")}
                fill="none"
                stroke="var(--signal)"
                strokeWidth="2"
              />
            </svg>
          </section>

          {/* 2. Protein vs Optimal & 0.8 RDA */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-4 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-semibold">Protein vs Optimal &amp; 0.8 RDA Floor</h3>
              <span className="meta">Optimal: {plan.proteinGrams}g · RDA: {plan.rdaMinimumGrams}g</span>
            </div>
            <svg viewBox="0 0 420 150" className="w-full h-36 overflow-hidden" role="img" aria-label="Protein intake history chart">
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
                        x={Math.min(402, Math.max(18, x + barW / 2))}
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

          {/* 3. Daily Deficit / Surplus Bars */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-4 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-semibold">Daily Deficit / Surplus (Intake − TDEE)</h3>
              <span className="meta">Below 0 = Fat-loss deficit · Above 0 = Surplus</span>
            </div>
            <svg viewBox="0 0 420 150" className="w-full h-36 overflow-hidden" role="img" aria-label="Daily calorie deficit and surplus chart">
              <line x1="0" x2="420" y1="70" y2="70" stroke="var(--border)" strokeWidth="1.5" />
              {chartRows.map((row, idx) => {
                const slotW = 420 / chartRows.length;
                const barW = Math.max(4, Math.min(20, slotW * 0.68));
                const x = idx * slotW + (slotW - barW) / 2;
                const diff = row.summary.intakeCalories > 0 ? row.summary.netBalanceVsRealBurn : 0;
                const clamped = Math.max(-900, Math.min(900, diff));
                const barH = (Math.abs(clamped) / 900) * 56;
                const y = clamped <= 0 ? 70 : 70 - barH;
                return (
                  <g key={row.log.date}>
                    <title>{`${row.log.date}: ${diff > 0 ? "+" : ""}${diff} kcal vs TDEE`}</title>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(2, barH)}
                      rx={2}
                      fill={clamped <= 0 ? "var(--chart-3)" : "var(--signal)"}
                      fillOpacity={row.summary.intakeCalories > 0 ? 0.85 : 0.15}
                    />
                    {(idx === 0 || idx === chartRows.length - 1 || idx === Math.floor(chartRows.length / 2)) && (
                      <text
                        x={Math.min(402, Math.max(18, x + barW / 2))}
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

          {/* 4. Daily Steps & Workout Sessions */}
          <section className="rounded-[var(--radius)] border border-border bg-card p-4 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-semibold">Daily Steps &amp; Workouts</h3>
              <span className="meta">Dashed: {profile.baselineSteps.toLocaleString()} baseline · Dot: workout</span>
            </div>
            <svg viewBox="0 0 420 150" className="w-full h-36 overflow-hidden" role="img" aria-label="Daily steps and workout chart">
              <line
                x1="0"
                x2="420"
                y1={130 - (profile.baselineSteps / maxSteps) * 115}
                y2={130 - (profile.baselineSteps / maxSteps) * 115}
                stroke="currentColor"
                strokeOpacity="0.4"
                strokeDasharray="4 3"
              />
              {chartRows.map((row, idx) => {
                const slotW = 420 / chartRows.length;
                const barW = Math.max(4, Math.min(20, slotW * 0.68));
                const x = idx * slotW + (slotW - barW) / 2;
                const steps = row.log.steps ?? 0;
                const h = (steps / maxSteps) * 115;
                const y = 130 - h;
                return (
                  <g key={row.log.date}>
                    <title>{`${row.log.date}: ${steps.toLocaleString()} steps${row.summary.loggedActivityMinutes > 0 ? ` · ${row.summary.loggedActivityMinutes}m workout` : ""}`}</title>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(2, h)}
                      rx={2}
                      fill="currentColor"
                      fillOpacity={steps > 0 ? 0.8 : 0.15}
                    />
                    {row.summary.loggedActivityMinutes > 0 && (
                      <circle cx={x + barW / 2} cy={Math.max(8, y - 6)} r="3.5" fill="var(--signal)" />
                    )}
                    {(idx === 0 || idx === chartRows.length - 1 || idx === Math.floor(chartRows.length / 2)) && (
                      <text
                        x={Math.min(402, Math.max(18, x + barW / 2))}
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

          {/* 5. Weight Trend Chart */}
          {weightPoints.pts.length >= 2 && (
            <section className="rounded-[var(--radius)] border border-border bg-card p-4 space-y-3 lg:col-span-2 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading text-sm font-semibold">
                  Body Weight &amp; 7-Day Rolling Average ({profile.unitWeight})
                </h3>
                <span className="meta">Dots: daily weigh-in · Line: 7-day rolling avg</span>
              </div>
              <svg viewBox="0 0 840 150" className="w-full h-36 overflow-hidden" role="img" aria-label="Body weight trend chart">
                {(() => {
                  const span = Math.max(0.5, weightPoints.maxW - weightPoints.minW);
                  const toX = (idx: number) =>
                    chartRows.length <= 1 ? 420 : 38 + (idx / (chartRows.length - 1)) * 782;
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
                            <line x1="36" x2="826" y1={y} y2={y} stroke="var(--border)" strokeDasharray="3 3" />
                            <text x="2" y={y + 3} fontSize="10" fill="var(--muted-foreground)" className="font-mono">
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

      {/* Chronological Cards List (shown in Graphs mode) */}
      {viewMode === "charts" && (
        <section className="rounded-[var(--radius)] border border-border bg-card overflow-hidden min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h3 className="font-heading text-sm font-semibold flex items-center gap-2">
              <History className="h-4 w-4 text-signal" />
              Daily Log ({sortedRows.length})
            </h3>
            <span className="meta">Tap Edit to modify any day</span>
          </div>

          {sortedRows.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                No daily history logged for this timeframe yet. Log meals, steps, or morning weight on Today.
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
                  <div key={log.date} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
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

                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground font-mono tabular-nums">
                        <span>
                          Eat: <strong className="text-foreground">{summary.intakeCalories}</strong>/{summary.targetCaloriesForDay}
                        </span>
                        <span>
                          TDEE: <strong className="text-foreground">{summary.estimatedRealBurnToday}</strong>
                        </span>
                        <span
                          className={
                            summary.netBalanceVsRealBurn <= 0
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-amber-600"
                          }
                        >
                          Bal: {summary.netBalanceVsRealBurn > 0 ? "+" : ""}
                          {summary.netBalanceVsRealBurn}
                        </span>
                        <span>
                          Pro: <strong className="text-foreground">{summary.intakeProtein}g</strong>/{plan.proteinGrams}g
                        </span>
                        {log.steps !== undefined && <span>Steps: {log.steps.toLocaleString()}</span>}
                        {summary.loggedActivityMinutes > 0 && (
                          <span>Workout: {summary.loggedActivityMinutes}m ({summary.loggedActivityKcal} kcal)</span>
                        )}
                      </div>

                      {customSummary.length > 0 && (
                        <p className="text-xs text-muted-foreground break-words">{customSummary.join(" · ")}</p>
                      )}
                      {log.notes && (
                        <p className="text-xs italic text-muted-foreground border-l-2 border-signal/50 pl-2 break-words">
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
      )}
    </div>
  );
}
