"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  BookOpen,
  CalendarCheck2,
  Cloud,
  CloudOff,
  Download,
  History,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { formatWeightValue } from "./engine";
import { useCalorieTracker, usePwaInstall } from "./storage";
import { OnboardingWizard } from "./components/OnboardingWizard";
import { TodayTracker } from "./components/TodayTracker";
import { ProfilePlanner } from "./components/ProfilePlanner";
import { HistoryView } from "./components/HistoryView";
import { EnergyGuidePanel } from "./components/EnergyGuidePanel";
import type { CloudSyncProps } from "./components/CloudSyncCard";

type TabId = "today" | "history" | "planner" | "guide";

export function CalorieProteinTracker() {
  const t = useCalorieTracker();
  const pwa = usePwaInstall(t.isClient);
  const [activeTab, setActiveTab] = useState<TabId>("today");
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const cloudSyncProps: CloudSyncProps = {
    isAvailable: t.cloudSync.isAvailable,
    user: t.cloudSync.user,
    authLoading: t.cloudSync.authLoading,
    authError: t.cloudSync.authError,
    syncStatus: t.cloudSync.syncStatus,
    lastSyncedAt: t.cloudSync.lastSyncedAt,
    syncError: t.cloudSync.syncError,
    onSignIn: t.cloudSync.signInWithGoogle,
    onSignOut: t.cloudSync.signOut,
    onSyncNow: t.cloudSync.syncNow,
    onRestoreFromCloud: t.cloudSync.restoreFromCloud,
  };

  if (!t.isClient) {
    return (
      <div className="space-y-4 -mt-4 sm:-mt-6" aria-busy="true">
        <div className="h-14 w-full animate-pulse rounded-[var(--radius)] bg-muted" />
        <div className="h-44 w-full animate-pulse rounded-[var(--radius)] bg-muted" />
        <div className="h-72 w-full animate-pulse rounded-[var(--radius)] bg-muted" />
      </div>
    );
  }

  // First-run personalized intro & setup wizard
  if (!t.state.onboardingCompleted) {
    return (
      <div className="-mt-4 sm:-mt-6">
        <OnboardingWizard
          initialProfile={t.activeProfile}
          canNativeInstall={pwa.canNativeInstall}
          isStandalone={pwa.isStandalone}
          isIos={pwa.isIos}
          notificationPermission={t.notificationPermission}
          cloudSync={cloudSyncProps}
          onTriggerInstall={pwa.triggerInstall}
          onRequestNotifications={t.requestNotificationPermission}
          onComplete={(patch) => {
            t.completeOnboarding(patch);
            setActiveTab("today");
            setToast("Personal targets saved! Log your first meal anytime.");
          }}
          onSkipWithExample={() => {
            t.completeOnboarding();
            setActiveTab("today");
          }}
          onNotify={setToast}
        />
      </div>
    );
  }

  const tabs: { id: TabId; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "today", label: "Today", shortLabel: "Today", icon: CalendarCheck2 },
    { id: "history", label: "History & Trends", shortLabel: "Trends", icon: History },
    { id: "planner", label: "Plan & Sync", shortLabel: "Plan", icon: SlidersHorizontal },
    { id: "guide", label: "Energy Math", shortLabel: "Math", icon: BookOpen },
  ];

  const greetingName =
    t.activeProfile.name && t.activeProfile.name !== "My Daily Plan"
      ? t.activeProfile.name
      : "Daily Tracker";

  return (
    <div className="w-full max-w-full min-w-0 overflow-x-clip space-y-4 sm:space-y-5 -mt-4 sm:-mt-6 pb-24 md:pb-6">
      {/* Compact Mobile-First Header */}
      <header className="flex items-center justify-between gap-2 border-b border-border pb-3 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-heading text-lg sm:text-xl font-bold tracking-tight truncate">
              {greetingName}
            </h1>
            <span className="meta hidden sm:inline shrink-0">
              · {t.plan.targetCalories} kcal · {t.plan.proteinGrams}g P
            </span>
          </div>
          <p className="meta truncate">
            {formatWeightValue(t.activeProfile.weightKg, t.activeProfile.unitWeight, 1)} · TDEE{" "}
            {t.plan.tdee} · PAL ×{t.plan.pal}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {t.cloudSync.isAvailable && (
            <button
              type="button"
              onClick={() => {
                if (!t.cloudSync.user) {
                  void t.cloudSync.signInWithGoogle();
                } else {
                  setActiveTab("planner");
                }
              }}
              className="inline-flex h-9 items-center gap-1 rounded-[var(--radius)] border border-border bg-card px-2.5 text-xs font-medium hover:border-foreground/50 transition-colors"
              title={
                t.cloudSync.user
                  ? `Synced (${t.cloudSync.user.email || t.cloudSync.user.displayName})`
                  : "Sign in to sync & recover progress"
              }
            >
              {t.cloudSync.user ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">
                    {t.cloudSync.syncStatus === "syncing" ? "Syncing" : "Synced"}
                  </span>
                </>
              ) : (
                <>
                  <CloudOff className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Sync</span>
                </>
              )}
            </button>
          )}

          {!pwa.isStandalone && (
            <button
              type="button"
              onClick={async () => {
                const outcome = await pwa.triggerInstall();
                if (outcome === "manual") {
                  setActiveTab("planner");
                  setToast(
                    pwa.isIos
                      ? "Tap Share → Add to Home Screen in Safari."
                      : "Use browser menu (⋮) → Install App.",
                  );
                }
              }}
              className="inline-flex h-9 items-center gap-1 rounded-[var(--radius)] border border-border bg-card px-2.5 text-xs font-medium hover:border-foreground/50 transition-colors"
              title="Install Calorie & Protein Tracker as an app"
            >
              <Download className="h-3.5 w-3.5 text-signal" />
              <span className="hidden sm:inline">Install</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab("planner")}
            className="inline-flex h-9 items-center gap-1 rounded-[var(--radius)] border border-border bg-card px-2.5 text-xs font-medium hover:border-foreground/50 transition-colors"
            title="Daily reminders & plan settings"
            aria-label="Open plan and reminder settings"
          >
            <Bell
              className={`h-3.5 w-3.5 ${
                t.reminders.enabled && t.notificationPermission === "granted"
                  ? "text-emerald-600"
                  : "text-muted-foreground"
              }`}
            />
            <span className="hidden sm:inline">
              {t.reminders.enabled && t.notificationPermission === "granted" ? "Reminders On" : "Remind"}
            </span>
          </button>
        </div>
      </header>

      {/* Desktop / Tablet Segmented Tab Bar */}
      <nav
        aria-label="Tracker navigation"
        className="hidden md:flex items-center gap-1.5"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-[var(--radius)] border px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-foreground/50 hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* In-App Due Reminder Banner */}
      {t.dueReminder && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[var(--radius)] border border-signal/40 bg-signal/10 px-3.5 py-2.5 text-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4 w-4 text-signal shrink-0" />
            <p className="truncate">
              <strong>{t.dueReminder.label}:</strong> {t.dueReminder.body}
            </p>
          </div>
          <button
            type="button"
            onClick={t.dismissDueReminder}
            className="text-muted-foreground hover:text-foreground p-1 shrink-0"
            aria-label="Dismiss reminder"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Active Screen */}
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
          motivation={t.motivation}
          rollingWeight7d={t.rollingWeight7d}
          quickFoods={t.state.quickFoods}
          customFields={t.state.customFields}
          canNativeInstall={pwa.canNativeInstall}
          isStandalone={pwa.isStandalone}
          isIos={pwa.isIos}
          installPromptDismissed={t.state.installPromptDismissed}
          reminders={t.reminders}
          notificationPermission={t.notificationPermission}
          onTriggerInstall={pwa.triggerInstall}
          onDismissInstall={t.dismissInstallPrompt}
          onRequestNotifications={t.requestNotificationPermission}
          onSendTestNotification={t.sendTestNotification}
          onUpdateReminders={t.updateReminders}
          onToggleSlot={t.toggleReminderSlot}
          onUpdateSlotTime={t.updateReminderSlotTime}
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
          onAddCustomField={t.addCustomField}
          onRemoveCustomField={t.removeCustomField}
          onNotify={setToast}
          onOpenPlanner={() => setActiveTab("planner")}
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
          cloudSync={cloudSyncProps}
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

      {activeTab === "planner" && (
        <ProfilePlanner
          profiles={t.state.profiles}
          activeProfile={t.activeProfile}
          plan={t.plan}
          canNativeInstall={pwa.canNativeInstall}
          isStandalone={pwa.isStandalone}
          isIos={pwa.isIos}
          reminders={t.reminders}
          notificationPermission={t.notificationPermission}
          cloudSync={cloudSyncProps}
          onTriggerInstall={pwa.triggerInstall}
          onRequestNotifications={t.requestNotificationPermission}
          onSendTestNotification={t.sendTestNotification}
          onUpdateReminders={t.updateReminders}
          onToggleSlot={t.toggleReminderSlot}
          onUpdateSlotTime={t.updateReminderSlotTime}
          onReopenOnboarding={t.reopenOnboarding}
          onUpdateProfile={t.updateActiveProfile}
          onSwitchProfile={t.switchProfile}
          onCreateProfile={t.createProfile}
          onDeleteProfile={t.deleteProfile}
          onNotify={setToast}
          onDoneToToday={() => setActiveTab("today")}
        />
      )}

      {activeTab === "guide" && (
        <EnergyGuidePanel profile={t.activeProfile} plan={t.plan} />
      )}

      {/* Sticky Thumb-Zone Bottom Dock on Small Mobile Screens */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-border bg-card/95 backdrop-blur md:hidden"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-medium transition-colors ${
                active ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {active && (
                <span aria-hidden className="absolute top-0 inset-x-4 h-0.5 bg-signal" />
              )}
              <Icon className={`h-4 w-4 ${active ? "text-signal" : ""}`} />
              <span>{tab.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 md:bottom-6 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-xs font-medium text-background shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
