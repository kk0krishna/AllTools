"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, Camera, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { friendlyPdfError, imagesToPdf, type OutputFile } from "../engine";
import { straighten, type Corner } from "../lib/create";
import { toBrowserImages } from "../lib/images";
import { IMAGES } from "../types";
import { newId } from "../editor/tools";
import { ACTION, ActionBar, DropZone, ErrorNote } from "./parts";
import { Results } from "./Results";

interface Shot {
  id: string;
  file: File;
  url: string;
  corners: Corner[];
}

const WHOLE: Corner[] = [[0, 0], [1, 0], [1, 1], [0, 1]];
const NAMES = ["top left", "top right", "bottom right", "bottom left"];

function CameraView({ onShot, onClose }: { onShot: (f: File) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let stream: MediaStream | null = null;
    let alive = true;
    void (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error("no camera API");
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 2560 }, height: { ideal: 1440 } } });
        if (!alive) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) video.current.srcObject = s;
      } catch {
        if (alive) setError("The camera could not be opened. Allow camera access for this site, or choose photos instead.");
      }
    })();
    return () => {
      alive = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  const shoot = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob((b) => b && onShot(new File([b], "scan.jpg", { type: "image/jpeg" })), "image/jpeg", 0.95);
  };
  return (
    <div className="space-y-3">
      <ErrorNote>{error}</ErrorNote>
      {!error && <video ref={video} autoPlay playsInline muted className="max-h-[60vh] w-full rounded-xl bg-black object-contain" />}
      <div className="flex justify-center gap-2">
        {!error && <Button className="h-11 px-6 text-base" onClick={shoot}><Camera /> Take photo</Button>}
        <Button className="h-11" variant="outline" onClick={onClose}>Close camera</Button>
      </div>
    </div>
  );
}

function CornerEditor({ shot, onChange }: { shot: Shot; onChange: (c: Corner[]) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const drag = (i: number) => (e: PointerEvent) => {
    if (e.buttons === 0) return;
    const r = box.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    const at: Corner = [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
    onChange(shot.corners.map((c, k) => (k === i ? at : c)));
  };
  const nudge = (i: number, dx: number, dy: number) =>
    onChange(shot.corners.map((c, k) => (k === i ? [Math.min(1, Math.max(0, c[0] + dx)), Math.min(1, Math.max(0, c[1] + dy))] : c)));
  return (
    <div className="flex justify-center rounded-xl bg-muted/50 p-5">
      <div ref={box} className="relative touch-none select-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shot.url} alt="Photo to straighten" draggable={false} className="block max-h-[60vh] max-w-full" />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full">
          <polygon points={shot.corners.map((c) => c.join(",")).join(" ")} fill="rgb(37 99 235 / .12)" stroke="#2563eb" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </svg>
        {shot.corners.map(([x, y], i) => (
          <button
            key={NAMES[i]}
            type="button"
            aria-label={`${NAMES[i]} corner, use arrow keys to move`}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={drag(i)}
            onKeyDown={(e) => {
              const d = { ArrowLeft: [-0.005, 0], ArrowRight: [0.005, 0], ArrowUp: [0, -0.005], ArrowDown: [0, 0.005] }[e.key];
              if (!d) return;
              e.preventDefault();
              nudge(i, d[0], d[1]);
            }}
            style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            className="absolute size-7 -translate-x-1/2 -translate-y-1/2 cursor-move touch-none rounded-full border-2 border-white bg-blue-600/80 shadow outline-none focus-visible:ring-3 focus-visible:ring-blue-400"
          />
        ))}
      </div>
    </div>
  );
}

export function Scanner({ camera }: { camera: boolean }) {
  const [shots, setShots] = useState<Shot[]>([]);
  const [currentId, setCurrentId] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [look, setLook] = useState<"color" | "gray" | "ink">("gray");
  const [fit, setFit] = useState<"a4" | "fit">("a4");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [output, setOutput] = useState<OutputFile | null>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const addFiles = async (files: File[]) => {
    setError("");
    setOutput(null);
    for (const file of files) {
      try {
        for (const img of await toBrowserImages(file)) {
          const url = URL.createObjectURL(img);
          urls.current.push(url);
          const id = newId();
          setShots((s) => [...s, { id, file: img, url, corners: WHOLE }]);
          setCurrentId(id);
        }
      } catch {
        setError(`${file.name}: this picture could not be read.`);
      }
    }
  };
  const index = Math.max(0, shots.findIndex((s) => s.id === currentId));
  const current = shots[index] as Shot | undefined;
  const move = (dir: number) => {
    const next = [...shots];
    [next[index], next[index + dir]] = [next[index + dir], next[index]];
    setShots(next);
  };
  const save = async () => {
    setError("");
    try {
      const pages: File[] = [];
      for (const [i, s] of shots.entries()) {
        setBusy(`Straightening ${i + 1} of ${shots.length}`);
        await new Promise((r) => setTimeout(r)); // let the progress text appear before the heavy loop
        pages.push(await straighten(s.file, s.corners, look));
      }
      setOutput({ ...(await imagesToPdf(pages, fit, fit === "a4" ? 12 : 0)), name: "scan.pdf" });
    } catch (e) {
      setError(friendlyPdfError(e));
    } finally {
      setBusy("");
    }
  };

  const select = "h-9 rounded-lg border bg-background px-2 text-sm";
  return (
    <div className="space-y-4">
      {cameraOn ? <CameraView onShot={(f) => void addFiles([f])} onClose={() => setCameraOn(false)} /> : (
        <>
          {camera && <div className="text-center"><Button className="h-12 rounded-full px-8 text-lg" onClick={() => setCameraOn(true)}><Camera className="size-5" /> {shots.length ? "Take another photo" : "Open camera"}</Button></div>}
          <DropZone accept={IMAGES} multi compact={shots.length > 0} onFiles={(f) => void addFiles(f)} hint="… or drop photos of your pages here" />
        </>
      )}
      <ErrorNote>{error}</ErrorNote>
      {current && !cameraOn && (
        <>
          <p className="text-sm text-muted-foreground">Drag the four blue corners onto the corners of the page.</p>
          <CornerEditor shot={current} onChange={(corners) => { setOutput(null); setShots(shots.map((s) => (s.id === current.id ? { ...s, corners } : s))); }} />
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
            <Button size="icon" variant="outline" aria-label="Move earlier" disabled={index === 0} onClick={() => move(-1)}><ArrowLeft /></Button>
            <span className="tabular-nums">Page {index + 1} of {shots.length}</span>
            <Button size="icon" variant="outline" aria-label="Move later" disabled={index === shots.length - 1} onClick={() => move(1)}><ArrowRight /></Button>
            <Button size="icon" variant="outline" aria-label="Remove this page" onClick={() => setShots(shots.filter((s) => s.id !== current.id))}><Trash2 /></Button>
          </div>
          {shots.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-1">
              {shots.map((s, i) => (
                <button key={s.id} type="button" aria-label={`Page ${i + 1}`} aria-current={s.id === current.id} onClick={() => setCurrentId(s.id)} className={`shrink-0 rounded border-2 ${s.id === current.id ? "border-blue-600" : "border-border"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.url} alt="" className="h-20" />
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">Look
              <select className={select} value={look} onChange={(e) => setLook(e.target.value as typeof look)}>
                <option value="gray">Clean grey (removes shadows)</option>
                <option value="ink">Black and white</option>
                <option value="color">Original colours</option>
              </select>
            </label>
            <label className="flex items-center gap-2">Page
              <select className={select} value={fit} onChange={(e) => setFit(e.target.value as typeof fit)}>
                <option value="a4">A4</option>
                <option value="fit">Same shape as the scan</option>
              </select>
            </label>
          </div>
          <ActionBar><Button className={ACTION} disabled={Boolean(busy)} onClick={save}>{busy ? <><Loader2 className="animate-spin" /> {busy}</> : "Create PDF"}</Button></ActionBar>
        </>
      )}
      {output && <Results result={{ files: [output] }} />}
    </div>
  );
}
