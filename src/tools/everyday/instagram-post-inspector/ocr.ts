import { captureThisTab } from "@/lib/tab-capture";
import { mergeSlices } from "./lib";

const SETTLE_MS = 450;
/** Small text reads far better when enlarged before OCR. */
const MIN_SCALE = 2;
/** Each scroll step re-reads this share of the previous view, so no line falls between slices. */
const OVERLAP = 0.2;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function freshFrame(video: HTMLVideoElement) {
  await wait(SETTLE_MS);
  if ("requestVideoFrameCallback" in video) {
    await new Promise<void>((r) => {
      const timeout = setTimeout(r, 1000); // a static page may not produce new frames
      video.requestVideoFrameCallback(() => {
        clearTimeout(timeout);
        r();
      });
    });
  }
}

/** Height covered by fixed/sticky bars pinned to the top (the site header), which hide part of the embed. */
function topInset(): number {
  let inset = 0;
  for (const node of Array.from(document.body.querySelectorAll<HTMLElement>("header, nav, [class*='sticky'], [class*='fixed']"))) {
    const pos = getComputedStyle(node).position;
    const r = node.getBoundingClientRect();
    if ((pos === "fixed" || pos === "sticky") && r.top <= 0 && r.bottom > 0 && r.bottom < window.innerHeight / 3) {
      inset = Math.max(inset, r.bottom);
    }
  }
  return inset;
}

/** Crop the element's visible part out of the current tab frame, enlarged for OCR. */
function grab(video: HTMLVideoElement, el: HTMLElement, inset: number): HTMLCanvasElement | null {
  const r = el.getBoundingClientRect();
  const top = Math.max(inset, r.top);
  const bottom = Math.min(window.innerHeight, r.bottom);
  if (bottom - top < 20 || !video.videoWidth) return null;
  const sx = video.videoWidth / window.innerWidth;
  const sy = video.videoHeight / window.innerHeight;
  const up = Math.max(1, MIN_SCALE / sx);
  const w = r.width * sx;
  const h = (bottom - top) * sy;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * up);
  canvas.height = Math.round(h * up);
  const g = canvas.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(video, r.left * sx, top * sy, w, h, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Read the text an embed shows: share this tab (the visitor approves it in the browser's dialog),
 * scroll the embed through view, and run OCR on each view. Everything stays on the device.
 */
export async function readElementText(el: HTMLElement, onStatus: (s: string) => void): Promise<string> {
  const stream = await captureThisTab({ audio: false }); // first, while the click still counts
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = stream;
  const startScroll = window.scrollY;
  const instant = "instant" as ScrollBehavior;
  const { createWorker } = await import("tesseract.js");
  let ocr: Awaited<ReturnType<typeof createWorker>> | null = null;
  try {
    await video.play();
    onStatus("Loading the text reader…");
    ocr = await createWorker("eng");
    const slices: string[] = [];
    const docTop = el.getBoundingClientRect().top + window.scrollY;
    const height = el.getBoundingClientRect().height;
    const inset = topInset();
    const step = Math.max(200, (window.innerHeight - inset) * (1 - OVERLAP));
    for (let y = docTop; y < docTop + height; y += step) {
      onStatus(`Reading the post… ${Math.min(100, Math.round(((y - docTop) / height) * 100))}%`);
      window.scrollTo({ top: y - inset - 8, behavior: instant });
      await freshFrame(video);
      const canvas = grab(video, el, inset);
      if (canvas) slices.push((await ocr.recognize(canvas)).data.text);
      if (el.getBoundingClientRect().bottom <= window.innerHeight) break; // the rest is already read
    }
    return mergeSlices(slices);
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    void ocr?.terminate();
    window.scrollTo({ top: startScroll, behavior: instant });
  }
}
