import { PDFDocument } from "pdf-lib";
import { canvasToBlob } from "@/lib/pdfjs";
import { imagesToPdf, pdfBlob, type OutputFile } from "../engine";
import { htmlToPdf } from "./html-to-pdf";
import { toBitmap } from "./images";
import { esc } from "./odf";
import { PAPER, joinBlobs } from "./page-ops";

const DPI = 200;

/** A page drawn by the browser: any font, any script. */
async function canvasPage(w: number, h: number, name: string, draw: (ctx: CanvasRenderingContext2D) => Promise<void> | void): Promise<OutputFile> {
  const canvas = document.createElement("canvas");
  const s = DPI / 72;
  canvas.width = Math.round(w * s);
  canvas.height = Math.round(h * s);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(s, s);
  await draw(ctx);
  const doc = await PDFDocument.create();
  const img = await doc.embedJpg(await (await canvasToBlob(canvas, "image/jpeg", 0.92)).arrayBuffer());
  doc.addPage([w, h]).drawImage(img, { x: 0, y: 0, width: w, height: h });
  return { name, blob: pdfBlob(await doc.save()) };
}

/** Fill the box completely and cut off what sticks out. */
function cover(ctx: CanvasRenderingContext2D, bmp: ImageBitmap, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / bmp.width, h / bmp.height);
  const [sw, sh] = [w / s, h / s];
  ctx.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, x, y, w, h);
}

export function makeCollage(files: File[], columns: number, gap: number, background: string, landscape: boolean): Promise<OutputFile> {
  const [a, b] = PAPER.a4;
  const [w, h] = landscape ? [b, a] : [a, b];
  return canvasPage(w, h, "collage.pdf", async (ctx) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    const rows = Math.ceil(files.length / columns);
    const cellH = (h - gap * (rows + 1)) / rows;
    for (const [i, file] of files.entries()) {
      const row = Math.floor(i / columns);
      const inRow = row === rows - 1 ? files.length - row * columns : columns; // the last row stretches to fill
      const cellW = (w - gap * (inRow + 1)) / inRow;
      const bmp = await toBitmap(file);
      cover(ctx, bmp, gap + (i % columns) * (cellW + gap), gap + row * (cellH + gap), cellW, cellH);
      bmp.close();
    }
  });
}

export interface Card {
  title: string;
  message: string;
  from: string;
  photo: File | null;
  background: string;
  color: string;
}

export function makeCard(card: Card): Promise<OutputFile> {
  if (!card.title.trim() && !card.message.trim()) throw new Error("Enter a title or a message.");
  const [w, h] = PAPER.a5;
  return canvasPage(w, h, "card.pdf", async (ctx) => {
    ctx.fillStyle = card.background;
    ctx.fillRect(0, 0, w, h);
    let y = 110;
    if (card.photo) {
      cover(ctx, await toBitmap(card.photo), 28, 28, w - 56, h * 0.5);
      y = 28 + h * 0.5 + 56;
    }
    ctx.fillStyle = card.color;
    ctx.textAlign = "center";
    const write = (text: string, size: number, font: string) => {
      ctx.font = `${font.replace("SIZE", `${size}px`)}`;
      for (const paragraph of text.split("\n")) {
        let line = "";
        for (const word of `${paragraph} `.split(/(?<=\s)/)) {
          if (line && ctx.measureText(line + word).width > w - 72) {
            ctx.fillText(line.trim(), w / 2, y);
            y += size * 1.4;
            line = "";
          }
          line += word;
        }
        ctx.fillText(line.trim(), w / 2, y);
        y += size * 1.4;
      }
    };
    if (card.title) write(card.title, 34, "bold SIZE Georgia, serif");
    y += 6;
    if (card.message) write(card.message, 16, "SIZE Georgia, serif");
    if (card.from) {
      y = Math.max(y + 14, h - 50);
      write(card.from, 16, "italic SIZE Georgia, serif");
    }
  });
}

export interface Application {
  name: string;
  contact: string;
  position: string;
  company: string;
  letter: string;
}

/** Cover page and letter, followed by the CV, certificates and other files in the chosen order. */
export async function makeApplication(files: File[], a: Application, progress: (s: string) => void): Promise<OutputFile> {
  if (!a.name.trim()) throw new Error("Enter your name.");
  const lines = (s: string) => esc(s).replace(/\n/g, "<br>");
  const date = new Date().toLocaleDateString(undefined, { dateStyle: "long" });
  const html = `<p>&nbsp;</p><h1 style="text-align:center">Application</h1>${a.position ? `<h2 style="text-align:center">${esc(a.position)}</h2>` : ""}${a.company ? `<p style="text-align:center">${lines(a.company)}</p>` : ""}<p>&nbsp;</p><p style="text-align:center"><b>${esc(a.name)}</b><br>${lines(a.contact)}</p>`;
  const letter = a.letter.trim() ? `<p>${esc(a.name)}<br>${lines(a.contact)}</p><p>&nbsp;</p><p>${lines(a.company)}</p><p style="text-align:right">${date}</p>${a.position ? `<p><b>Application: ${esc(a.position)}</b></p>` : ""}${a.letter.split(/\n{2,}/).map((p) => `<p>${lines(p)}</p>`).join("")}` : "";
  const parts: Blob[] = [];
  for (const page of [html, letter].filter(Boolean)) {
    const blob = await htmlToPdf(page);
    if (!blob) throw new Error("The cover page supports Latin, Greek and Cyrillic letters. Write the letter in another app and add it as a PDF.");
    parts.push(blob);
  }
  for (const [i, file] of files.entries()) {
    progress(`Adding file ${i + 1} of ${files.length}`);
    parts.push(/\.pdf$/i.test(file.name) ? file : (await imagesToPdf([file], "a4", 24)).blob);
  }
  return joinBlobs(parts, `application_${a.name.trim().replace(/\s+/g, "_")}.pdf`);
}

export type Corner = [number, number];

/** Solve for the perspective that maps the unit square to four corners (top-left, clockwise). */
export function squareToQuad([p0, p1, p2, p3]: Corner[]): number[] {
  const dx1 = p1[0] - p2[0];
  const dx2 = p3[0] - p2[0];
  const sx = p0[0] - p1[0] + p2[0] - p3[0];
  const dy1 = p1[1] - p2[1];
  const dy2 = p3[1] - p2[1];
  const sy = p0[1] - p1[1] + p2[1] - p3[1];
  const det = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(det) < 1e-9) throw new Error("The four corners must form a page shape.");
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  return [p1[0] - p0[0] + g * p1[0], p3[0] - p0[0] + h * p3[0], p0[0], p1[1] - p0[1] + g * p1[1], p3[1] - p0[1] + h * p3[1], p0[1], g, h];
}

const MAX_SIDE = 2400;
const distance = (a: Corner, b: Corner) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Cut the page out of a photo and straighten it. Corners are 0..1 of the picture. */
export async function straighten(file: File, corners: Corner[], look: "color" | "gray" | "ink"): Promise<File> {
  const bmp = await toBitmap(file);
  const src = document.createElement("canvas");
  src.width = bmp.width;
  src.height = bmp.height;
  const sctx = src.getContext("2d", { willReadFrequently: true })!;
  sctx.drawImage(bmp, 0, 0);
  const from = sctx.getImageData(0, 0, src.width, src.height).data;
  const quad = corners.map(([x, y]): Corner => [x * (src.width - 1), y * (src.height - 1)]);
  const [a, b, c, d, e, f, g, h] = squareToQuad(quad);
  let w = Math.max(distance(quad[0], quad[1]), distance(quad[3], quad[2]));
  let hh = Math.max(distance(quad[0], quad[3]), distance(quad[1], quad[2]));
  const shrink = Math.min(1, MAX_SIDE / Math.max(w, hh));
  w = Math.max(1, Math.round(w * shrink));
  hh = Math.max(1, Math.round(hh * shrink));
  const out = document.createElement("canvas");
  out.width = w;
  out.height = hh;
  const ctx = out.getContext("2d")!;
  const to = ctx.createImageData(w, hh);
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const [u, v] = [(x + 0.5) / w, (y + 0.5) / hh];
      const z = g * u + h * v + 1;
      const px = Math.min(src.width - 1.001, Math.max(0, (a * u + b * v + c) / z));
      const py = Math.min(src.height - 1.001, Math.max(0, (d * u + e * v + f) / z));
      const [ix, iy] = [Math.floor(px), Math.floor(py)];
      const [fx, fy] = [px - ix, py - iy];
      const i = (iy * src.width + ix) * 4;
      const down = src.height > 1 ? src.width * 4 : 0;
      const right = src.width > 1 ? 4 : 0;
      const o = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) {
        to.data[o + k] = (from[i + k] * (1 - fx) + from[i + right + k] * fx) * (1 - fy) + (from[i + down + k] * (1 - fx) + from[i + down + right + k] * fx) * fy;
      }
      to.data[o + 3] = 255;
    }
  }
  if (look !== "color") cleanPaper(to.data, w, hh, look === "ink");
  ctx.putImageData(to, 0, 0);
  return new File([await canvasToBlob(out, "image/jpeg", 0.9)], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

/** Grey, with shadows evened out: each pixel is compared with the brightness of its surroundings. */
function cleanPaper(data: Uint8ClampedArray, w: number, h: number, ink: boolean) {
  const gray = new Float32Array(w * h);
  for (let i = 0; i < gray.length; i++) gray[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
  // Running sums make the local average fast for any window size
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += gray[y * w + x];
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
    }
  }
  const r = Math.max(8, Math.round(Math.max(w, h) / 40));
  for (let y = 0; y < h; y++) {
    const [y0, y1] = [Math.max(0, y - r), Math.min(h, y + r + 1)];
    for (let x = 0; x < w; x++) {
      const [x0, x1] = [Math.max(0, x - r), Math.min(w, x + r + 1)];
      const mean = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      const ratio = gray[y * w + x] / Math.max(1, mean);
      const v = ink ? (ratio < 0.86 ? 0 : 255) : Math.min(255, Math.max(0, (ratio - 0.45) * 470));
      const o = (y * w + x) * 4;
      data[o] = data[o + 1] = data[o + 2] = v;
    }
  }
}
