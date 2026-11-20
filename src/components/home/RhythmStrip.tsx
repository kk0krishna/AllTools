"use client";

/**
 * Rhythm strip: the site's signature.
 *
 * A monitor-style sweep draws a lead II trace across chart paper at the
 * standard 25 mm/s (one 5 mm square = 40 px). It beats on its own at rest,
 * and any `triggerBeat()` call (typing in search, choosing a filter) adds a
 * beat, so the page answers the visitor in its own motion verb.
 *
 * - One clock: subscribes to `subscribeToClock`, only while on screen.
 * - Reduced motion: draws one complete still strip and never animates.
 * - The first frame is a full strip, never an empty canvas.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { prefersReducedMotion, subscribeToClock } from "@/lib/motion/clock";
import { BEAT_DURATION, bpmToInterval, sampleTrace } from "@/lib/motion/ecg";
import { onBeat } from "@/stores/pulse-store";

const PX_PER_SECOND = 200; // 25 mm/s with 8 px per mm
const ERASE_GAP_PX = 26;
const MIN_BEAT_SPACING = 0.3; // seconds; keeps rapid typing physiological-ish

interface RhythmStripProps {
  bpm?: number;
  /** Flatline: baseline only, with a single beat triggered by interaction. */
  flat?: boolean;
  className?: string;
  /** Height in px of the drawing area. */
  height?: number;
  labelStart?: ReactNode;
  labelEnd?: ReactNode;
}

export function RhythmStrip({ bpm = 64, flat = false, className, height = 168, labelStart, labelEnd }: RhythmStripProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrapper || !canvas || !ctx) return;

    const interval = bpmToInterval(bpm);
    const reduced = prefersReducedMotion();

    let width = 0;
    let samples = new Float32Array(0);
    let head = 0;
    let time = 0;
    let beats: number[] = [];
    let nextBeat = 0;
    let color = "#d21f2b";

    const readColor = () => {
      color = getComputedStyle(wrapper).getPropertyValue("--signal").trim() || color;
    };

    const scheduleBeats = () => {
      while (!flat && time >= nextBeat) {
        beats.push(nextBeat);
        // Small beat-to-beat variability so it never looks mechanical.
        nextBeat += interval * (0.97 + Math.random() * 0.06);
      }
      beats = beats.filter((onset) => time - onset < BEAT_DURATION + 0.1);
    };

    const write = (fromX: number, toX: number, fromT: number, toT: number) => {
      const span = Math.max(toX - fromX, 1e-6);
      for (let x = Math.ceil(fromX); x <= toX; x++) {
        const t = fromT + ((toT - fromT) * (x - fromX)) / span;
        samples[((x % width) + width) % width] = sampleTrace(t, beats);
      }
    };

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const baseline = height * 0.64;
      const amplitude = height * 0.5;
      const yAt = (x: number) => baseline - samples[x] * amplitude;
      const inGap = (x: number) => {
        const ahead = (x - head + width) % width;
        return !reduced && ahead > 0 && ahead < ERASE_GAP_PX;
      };

      ctx.lineWidth = 1.75;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = color;
      ctx.beginPath();
      let drawing = false;
      for (let x = 0; x < width; x++) {
        if (inGap(x)) {
          drawing = false;
          continue;
        }
        if (drawing) ctx.lineTo(x, yAt(x));
        else ctx.moveTo(x, yAt(x));
        drawing = true;
      }
      ctx.stroke();

      if (!reduced) {
        const hx = Math.max(0, Math.floor(head) - 1);
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.arc(hx, yAt(hx), 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(hx, yAt(hx), 2.75, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    /** Fill the whole strip as if it had been running, so frame one is complete. */
    const prefill = () => {
      time = 0;
      beats = [];
      nextBeat = flat ? Number.POSITIVE_INFINITY : 0.35;
      const total = width / PX_PER_SECOND;
      const step = 1 / PX_PER_SECOND;
      for (let x = 0; x < width; x++) {
        time = x * step;
        scheduleBeats();
        samples[x] = sampleTrace(time, beats);
      }
      time = total;
      head = 0;
    };

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      width = Math.max(1, Math.floor(rect.width));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      samples = new Float32Array(width);
      prefill();
      draw();
    };

    const tick = (_now: number, delta: number) => {
      const fromT = time;
      time += delta;
      scheduleBeats();
      const fromX = head;
      const toX = head + delta * PX_PER_SECOND;
      write(fromX, toX, fromT, time);
      head = toX % width;
      draw();
    };

    readColor();
    resize();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(wrapper);

    const themeObserver = new MutationObserver(() => {
      readColor();
      draw();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    if (reduced) {
      return () => {
        resizeObserver.disconnect();
        themeObserver.disconnect();
      };
    }

    let unsubscribeClock: (() => void) | null = null;
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && !unsubscribeClock) unsubscribeClock = subscribeToClock(tick);
      if (!entry?.isIntersecting && unsubscribeClock) {
        unsubscribeClock();
        unsubscribeClock = null;
      }
    });
    visibility.observe(wrapper);

    const unsubscribeBeat = onBeat(() => {
      const last = beats[beats.length - 1] ?? Number.NEGATIVE_INFINITY;
      if (time - last < MIN_BEAT_SPACING) return;
      beats.push(time);
      if (!flat) nextBeat = time + interval;
    });

    return () => {
      unsubscribeClock?.();
      unsubscribeBeat();
      visibility.disconnect();
      resizeObserver.disconnect();
      themeObserver.disconnect();
    };
  }, [bpm, flat, height]);

  return (
    <div ref={wrapperRef} className={cn("chart-paper relative w-full overflow-hidden", className)} style={{ height }}>
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 block" />
      {(labelStart || labelEnd) && (
        <div className="meta pointer-events-none absolute inset-x-0 top-0 flex justify-between px-[var(--gutter)] pt-3">
          <span>{labelStart}</span>
          <span>{labelEnd}</span>
        </div>
      )}
    </div>
  );
}
