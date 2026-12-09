"use client";

import { useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "../components/parts";
import { toBitmap } from "../lib/images";

const W = 900;
const H = 300;
const HAND = '"Segoe Script", "Bradley Hand", "Brush Script MT", "Snell Roundhand", cursive';

/** Crop to the ink so the signature is easy to place. */
function trim(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext("2d")!;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let [x0, y0, x1, y1] = [canvas.width, canvas.height, -1, -1];
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 8) continue;
    const p = (i - 3) / 4;
    const x = p % canvas.width;
    const y = (p - x) / canvas.width;
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  }
  if (x1 < 0) return null;
  const pad = 6;
  const out = document.createElement("canvas");
  out.width = x1 - x0 + pad * 2;
  out.height = y1 - y0 + pad * 2;
  out.getContext("2d")!.drawImage(canvas, pad - x0, pad - y0);
  return out.toDataURL("image/png");
}

/** A photo of a signature on paper: make the paper transparent. */
function dropPaper(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const light = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
    d[i + 3] = Math.round(d[i + 3] * Math.min(1, Math.max(0, (0.72 - light) / 0.22)));
  }
  ctx.putImageData(img, 0, 0);
}

export function SignaturePad({ onDone, onClose }: { onDone: (src: string) => void; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const [tab, setTab] = useState<"draw" | "type" | "photo">("draw");
  const [color, setColor] = useState("#0b2a7a");
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const at = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  const stroke = (e: PointerEvent<HTMLCanvasElement>) => {
    const ctx = e.currentTarget.getContext("2d")!;
    const p = at(e);
    const from = last.current ?? p;
    const mid: [number, number] = [(from[0] + p[0]) / 2, (from[1] + p[1]) / 2];
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.quadraticCurveTo(...mid, ...p);
    ctx.stroke();
    last.current = p;
  };
  const clear = () => canvas.current?.getContext("2d")?.clearRect(0, 0, W, H);

  const finish = () => {
    const c = canvas.current;
    if (!c) return;
    if (tab === "type") {
      const ctx = c.getContext("2d")!;
      clear();
      let size = 150;
      do ctx.font = `${(size -= 5)}px ${HAND}`;
      while (ctx.measureText(name).width > W - 60 && size > 20);
      ctx.fillStyle = color;
      ctx.textBaseline = "middle";
      ctx.fillText(name, 30, H / 2);
    }
    const src = trim(c);
    if (src) onDone(src);
    else setError(tab === "type" ? "Type your name first." : "Draw your signature first.");
  };

  const photo = async (file: File | undefined) => {
    if (!file) return;
    try {
      const bmp = await toBitmap(file);
      const s = Math.min(1, 1200 / bmp.width);
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * s);
      c.height = Math.round(bmp.height * s);
      const ctx = c.getContext("2d")!;
      ctx.drawImage(bmp, 0, 0, c.width, c.height);
      dropPaper(ctx, c.width, c.height);
      const src = trim(c);
      if (src) onDone(src);
      else setError("No signature found. Use dark ink on white paper.");
    } catch {
      setError("This picture could not be read.");
    }
  };

  return (
    <Modal title="Add signature" onClose={onClose}>
      <div className="mb-3 flex gap-1.5">
        {(["draw", "type", "photo"] as const).map((t) => (
          <Button key={t} size="sm" variant={tab === t ? "default" : "outline"} aria-pressed={tab === t} onClick={() => { setTab(t); setError(""); clear(); }}>
            {{ draw: "Draw", type: "Type", photo: "Photo" }[t]}
          </Button>
        ))}
        {tab !== "photo" && (
          <label className="ml-auto flex items-center gap-2 text-sm">
            Ink <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-7 w-10 rounded border" />
          </label>
        )}
      </div>
      <canvas
        ref={canvas}
        width={W}
        height={H}
        hidden={tab !== "draw"}
        aria-label="Signature drawing area"
        className="aspect-[3/1] w-full cursor-crosshair touch-none rounded-lg border bg-white"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = null;
          stroke(e);
        }}
        onPointerMove={(e) => e.buttons > 0 && stroke(e)}
      />
      {tab === "type" && (
        <>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" aria-label="Your name" />
          <p className="mt-3 flex min-h-28 items-center justify-center overflow-hidden rounded-lg border bg-white px-4 text-5xl" style={{ fontFamily: HAND, color }}>{name || " "}</p>
        </>
      )}
      {tab === "photo" && (
        <>
          <Input type="file" accept="image/*,.heic" aria-label="Photo of your signature" onChange={(e) => photo(e.target.files?.[0])} />
          <p className="mt-2 text-sm text-muted-foreground">Sign on white paper and take a photo. The paper is removed for you.</p>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-alarm">{error}</p>}
      {tab !== "photo" && (
        <div className="mt-4 flex justify-end gap-2">
          {tab === "draw" && <Button variant="outline" onClick={clear}>Clear</Button>}
          <Button onClick={finish}>Use signature</Button>
        </div>
      )}
    </Modal>
  );
}
