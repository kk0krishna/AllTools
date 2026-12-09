import {
  PDFArray, PDFDocument, PDFFont, PDFPage, PDFEmbeddedPage, Color, rgb, degrees,
  concatTransformationMatrix, popGraphicsState, pushGraphicsState,
} from "pdf-lib";
import { canvasToBlob } from "@/lib/pdfjs";

type Matrix = [number, number, number, number, number, number];
export const mm = (v: number) => (v * 72) / 25.4;

const rotationOf = (page: PDFPage) => ((page.getRotation().angle % 360) + 360) % 360;

/** Size of the page as a reader shows it (crop box and /Rotate applied). */
export function visualSize(page: PDFPage): { width: number; height: number } {
  const { width, height } = page.getCropBox();
  return rotationOf(page) % 180 ? { width: height, height: width } : { width, height };
}

/** Matrix from "as displayed" coordinates (origin bottom-left) to the page's own user space. */
export function visualMatrix(page: PDFPage): Matrix {
  const { x, y, width: w, height: h } = page.getCropBox();
  switch (rotationOf(page)) {
    case 90: return [0, 1, -1, 0, x + w, y];
    case 180: return [-1, 0, 0, -1, x + w, y + h];
    case 270: return [0, -1, 1, 0, x, y + h];
    default: return [1, 0, 0, 1, x, y];
  }
}

/** Everything drawn inside `draw` uses displayed coordinates, so rotated and cropped scans work. */
export function drawUpright(page: PDFPage, draw: (width: number, height: number) => void) {
  const { width, height } = visualSize(page);
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...visualMatrix(page)));
  draw(width, height);
  page.pushOperators(popGraphicsState());
}

/** Box given in displayed coordinates, converted to user space. */
export function toUserBox(page: PDFPage, x: number, y: number, w: number, h: number) {
  const [a, b, c, d, e, f] = visualMatrix(page);
  const p = [a * x + c * y + e, b * x + d * y + f];
  const q = [a * (x + w) + c * (y + h) + e, b * (x + w) + d * (y + h) + f];
  return { x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), width: Math.abs(p[0] - q[0]), height: Math.abs(p[1] - q[1]) };
}

export interface UprightPage {
  page: PDFEmbeddedPage;
  angle: number;
  width: number;
  height: number;
}

/** Embed pages as reusable drawings. `cut` picks a part of each page in displayed coordinates. */
export async function embedUpright(
  out: PDFDocument,
  pages: PDFPage[],
  cut?: (page: PDFPage, i: number) => { x: number; y: number; width: number; height: number }
): Promise<UprightPage[]> {
  if (pages.length === 0) return [];
  const boxes = pages.map((p, i) => {
    // pdf-lib refuses to embed a page without a content stream (a truly blank page)
    if (!p.node.Contents()) p.pushOperators(pushGraphicsState(), popGraphicsState());
    const { width, height } = visualSize(p);
    const c = cut?.(p, i) ?? { x: 0, y: 0, width, height };
    const u = toUserBox(p, c.x, c.y, c.width, c.height);
    return { size: c, user: { left: u.x, bottom: u.y, right: u.x + u.width, top: u.y + u.height } };
  });
  const embedded = await out.embedPages(pages, boxes.map((b) => b.user));
  return embedded.map((page, i) => ({ page, angle: rotationOf(pages[i]), width: boxes[i].size.width, height: boxes[i].size.height }));
}

/** Draw an embedded page with its displayed bottom-left corner at x,y. */
export function placeUpright(sheet: PDFPage, p: UprightPage, x: number, y: number, scale: number) {
  const w = p.page.width * scale;
  const h = p.page.height * scale;
  const [dx, dy, rot] = p.angle === 90 ? [0, w, -90] : p.angle === 180 ? [w, h, 180] : p.angle === 270 ? [h, 0, 90] : [0, 0, 0];
  sheet.drawPage(p.page, { x: x + dx, y: y + dy, width: w, height: h, rotate: degrees(rot) });
}

/** Center an embedded page inside a box, as large as fits. */
export function fitUpright(sheet: PDFPage, p: UprightPage, box: { x: number; y: number; width: number; height: number }) {
  const s = Math.min(box.width / p.width, box.height / p.height);
  placeUpright(sheet, p, box.x + (box.width - p.width * s) / 2, box.y + (box.height - p.height * s) / 2, s);
}

/** Move what was just drawn on the page behind its original content. */
export function sendToBack(page: PDFPage) {
  const contents = page.node.Contents();
  if (!(contents instanceof PDFArray) || contents.size() < 2) return;
  const last = contents.size() - 1;
  const ref = contents.get(last);
  contents.remove(last);
  contents.insert(0, ref);
}

export function canEncode(font: PDFFont, text: string): boolean {
  try {
    font.encodeText(text);
    return true;
  } catch {
    return false;
  }
}

const hexOf = (c: { red: number; green: number; blue: number }) =>
  `rgb(${Math.round(c.red * 255)},${Math.round(c.green * 255)},${Math.round(c.blue * 255)})`;

export interface Label {
  width: number;
  draw(page: PDFPage, x: number, y: number, opacity?: number, rotateDeg?: number): void;
}

/**
 * One line of text in any script. The built-in PDF fonts only know Western letters, so other
 * scripts (Hindi, Arabic, Chinese...) are drawn by the browser and placed as a sharp picture.
 */
export async function makeLabel(doc: PDFDocument, font: PDFFont, text: string, size: number, color = rgb(0, 0, 0), bold = false): Promise<Label> {
  if (canEncode(font, text)) {
    return {
      width: font.widthOfTextAtSize(text, size),
      draw: (page, x, y, opacity = 1, rotateDeg = 0) =>
        page.drawText(text, { x, y, size, font, color: color as Color, opacity, rotate: degrees(rotateDeg) }),
    };
  }
  const px = 4; // canvas pixels per PDF point
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const css = `${bold ? "bold " : ""}${size * px}px system-ui, sans-serif`;
  ctx.font = css;
  const width = Math.max(1, ctx.measureText(text).width / px);
  const descent = size * 0.4;
  canvas.width = Math.ceil(width * px);
  canvas.height = Math.ceil(size * 1.7 * px);
  ctx.font = css;
  ctx.fillStyle = hexOf(color);
  ctx.fillText(text, 0, canvas.height - descent * px);
  const img = await doc.embedPng(await (await canvasToBlob(canvas, "image/png")).arrayBuffer());
  return {
    width,
    draw: (page, x, y, opacity = 1, rotateDeg = 0) => {
      const r = (rotateDeg * Math.PI) / 180;
      page.drawImage(img, {
        x: x + Math.sin(r) * descent, y: y - Math.cos(r) * descent,
        width, height: size * 1.7, opacity, rotate: degrees(rotateDeg),
      });
    },
  };
}

export function parseHex(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}
