"use client";

import { useEffect, useState } from "react";
import { BookOpen, CalendarCheck2, History, SlidersHorizontal } from "lucide-react";
import { formatWeightValue } from "./engine";
import { useCalorieTracker } from "./storage";
import { TodayTracker } from "./components/TodayTracker";
import { ProfilePlanner } from "./components/ProfilePlanner";
import { HistoryView } from "./components/HistoryView";
import { EnergyGuidePanel } from "./components/EnergyGuidePanel";

type TabId = "today" | "planner" | "history" | "guide";

export function CalorieProteinTracker() {
  const t = useCalorieTracker();
  const [activeTab, setActiveTab] = useState<TabId>("today");
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  if (!t.isClient) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-12 w-full animate-pulse rounded-[var(--radius)] bg-muted" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-44 animate-pulse rounded-[var(--radius)] bg-muted" />
          <div className="h-44 animate-pulse rounded-[var(--radius)] bg-muted" />
        </div>
        <div className="h-80 w-full animate-pulse rounded-[var(--radius)] bg-muted" />
      </div>
    );
  }

  const tabs: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "today", label: "Daily Log", icon: CalendarCheck2 },
    { id: "planner", label: "Plan & Targets", icon: SlidersHorizontal },
    { id: "history", label: "History & Calibration", icon: History },
    { id: "guide", label: "Energy Math", icon: BookOpen },
  ];

  return (
    <div className="space-y-6">
      {/* Compact Active Plan Banner + Tab Navigation */}
      <div className="flex flex-col gap-3 rounded-[var(--radius)] border border-border bg-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="font-heading text-sm font-semibold">{t.activeProfile.name}</span>
            <span className="meta">
              BMR {t.plan.bmr} · TDEE {t.plan.tdee} (×{t.plan.pal})
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
              Target: {t.plan.targetCalories} kcal · {t.plan.proteinGrams}g P
            </span>
            <span className="meta">
              Weight: {formatWeightValue(t.activeProfile.weightKg, t.activeProfile.unitWeight, 1)}
            </span>
          </div>
          <span className="meta">Saved locally in browser</span>
        </div>

        <nav
          aria-label="Calorie tracker sections"
          className="flex flex-wrap gap-1.5 border-t border-border pt-3"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-[var(--radius)] border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-foreground/50 hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {activeTab === "today" && (
        <TodayTracker
          profile={t.activeProfile}
          plan={t.plan}
          todayKey={t.todayKey}
          selectedDate={t.selectedDate}
          onSelectDate={t.setSelectedDate}
          logsMap={t.activeLogsMap}
          log={t.selectedLog}
          summary={t.dailySummary}
          rollingWeight7d={t.rollingWeight7d}
          quickFoods={t.state.quickFoods}
          customFields={t.state.customFields}
          onAddFood={(entry) => t.addFood(entry)}
          onRemoveFood={(id) => t.removeFood(id)}
          onCopyYesterday={() => t.copyFoodsFromPreviousDay()}
          onSetSteps={(steps) => t.setSteps(steps)}
          onAddActivity={(entry) => t.addActivity(entry)}
          onRemoveActivity={(id) => t.removeActivity(id)}
          onSetWeight={(w) => t.setDailyWeight(w)}
          onSetMeta={(patch) => t.setDailyMeta(patch)}
          onSetCustomFieldValue={(fid, val) => t.setCustomFieldValue(fid, val)}
          onAddQuickFood={t.addQuickFood}
          onRemoveQuickFood={t.removeQuickFood}
          onRestoreQuickFoods={t.restoreDefaultQuickFoods}
          onAddCustomField={t.addCustomField}
          onRemoveCustomField={t.removeCustomField}
          onNotify={setToast}
          onOpenPlanner={() => setActiveTab("planner")}
        />
      )}

      {activeTab === "planner" && (
        <ProfilePlanner
          profiles={t.state.profiles}
          activeProfile={t.activeProfile}
          plan={t.plan}
          onUpdateProfile={t.updateActiveProfile}
          onSwitchProfile={t.switchProfile}
          onCreateProfile={t.createProfile}
          onDeleteProfile={t.deleteProfile}
          onNotify={setToast}
          onDoneToToday={() => setActiveTab("today")}
        />
      )}

      {activeTab === "history" && (
        <HistoryView
          profile={t.activeProfile}
          plan={t.plan}
          todayKey={t.todayKey}
          logsMap={t.activeLogsMap}
          customFields={t.state.customFields}
          calibration={t.calibration}
          onJumpToDate={(dateKey) => {
            t.setSelectedDate(dateKey);
            setActiveTab("today");
          }}
          onDeleteDay={t.deleteDayLog}
          onApplyCalorieTarget={(target) => {
            t.updateActiveProfile({
              goal: "custom",
              customCalorieTarget: target,
              calorieDelta: target - t.plan.tdee,
            });
          }}
          onExportCsv={t.exportCsv}
          onExportJson={t.exportBackupJson}
          onImportJson={t.importBackupJson}
          onSeedSample={() => {
            t.seedSampleHistory();
            setToast("Loaded 14-day sample history for testing charts & calibration.");
          }}
          onClearHistory={t.clearActiveProfileHistory}
          onNotify={setToast}
        />
      )}

      {activeTab === "guide" && (
        <EnergyGuidePanel profile={t.activeProfile} plan={t.plan} />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-xs font-medium text-background shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
