"use client";

import React, { RefObject, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { AudioLines, Loader2, Square } from "lucide-react";
import type { TranscriptSegment } from "../lib/providers/types";
import type { VideoEmbedHandle } from "./VideoEmbed";
import type { WorkerIn, WorkerOut } from "../lib/whisper.worker";
import { CHUNK_SECONDS, SAMPLE_RATE, concat, isSilent, quietestCut } from "../lib/audio-chunks";
import { captureThisTab, isTabCaptureSupported } from "@/lib/tab-capture";
import { formatTimestamp } from "../lib/timestamps";

const TICK_MS = 500;
const PLAYING = 1;
const ENDED = 0;
/** A jump bigger than this between ticks means the viewer seeked. */
const SEEK_JUMP_S = 2.5;

interface Props {
  player: RefObject<VideoEmbedHandle | null>;
  onSegments: (segments: TranscriptSegment[], done: boolean) => void;
}

type Phase = "idle" | "running" | "finishing" | "done";

/**
 * Plays the embedded video, records this tab's sound (with the visitor's consent) and
 * transcribes it on-device with Whisper. Free, no server, works even without captions.
 */
export function AutoTranscriber({ player, onSegments }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [rate, setRate] = useState(1);
  const [download, setDownload] = useState<number | null>(null);
  const [videoPos, setVideoPos] = useState({ t: 0, d: 0 });
  const [stalled, setStalled] = useState(false);
  const [supported, setSupported] = useState(true);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setSupported(isTabCaptureSupported()); // eslint-disable-line react-hooks/set-state-in-effect -- browser-only check after hydration
    return () => stopRef.current?.();
  }, []);

  const start = async () => {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await captureThisTab({ audio: true }); // must run first, inside the click
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    stream.getVideoTracks().forEach((t) => t.stop()); // only the sound is needed
    const audioTrack = stream.getAudioTracks()[0];

    // Classic worker: the production (webpack) build loads the worker's chunks with importScripts
    const worker = new Worker(new URL("../lib/whisper.worker.ts", import.meta.url));
    const ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
    const source = ctx.createMediaStreamSource(new MediaStream([audioTrack]));
    // shortcut: ScriptProcessor is deprecated but universal; move to an AudioWorklet if browsers drop it
    const proc = ctx.createScriptProcessor(4096, 1, 1);

    const segments: TranscriptSegment[] = [];
    const meta = new Map<number, { videoStart: number; rate: number }>();
    let parts: Float32Array[] = [];
    let buffered = 0;
    let chunkStart = -1; // video time where the current chunk began; -1 = not collecting
    let nextId = 0;
    let pending = 0;
    let captureOver = false;
    let lastT = 0;
    let endedTicks = 0;
    const rateNow = rate;

    const finishIfDone = () => {
      if (!captureOver || pending > 0) return;
      worker.terminate();
      setPhase("done");
      onSegments([...segments], true);
    };

    const send = (audio: Float32Array, videoStart: number) => {
      if (videoStart < 0 || audio.length < SAMPLE_RATE / 2 || isSilent(audio)) return;
      const id = nextId++;
      meta.set(id, { videoStart, rate: rateNow });
      pending++;
      worker.postMessage({ type: "chunk", id, audio } satisfies WorkerIn, [audio.buffer]);
    };

    const flush = () => {
      if (parts.length) send(concat(parts), chunkStart);
      parts = [];
      buffered = 0;
      chunkStart = -1;
    };

    worker.onmessage = (e: MessageEvent<WorkerOut>) => {
      const m = e.data;
      if (m.type === "progress") setDownload(m.total ? m.loaded / m.total : null);
      else if (m.type === "ready") setDownload(null);
      else if (m.type === "error") {
        setError(`Transcription failed: ${m.message}`);
        pending = Math.max(0, pending - 1);
        finishIfDone();
      } else if (m.type === "result") {
        const { videoStart, rate: r } = meta.get(m.id)!;
        for (const c of m.chunks) {
          if (!c.text || /^[[(]?(music|applause|silence|blank_audio)[\])]?$/i.test(c.text)) continue;
          segments.push({ id: "", start: videoStart + c.start * r, end: videoStart + c.end * r, text: c.text });
        }
        segments.sort((a, b) => a.start - b.start).forEach((s, i) => (s.id = String(i)));
        pending--;
        onSegments([...segments], false);
        finishIfDone();
      }
    };
    worker.postMessage({ type: "load" } satisfies WorkerIn); // download the model while the video starts

    proc.onaudioprocess = (ev) => {
      if (chunkStart < 0) return;
      const input = ev.inputBuffer.getChannelData(0);
      parts.push(new Float32Array(input));
      buffered += input.length;
      if (buffered < CHUNK_SECONDS * SAMPLE_RATE) return;
      const all = concat(parts);
      const cut = quietestCut(all);
      const startedAt = chunkStart;
      send(all.slice(0, cut), startedAt);
      parts = [all.slice(cut)];
      buffered = parts[0].length;
      chunkStart = startedAt + (cut / SAMPLE_RATE) * rateNow;
    };
    source.connect(proc);
    proc.connect(ctx.destination); // the processor only runs when connected; it outputs silence

    let timer = 0;
    const stop = () => {
      if (captureOver) return;
      window.clearInterval(timer);
      flush();
      captureOver = true;
      proc.disconnect();
      source.disconnect();
      void ctx.close();
      audioTrack.stop();
      player.current?.setRate(1);
      stopRef.current = null;
      setStalled(false);
      setPhase("finishing");
      finishIfDone();
    };

    timer = window.setInterval(() => {
      const info = player.current?.info();
      if (!info) return;
      setVideoPos({ t: info.currentTime, d: info.duration });
      const playing = info.playerState === PLAYING;
      setStalled(!playing && info.playerState !== ENDED);
      if (playing) {
        if (chunkStart >= 0 && Math.abs(info.currentTime - lastT) > SEEK_JUMP_S * rateNow) flush();
        if (chunkStart < 0) chunkStart = info.currentTime;
      } else if (chunkStart >= 0) {
        flush(); // paused, buffering or an ad: don't let the gap shift later timestamps
      }
      lastT = info.currentTime;
      endedTicks = info.playerState === ENDED ? endedTicks + 1 : 0;
      if (endedTicks >= 2) stop();
    }, TICK_MS);

    audioTrack.onended = stop; // the visitor pressed the browser's "Stop sharing"
    stopRef.current = stop;
    setPhase("running");
    onSegments([], false);

    const p = player.current;
    p?.seekTo(0);
    p?.setRate(rateNow);
  };

  if (!supported) return null;

  const pct = videoPos.d ? Math.min(100, (videoPos.t / videoPos.d) * 100) : 0;
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Auto-transcribe in your browser</h3>
          <p className="text-sm text-muted-foreground">
            Free and private: the video plays here and its speech is turned into text on your device. Works even without captions.
          </p>
        </div>
        {phase === "running" ? (
          <Button variant="outline" onClick={() => stopRef.current?.()}>
            <Square className="w-4 h-4 mr-2" /> Stop here
          </Button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Playback speed while transcribing"
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              disabled={phase === "finishing"}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value={1}>1× (most accurate)</option>
              <option value={1.5}>1.5× faster</option>
              <option value={2}>2× fastest</option>
            </select>
            <Button onClick={start} disabled={phase === "finishing"}>
              <AudioLines className="w-4 h-4 mr-2" /> {phase === "done" ? "Transcribe again" : "Auto-transcribe"}
            </Button>
          </div>
        )}
      </div>

      {phase === "idle" && (
        <p className="text-xs text-muted-foreground">
          Your browser will ask to share this tab: choose <strong>this tab</strong> and keep <strong>Also share tab audio</strong> on.
          The sound is muted on your speakers while it listens. The first run downloads a ~77 MB speech model, cached after that.
        </p>
      )}

      {(phase === "running" || phase === "finishing") && (
        <div className="flex flex-col gap-2 text-sm">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
            <span className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              {phase === "finishing"
                ? "Finishing the last part…"
                : `Listening ${formatTimestamp(videoPos.t, "short")} / ${formatTimestamp(videoPos.d, "short")}`}
            </span>
            {download !== null && <span>Downloading speech model {Math.round(download * 100)}%</span>}
          </div>
          {phase === "running" && stalled && (
            <p className="text-amber-600 dark:text-amber-400">
              The video isn&apos;t playing yet. Press play on it (or skip the ad) and transcription continues.
            </p>
          )}
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
