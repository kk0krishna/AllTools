"use client";

import { useRef, useState } from "react";
import { Download, Upload, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { UserSettings } from "../types";
import { SOUND_PRESETS, initAudio, playNotificationSound } from "../utils";

interface Props {
  settings: UserSettings;
  onChange: (next: UserSettings) => void;
  onExport: () => void;
  onImport: (file: File) => Promise<number>;
}

const selectClass = "h-9 w-full rounded-md border bg-background px-2 text-sm";

export function SettingsPanel({ settings, onChange, onExport, onImport }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState("");
  const set = <K extends keyof UserSettings>(k: K, v: UserSettings[K]) => onChange({ ...settings, [k]: v });

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="tempo-sound">Alert sound</Label>
        <div className="flex gap-2">
          <select id="tempo-sound" className={selectClass} value={settings.soundPreset} onChange={(e) => set("soundPreset", e.target.value)}>
            {SOUND_PRESETS.map((s) => (
              <option key={s} value={s} className="capitalize">
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0"
            onClick={() => {
              initAudio();
              playNotificationSound({ ...settings, alarmDuration: 3 });
            }}
          >
            <Volume2 className="size-4 mr-1" /> Test
          </Button>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tempo-volume">Volume: {Math.round(settings.volume * 100)}%</Label>
        <input
          id="tempo-volume"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.volume}
          onChange={(e) => set("volume", Number(e.target.value))}
          className="w-full accent-primary"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tempo-ring">Ring for</Label>
        <select id="tempo-ring" className={selectClass} value={settings.alarmDuration} onChange={(e) => set("alarmDuration", Number(e.target.value))}>
          {[5, 15, 30, 60].map((s) => (
            <option key={s} value={s}>
              {s} seconds
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tempo-snooze">Snooze length</Label>
        <select id="tempo-snooze" className={selectClass} value={settings.snoozeDuration} onChange={(e) => set("snoozeDuration", Number(e.target.value))}>
          {[5, 10, 15, 30, 60].map((m) => (
            <option key={m} value={m}>
              {m} minutes
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tempo-format">Clock</Label>
        <select id="tempo-format" className={selectClass} value={settings.timeFormat} onChange={(e) => set("timeFormat", e.target.value as "12h" | "24h")}>
          <option value="12h">12-hour (2:30 PM)</option>
          <option value="24h">24-hour (14:30)</option>
        </select>
      </div>

      <div className="space-y-3 pt-1">
        {(
          [
            ["gradualVolume", "Start quiet, get louder"],
            ["vibrate", "Vibrate (phones)"],
            ["fullScreenAlert", "Full-screen alert when due"],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <Label htmlFor={`tempo-${key}`} className="font-normal">
              {label}
            </Label>
            <Switch id={`tempo-${key}`} checked={Boolean(settings[key])} onCheckedChange={(v) => set(key, v)} />
          </div>
        ))}
      </div>

      <div className="sm:col-span-2 flex flex-wrap items-center gap-2 border-t pt-4">
        <Button type="button" variant="outline" size="sm" onClick={onExport}>
          <Download className="size-4 mr-1" /> Back up routines
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
          <Upload className="size-4 mr-1" /> Restore backup
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (!window.confirm("Restoring replaces all current reminders and their history. Continue?")) return;
            try {
              const n = await onImport(f);
              setNotice(`Restored ${n} routine${n === 1 ? "" : "s"}.`);
            } catch (err) {
              setNotice(err instanceof Error ? err.message : "Restore failed.");
            }
          }}
        />
        {notice && <p className="text-xs text-muted-foreground">{notice}</p>}
      </div>
    </div>
  );
}
