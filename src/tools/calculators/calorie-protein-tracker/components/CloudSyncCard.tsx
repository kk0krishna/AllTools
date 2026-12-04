"use client";

import { Cloud, CloudOff, Loader2, LogIn, LogOut, RefreshCw, RotateCcw } from "lucide-react";
import type { User } from "firebase/auth";
import { Button } from "@/components/ui/button";
import type { CloudSyncStatus } from "../storage";

export interface CloudSyncProps {
  isAvailable: boolean;
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: number | null;
  syncError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<boolean>;
  onRestoreFromCloud: () => Promise<{ ok: boolean; message: string }>;
}

interface CloudSyncCardProps extends CloudSyncProps {
  mode?: "panel" | "compact";
  onNotify: (msg: string) => void;
}

export function CloudSyncCard({
  mode = "panel",
  isAvailable,
  user,
  authLoading,
  authError,
  syncStatus,
  lastSyncedAt,
  syncError,
  onSignIn,
  onSignOut,
  onSyncNow,
  onRestoreFromCloud,
  onNotify,
}: CloudSyncCardProps) {
  if (!isAvailable) return null;

  const syncedTimeText = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : null;

  if (mode === "compact") {
    if (authLoading) return null;
    if (user) {
      return (
        <div className="flex items-center justify-between gap-2 rounded-[var(--radius)] border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
          <span className="truncate text-emerald-800 dark:text-emerald-300">
            Signed in as <strong>{user.email || user.displayName}</strong>
            {syncStatus === "syncing" ? " · Syncing..." : ""}
          </span>
          <button
            type="button"
            onClick={async () => {
              const res = await onRestoreFromCloud();
              onNotify(res.message);
            }}
            className="shrink-0 font-medium underline underline-offset-2"
          >
            Recover
          </button>
        </div>
      );
    }

    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius)] border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
        <span className="text-muted-foreground">
          Tracked before? Sign in to recover &amp; sync across devices.
        </span>
        <Button type="button" variant="outline" size="sm" className="h-8 text-xs shrink-0" onClick={onSignIn}>
          <LogIn className="mr-1.5 h-3.5 w-3.5" /> Sign in with Google
        </Button>
      </div>
    );
  }

  return (
    <section className="rounded-[var(--radius)] border border-border bg-card p-4 sm:p-5 space-y-3 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-heading text-base font-semibold flex items-center gap-2">
            {user ? (
              <Cloud className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <CloudOff className="h-4 w-4 text-muted-foreground shrink-0" />
            )}
            Cloud Backup &amp; Cross-Device Sync
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {user
              ? `Signed in as ${user.displayName ? `${user.displayName} (${user.email})` : user.email}. Changes sync automatically across phone and desktop.`
              : "Sign in with Google to save your profiles, food logs, steps, and custom trackers to the cloud and recover them on any device."}
          </p>
        </div>

        {user && (
          <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-[11px] shrink-0">
            {syncStatus === "syncing"
              ? "Syncing..."
              : syncStatus === "error"
                ? "Sync error"
                : syncedTimeText
                  ? `Synced ${syncedTimeText}`
                  : "Connected"}
          </span>
        )}
      </div>

      {(authError || syncError) && (
        <p className="rounded-[var(--radius)] border border-signal/40 bg-signal/10 px-3 py-2 text-xs text-signal">
          {authError || syncError}
        </p>
      )}

      {authLoading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-1">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking sign-in status...
        </div>
      ) : user ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 text-xs"
            disabled={syncStatus === "syncing"}
            onClick={async () => {
              const ok = await onSyncNow();
              onNotify(ok ? "Synced latest progress to cloud." : "Sync failed. Check connection.");
            }}
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${syncStatus === "syncing" ? "animate-spin" : ""}`} />
            Sync Now
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 text-xs"
            disabled={syncStatus === "syncing"}
            onClick={async () => {
              const res = await onRestoreFromCloud();
              onNotify(res.message);
            }}
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Recover from Cloud
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 text-xs text-muted-foreground hover:text-destructive ml-auto"
            onClick={async () => {
              await onSignOut();
              onNotify("Signed out. Local data remains saved on this device.");
            }}
          >
            <LogOut className="mr-1.5 h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      ) : (
        <Button type="button" className="h-10 text-xs" onClick={onSignIn}>
          <LogIn className="mr-1.5 h-4 w-4" /> Sign in with Google to Sync &amp; Recover
        </Button>
      )}
    </section>
  );
}
