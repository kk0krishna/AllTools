"use client";

import { useState } from "react";
import { Bell, BellOff, Download, Share, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { ReminderSettings, ReminderSlotId } from "../types";

interface InstallAndRemindersCardProps {
  mode: "banner" | "panel";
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
  onNotify: (msg: string) => void;
}

export function InstallAndRemindersCard({
  mode,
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
  onNotify,
}: InstallAndRemindersCardProps) {
  const [showManualInstall, setShowManualInstall] = useState(false);

  const handleInstallClick = async () => {
    const res = await onTriggerInstall();
    if (res === "accepted") {
      onNotify("App installed! Look for Calorie & Protein on your home screen.");
    } else if (res === "manual") {
      setShowManualInstall((v) => !v);
    }
  };

  const handleEnableNotifications = async () => {
    const perm = await onRequestNotifications();
    if (perm === "granted") {
      onNotify("Daily reminders enabled.");
    } else if (perm === "denied") {
      onNotify("Notifications are blocked in browser site settings.");
    } else if (perm === "unsupported") {
      onNotify("Browser notifications are not supported here; in-app nudges stay active.");
    }
  };

  if (mode === "banner") {
    const showInstall = !isStandalone && !installPromptDismissed;
    const showNotify = notificationPermission !== "granted" && notificationPermission !== "unsupported" && !reminders.enabled;
    if (!showInstall && !showNotify) return null;

    return (
      <div className="rounded-[var(--radius)] border border-border bg-card p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <Smartphone className="h-4 w-4 text-signal shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold">
                {showInstall ? "Install this tracker as its own app" : "Turn on daily tracking reminders"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {showInstall
                  ? "Opens straight to Today offline, keeps your history safe, and supports quick check-in nudges."
                  : "Get gentle nudges for morning weigh-in, lunch, and evening protein."}
              </p>
            </div>
          </div>
          {showInstall && (
            <button
              type="button"
              onClick={onDismissInstall}
              className="text-muted-foreground hover:text-foreground p-1"
              aria-label="Dismiss install banner"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {showInstall && (
            <Button type="button" size="sm" className="h-8 text-xs" onClick={handleInstallClick}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              {canNativeInstall ? "Install App" : "Add to Home Screen"}
            </Button>
          )}
          {showNotify && (
            <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={handleEnableNotifications}>
              <Bell className="mr-1.5 h-3.5 w-3.5" /> Allow Reminders
            </Button>
          )}
        </div>

        {showManualInstall && (
          <div className="rounded-[var(--radius)] bg-muted/60 p-2.5 text-[11px] text-muted-foreground flex items-start gap-2">
            <Share className="h-3.5 w-3.5 shrink-0 mt-0.5 text-foreground" />
            <span>
              {isIos
                ? "In Safari on iPhone/iPad: tap the Share button at the bottom, then choose \"Add to Home Screen\"."
                : "In your browser menu (⋮), tap \"Install App\" or \"Add to Home screen\"."}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Full panel inside Plan tab
  return (
    <section className="rounded-[var(--radius)] border border-border bg-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-semibold flex items-center gap-2">
            <Bell className="h-4 w-4 text-signal" />
            App Install &amp; Daily Reminders
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Install as a standalone sub-tool app and configure meal or weigh-in nudges.
          </p>
        </div>

        {!isStandalone ? (
          <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={handleInstallClick}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            {canNativeInstall ? "Install App" : "Install Guide"}
          </Button>
        ) : (
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
            Running as Installed App
          </span>
        )}
      </div>

      {showManualInstall && !isStandalone && (
        <div className="rounded-[var(--radius)] border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
          {isIos
            ? "On iPhone/iPad Safari: tap Share → Add to Home Screen."
            : "In Chrome/Edge: open the browser menu (⋮) and select Install App / Add to Home Screen."}
        </div>
      )}

      {/* Notification Permission & Master Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] border border-border bg-background p-3">
        <div className="flex items-center gap-2.5">
          {notificationPermission === "granted" && reminders.enabled ? (
            <Bell className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <BellOff className="h-4 w-4 text-muted-foreground shrink-0" />
          )}
          <div>
            <p className="text-sm font-medium">Daily Check-In Reminders</p>
            <p className="text-[11px] text-muted-foreground">
              {notificationPermission === "denied"
                ? "Blocked in browser settings (in-app nudges still work)."
                : notificationPermission === "granted"
                  ? "Browser notifications allowed."
                  : "Tap to allow browser notifications."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {notificationPermission !== "granted" ? (
            <Button type="button" size="sm" className="h-8 text-xs" onClick={handleEnableNotifications}>
              Allow
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={async () => {
                  const ok = await onSendTestNotification();
                  onNotify(ok ? "Test notification sent." : "Notification blocked by browser.");
                }}
              >
                Test
              </Button>
              <Switch
                checked={reminders.enabled}
                onCheckedChange={(checked) => onUpdateReminders({ enabled: checked })}
                aria-label="Enable daily reminders"
              />
            </>
          )}
        </div>
      </div>

      {/* 4 Configurable Reminder Slots */}
      <div className="grid gap-2 sm:grid-cols-2 min-w-0">
        {reminders.slots.map((slot) => (
          <div
            key={slot.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius)] border border-border bg-background px-3 py-2.5 min-w-0"
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold truncate">{slot.label}</p>
              <p className="text-[11px] text-muted-foreground truncate">{slot.body}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Input
                type="time"
                value={slot.time}
                onChange={(e) => onUpdateSlotTime(slot.id, e.target.value)}
                className="h-8 w-[96px] font-mono text-xs"
                aria-label={`${slot.label} time`}
              />
              <Switch
                checked={slot.enabled}
                onCheckedChange={() => onToggleSlot(slot.id)}
                aria-label={`Toggle ${slot.label}`}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
