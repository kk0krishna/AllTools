import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { canvasToBlob } from "@/lib/pdfjs";
import { pdfBlob } from "../engine";

/**
 * PPTX, ODP, ODG and OFD all place boxes on fixed pages. They are read into one small model and
 * drawn by the browser, so any script and font fallback works. Text becomes part of the picture.
 */
interface Para {
  text: string;
  size: number; // points
  bold: boolean;
  italic: boolean;
  color: string;
  align: "left" | "center" | "right";
}
interface Shape {
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: string;
  stroke?: string;
  round?: boolean;
  paras?: Para[];
  middle?: boolean;
  /** Text position is exact (OFD): no padding and no wrapping. */
  exact?: boolean;
  image?: ImageBitmap;
}
interface Slide {
  w: number; // points
  h: number;
  background: string;
  shapes: Shape[];
}

const parse = (s: string) => new DOMParser().parseFromString(s, "application/xml");
/** Descendants by local name, whatever the namespace prefix. */
const all = (n: Element | Document | null | undefined, name: string) => (n ? Array.from(n.getElementsByTagNameNS("*", name)) : []);
const one = (n: Element | Document | null | undefined, name: string): Element | undefined => all(n, name)[0];
const kid = (n: Element | null | undefined, name: string) => (n ? Array.from(n.children).find((c) => c.localName === name) : undefined);
const attr = (n: Element | null | undefined, name: string) =>
  n ? (n.getAttribute(name) ?? Array.from(n.attributes).find((a) => a.localName === name)?.value ?? "") : "";

async function bitmap(zip: JSZip, path: string): Promise<ImageBitmap | undefined> {
  const data = await zip.file(path)?.async("arraybuffer");
  if (!data) return undefined;
  try {
    const type = /\.svg$/i.test(path) ? "image/svg+xml" : "";
    return await createImageBitmap(new Blob([data], { type }));
  } catch {
    return undefined; // EMF/WMF drawings cannot be shown by browsers
  }
}

const resolvePath = (from: string, target: string) => {
  if (target.startsWith("/")) return target.slice(1);
  const parts = from.split("/").slice(0, -1);
  for (const p of target.split("/")) {
    if (p === "..") parts.pop();
    else if (p !== ".") parts.push(p);
  }
  return parts.join("/");
};

// --- PPTX -------------------------------------------------------------------

const EMU = 12700; // per point

interface PptxPart {
  path: string;
  xml: Document;
  rels: Map<string, { target: string; type: string }>;
}

async function loadPart(zip: JSZip, path: string): Promise<PptxPart | null> {
  const text = await zip.file(path)?.async("string");
  if (!text) return null;
  const relText = await zip.file(path.replace(/([^/]+)$/, "_rels/$1.rels"))?.async("string");
  const rels = new Map(all(relText ? parse(relText) : null, "Relationship").map((r) => [attr(r, "Id"), { target: resolvePath(path, attr(r, "Target")), type: attr(r, "Type") }]));
  return { path, xml: parse(text), rels };
}
const relOf = (p: PptxPart | null, kind: string) => [...(p?.rels.values() ?? [])].find((r) => r.type.endsWith(`/${kind}`))?.target;

interface Frame {
  sx: number;
  sy: number;
  ox: number;
  oy: number;
}

class PptxReader {
  constructor(private readonly zip: JSZip, private readonly theme: Map<string, string>, private readonly chain: PptxPart[]) {}

  color(n: Element | undefined): string | undefined {
    const c = n && Array.from(n.children).find((e) => /Clr$/.test(e.localName));
    if (!c) return undefined;
    const alias: Record<string, string> = { bg1: "lt1", tx1: "dk1", bg2: "lt2", tx2: "dk2" };
    const v = attr(c, "val");
    const hex = c.localName === "srgbClr" ? v : c.localName === "sysClr" ? attr(c, "lastClr") : this.theme.get(alias[v] ?? v);
    if (!hex) return undefined;
    const mod = Number(attr(one(c, "lumMod"), "val") || 100000) / 100000;
    const off = Number(attr(one(c, "lumOff"), "val") || 0) / 100000;
    const part = (i: number) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * mod + 255 * off));
    const alpha = Number(attr(one(c, "alpha"), "val") || 100000) / 100000;
    return `rgba(${part(0)},${part(2)},${part(4)},${alpha})`;
  }

  /** The same placeholder on the layout or master, which supplies position and text size. */
  private inherited(sp: Element): Element[] {
    const ph = one(kid(sp, "nvSpPr") ?? kid(sp, "nvPicPr"), "ph");
    if (!ph) return [];
    const type = attr(ph, "type") || "body";
    const idx = attr(ph, "idx");
    const same = (t: string) => t === type || (/title/i.test(t) && /title/i.test(type)) || (/body|obj|subTitle/.test(t) && /body|obj|subTitle/.test(type));
    return this.chain.slice(1).flatMap((part) => {
      const list = all(part.xml, "sp").map((s) => ({ s, ph: one(kid(s, "nvSpPr"), "ph") })).filter((c) => c.ph);
      const hit = (idx && list.find((c) => attr(c.ph, "idx") === idx)) || list.find((c) => same(attr(c.ph, "type") || "body"));
      return hit ? [hit.s] : [];
    });
  }

  private box(sp: Element, f: Frame): Pick<Shape, "x" | "y" | "w" | "h"> | null {
    for (const s of [sp, ...this.inherited(sp)]) {
      const x = kid(kid(s, "spPr"), "xfrm") ?? kid(s, "xfrm");
      if (!x) continue;
      const [off, ext] = [kid(x, "off"), kid(x, "ext")];
      return {
        x: f.ox + (Number(attr(off, "x")) / EMU) * f.sx, y: f.oy + (Number(attr(off, "y")) / EMU) * f.sy,
        w: (Number(attr(ext, "cx")) / EMU) * f.sx, h: (Number(attr(ext, "cy")) / EMU) * f.sy,
      };
    }
    return null;
  }

  private paras(body: Element | undefined, sp: Element | null, dark: string): Para[] {
    if (!body) return [];
    const parents = sp ? this.inherited(sp) : [];
    const type = attr(one(sp ? (kid(sp, "nvSpPr") ?? null) : null, "ph"), "type");
    const hasPh = Boolean(sp && one(kid(sp, "nvSpPr"), "ph"));
    const base = /title/i.test(type) ? 40 : hasPh ? 24 : 18;
    const shrink = Number(attr(one(kid(body, "bodyPr"), "normAutofit"), "fontScale") || 100000) / 100000;
    return all(body, "p").map((p) => {
      const pPr = kid(p, "pPr");
      const level = Number(attr(pPr, "lvl") || 0);
      const defaults = [body, ...parents.map((s) => kid(s, "txBody"))]
        .map((b) => one(one(kid(b, "lstStyle"), `lvl${level + 1}pPr`), "defRPr")).filter((d): d is Element => Boolean(d));
      const runs = Array.from(p.children).filter((r) => r.localName === "r" || r.localName === "fld" || r.localName === "br");
      const first = runs.map((r) => kid(r, "rPr")).find(Boolean);
      const props = [first, kid(p, "endParaRPr"), ...defaults].filter((d): d is Element => Boolean(d));
      const size = props.map((d) => Number(attr(d, "sz"))).find(Boolean);
      const align = attr(pPr, "algn") || parents.map((s) => attr(one(kid(kid(s, "txBody"), "lstStyle"), "lvl1pPr"), "algn")).find(Boolean) || "";
      const bullet = hasPh && !/title|sldNum|ftr|dt/i.test(type) && !kid(pPr, "buNone") && runs.length > 0;
      return {
        text: "    ".repeat(level) + (bullet ? "• " : "") + runs.map((r) => (r.localName === "br" ? "\n" : (kid(r, "t")?.textContent ?? ""))).join(""),
        size: (size ? size / 100 : base) * shrink,
        bold: attr(first, "b") === "1", italic: attr(first, "i") === "1",
        color: props.map((d) => this.color(kid(d, "solidFill"))).find(Boolean) ?? dark,
        align: align === "ctr" ? "center" : align === "r" ? "right" : "left",
      };
    });
  }

  async shapes(tree: Element | undefined, part: PptxPart, dark: string, f: Frame, master = false): Promise<Shape[]> {
    const out: Shape[] = [];
    for (const n of Array.from(tree?.children ?? [])) {
      if (n.localName === "grpSp") {
        const x = kid(kid(n, "grpSpPr"), "xfrm");
        const num = (k: string, a: string) => Number(attr(kid(x, k), a)) / EMU;
        const sx = x && num("chExt", "cx") ? (num("ext", "cx") / num("chExt", "cx")) * f.sx : f.sx;
        const sy = x && num("chExt", "cy") ? (num("ext", "cy") / num("chExt", "cy")) * f.sy : f.sy;
        const inner = x ? { sx, sy, ox: f.ox + num("off", "x") * f.sx - num("chOff", "x") * sx, oy: f.oy + num("off", "y") * f.sy - num("chOff", "y") * sy } : f;
        out.push(...(await this.shapes(n, part, dark, inner, master)));
        continue;
      }
      if (master && one(n, "ph")) continue; // placeholders on layouts only hold sample text
      const box = this.box(n, f);
      if (!box) continue;
      const spPr = kid(n, "spPr");
      const picture = one(n.localName === "pic" ? n : spPr, "blip");
      const rel = part.rels.get(attr(picture, "embed"));
      const image = rel ? await bitmap(this.zip, rel.target) : undefined;
      if (n.localName === "graphicFrame") out.push(...this.table(one(n, "tbl"), box, dark));
      else {
        const body = kid(n, "txBody");
        out.push({
          ...box, image, fill: this.color(kid(spPr, "solidFill")), stroke: this.color(kid(kid(spPr, "ln"), "solidFill")),
          round: attr(kid(spPr, "prstGeom"), "prst") === "ellipse", paras: this.paras(body, n, dark),
          middle: attr(kid(body, "bodyPr"), "anchor") === "ctr",
        });
      }
    }
    return out;
  }

  private table(tbl: Element | undefined, box: Pick<Shape, "x" | "y" | "w" | "h">, dark: string): Shape[] {
    const widths = all(tbl, "gridCol").map((c) => Number(attr(c, "w")) / EMU);
    let y = box.y;
    return all(tbl, "tr").flatMap((tr) => {
      const h = Number(attr(tr, "h")) / EMU;
      let x = box.x;
      const row = all(tr, "tc").map((tc, i) => {
        const cell: Shape = { x, y, w: widths[i] ?? 0, h, stroke: "#999999", fill: this.color(kid(kid(tc, "tcPr"), "solidFill")), paras: this.paras(kid(tc, "txBody"), null, dark) };
        x += cell.w;
        return cell;
      });
      y += h;
      return row;
    });
  }
}

async function readPptx(zip: JSZip): Promise<Slide[]> {
  const deck = await loadPart(zip, "ppt/presentation.xml");
  if (!deck) throw new Error("This is not a PowerPoint presentation.");
  const size = one(deck.xml, "sldSz");
  const w = Number(attr(size, "cx")) / EMU || 720;
  const h = Number(attr(size, "cy")) / EMU || 405;
  const slides: Slide[] = [];
  for (const id of all(deck.xml, "sldId")) {
    const rid = Array.from(id.attributes).find((a) => a.name !== "id" && a.localName === "id")?.value ?? "";
    const slide = await loadPart(zip, deck.rels.get(rid)?.target ?? "");
    if (!slide || attr(slide.xml.documentElement, "show") === "0") continue;
    const layout = await loadPart(zip, relOf(slide, "slideLayout") ?? "");
    const master = await loadPart(zip, relOf(layout, "slideMaster") ?? "");
    const themeXml = await zip.file(relOf(master, "theme") ?? "")?.async("string");
    const theme = new Map(Array.from(one(themeXml ? parse(themeXml) : null, "clrScheme")?.children ?? []).map((c) => [c.localName, attr(c.children[0], "lastClr") || attr(c.children[0], "val")]));
    const chain = [slide, layout, master].filter((p): p is PptxPart => Boolean(p));
    const reader = new PptxReader(zip, theme, chain);
    const dark = `#${theme.get("dk1") || "000000"}`;
    const whole: Frame = { sx: 1, sy: 1, ox: 0, oy: 0 };
    const shapes: Shape[] = [];
    let background = `#${theme.get("lt1") || "ffffff"}`;
    for (const part of [...chain].reverse()) {
      const bg = one(part.xml, "bg");
      background = reader.color(kid(kid(bg, "bgPr"), "solidFill")) ?? reader.color(kid(bg, "bgRef")) ?? background;
      const picture = part.rels.get(attr(one(bg, "blip"), "embed"));
      const image = picture && (await bitmap(zip, picture.target));
      if (image) shapes.push({ x: 0, y: 0, w, h, image });
      shapes.push(...(await reader.shapes(one(part.xml, "spTree"), part, dark, whole, part !== slide)));
    }
    slides.push({ w, h, background, shapes });
  }
  return slides;
}

// --- ODP / ODG --------------------------------------------------------------

/** ODF length ("2.5cm", "12pt") in points. */
const length = (s: string) => {
  const m = /^(-?[\d.]+)(cm|mm|in|pt|px)?$/.exec(s);
  return m ? Number(m[1]) * ({ cm: 28.3465, mm: 2.83465, in: 72, pt: 1, px: 0.75 }[m[2] ?? "pt"] ?? 1) : 0;
};

async function readOdf(zip: JSZip): Promise<Slide[]> {
  const content = parse((await zip.file("content.xml")?.async("string")) ?? "");
  const stylesDoc = parse((await zip.file("styles.xml")?.async("string")) ?? "<x/>");
  const styles = new Map([...all(stylesDoc, "style"), ...all(content, "style")].map((s) => [attr(s, "name"), s]));
  const find = (name: string, group: string, prop: string): string => {
    for (let s = styles.get(name), i = 0; s && i < 8; s = styles.get(attr(s, "parent-style-name")), i++) {
      const v = attr(kid(s, group), prop);
      if (v) return v;
    }
    return "";
  };
  const layouts = new Map(all(stylesDoc, "page-layout").map((l) => [attr(l, "name"), kid(l, "page-layout-properties")]));
  const masters = new Map(all(stylesDoc, "master-page").map((m) => [attr(m, "name"), layouts.get(attr(m, "page-layout-name"))]));

  const paras = (box: Element, shapeStyle: string): Para[] =>
    [...all(box, "p"), ...all(box, "h")].map((p) => {
      const names = [attr(one(p, "span"), "style-name"), attr(p, "style-name"), shapeStyle];
      const look = (prop: string) => names.map((n) => find(n, "text-properties", prop)).find(Boolean) ?? "";
      const align = names.map((n) => find(n, "paragraph-properties", "text-align")).find(Boolean) ?? "";
      return {
        text: (one(box, "list-item")?.contains(p) ? "• " : "") + (p.textContent ?? ""),
        size: length(look("font-size")) || 18, bold: look("font-weight") === "bold", italic: look("font-style") === "italic",
        color: look("color") || "#000000", align: align === "center" ? "center" : align === "end" || align === "right" ? "right" : "left",
      };
    });

  const slides: Slide[] = [];
  for (const page of all(one(content, "body"), "page")) {
    const size = masters.get(attr(page, "master-page-name")) ?? [...layouts.values()][0];
    const shapes: Shape[] = [];
    for (const n of ["frame", "custom-shape", "rect", "ellipse", "circle"].flatMap((t) => all(page, t))) {
      if (n.closest("notes") || Array.from(page.children).some((c) => c.localName === "notes" && c.contains(n))) continue;
      const style = attr(n, "style-name");
      const filled = find(style, "graphic-properties", "fill") === "solid" || (n.localName !== "frame" && find(style, "graphic-properties", "fill") !== "none");
      const href = attr(one(n, "image"), "href");
      shapes.push({
        x: length(attr(n, "x")), y: length(attr(n, "y")), w: length(attr(n, "width")), h: length(attr(n, "height")),
        fill: filled ? find(style, "graphic-properties", "fill-color") || undefined : undefined,
        stroke: n.localName !== "frame" && find(style, "graphic-properties", "stroke") !== "none" ? find(style, "graphic-properties", "stroke-color") || "#444444" : undefined,
        round: /ellipse|circle/.test(n.localName) || /ellipse/.test(attr(one(n, "enhanced-geometry"), "type")),
        image: href ? await bitmap(zip, href.replace(/^\.\//, "")) : undefined,
        paras: paras(n, style), middle: n.localName !== "frame",
      });
    }
    slides.push({ w: length(attr(size, "page-width")) || 720, h: length(attr(size, "page-height")) || 405, background: "#ffffff", shapes });
  }
  return slides;
}

// --- OFD (Chinese fixed-layout standard, units are millimetres) -------------

async function readOfd(zip: JSZip): Promise<Slide[]> {
  const MM = 72 / 25.4;
  const root = parse((await zip.file("OFD.xml")?.async("string")) ?? "");
  const docPath = one(root, "DocRoot")?.textContent?.trim().replace(/^\//, "") ?? "";
  const doc = parse((await zip.file(docPath)?.async("string")) ?? "");
  const numbers = (s: string) => s.trim().split(/\s+/).map(Number);
  const media = new Map<string, string>();
  for (const res of [...all(doc, "DocumentRes"), ...all(doc, "PublicRes")]) {
    const path = resolvePath(docPath, res.textContent?.trim() ?? "");
    const xml = parse((await zip.file(path)?.async("string")) ?? "<x/>");
    const base = attr(xml.documentElement, "BaseLoc");
    for (const m of all(xml, "MultiMedia")) media.set(attr(m, "ID"), resolvePath(path, `${base ? `${base}/` : ""}${one(m, "MediaFile")?.textContent?.trim()}`));
  }
  const defaultBox = numbers(one(doc, "PhysicalBox")?.textContent ?? "0 0 210 297");
  const slides: Slide[] = [];
  for (const ref of all(one(doc, "Pages"), "Page")) {
    const xml = parse((await zip.file(resolvePath(docPath, attr(ref, "BaseLoc")))?.async("string")) ?? "<x/>");
    const own = one(xml, "PhysicalBox")?.textContent;
    const [, , w, h] = own ? numbers(own) : defaultBox;
    const shapes: Shape[] = [];
    for (const t of all(xml, "TextObject")) {
      const [bx, by] = numbers(attr(t, "Boundary"));
      const size = Number(attr(t, "Size")) * MM;
      const rgb = attr(kid(t, "FillColor"), "Value");
      for (const c of all(t, "TextCode")) {
        const y = (by + Number(attr(c, "Y") || 0)) * MM - size;
        shapes.push({ x: (bx + Number(attr(c, "X") || 0)) * MM, y, w: w * MM, h: size * 1.4, exact: true, paras: [{ text: c.textContent ?? "", size, bold: Number(attr(t, "Weight")) >= 700, italic: attr(t, "Italic") === "true", color: rgb ? `rgb(${numbers(rgb).join(",")})` : "#000000", align: "left" }] });
      }
    }
    for (const i of all(xml, "ImageObject")) {
      const [x, y, iw, ih] = numbers(attr(i, "Boundary")).map((v) => v * MM);
      shapes.unshift({ x, y, w: iw, h: ih, image: await bitmap(zip, media.get(attr(i, "ResourceID")) ?? "") });
    }
    slides.push({ w: w * MM, h: h * MM, background: "#ffffff", shapes });
  }
  return slides;
}

// --- Drawing ----------------------------------------------------------------

const PX = 2.5; // canvas pixels per point (180 DPI)

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  return text.split("\n").flatMap((line) => {
    const out: string[] = [];
    let cur = "";
    // Break at spaces; scripts without spaces (Chinese, Japanese, Thai) may break anywhere
    for (const word of line.match(/[฀-໿　-鿿豈-﫿]|[^\s฀-໿　-鿿豈-﫿]+\s*|\s+/g) ?? [""]) {
      if (cur.trim() && ctx.measureText((cur + word).trimEnd()).width > width) {
        out.push(cur);
        cur = word;
      } else cur += word;
    }
    return [...out, cur];
  });
}

function drawText(ctx: CanvasRenderingContext2D, s: Shape) {
  const pad = s.exact ? 0 : 7;
  const inner = Math.max(10, s.w - pad * 2);
  const lines = (s.paras ?? []).flatMap((p) => {
    const font = `${p.italic ? "italic " : ""}${p.bold ? "bold " : ""}${p.size}px Calibri, Carlito, "Segoe UI", system-ui, sans-serif`;
    ctx.font = font;
    return (s.exact ? [p.text] : wrap(ctx, p.text, inner)).map((text) => ({ text, p, font }));
  });
  const total = lines.reduce((h, l) => h + l.p.size * 1.2, 0);
  let y = s.middle ? s.y + Math.max(0, (s.h - total) / 2) : s.y + pad / 2;
  for (const { text, p, font } of lines) {
    ctx.font = font;
    ctx.fillStyle = p.color;
    ctx.textAlign = p.align;
    const x = p.align === "center" ? s.x + s.w / 2 : p.align === "right" ? s.x + s.w - pad : s.x + pad;
    ctx.fillText(text, x, y + p.size);
    y += p.size * 1.2;
  }
}

function drawSlide(slide: Slide): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(slide.w * PX);
  canvas.height = Math.round(slide.h * PX);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(PX, PX);
  ctx.fillStyle = slide.background;
  ctx.fillRect(0, 0, slide.w, slide.h);
  for (const s of slide.shapes) {
    ctx.beginPath();
    if (s.round) ctx.ellipse(s.x + s.w / 2, s.y + s.h / 2, s.w / 2, s.h / 2, 0, 0, Math.PI * 2);
    else ctx.rect(s.x, s.y, s.w, s.h);
    if (s.fill) {
      ctx.fillStyle = s.fill;
      ctx.fill();
    }
    if (s.image) ctx.drawImage(s.image, s.x, s.y, s.w, s.h);
    if (s.stroke) {
      ctx.strokeStyle = s.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    drawText(ctx, s);
  }
  return canvas;
}

export async function slidesToPdf(file: File, kind: "pptx" | "odf" | "ofd", progress: (s: string) => void): Promise<Blob> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer()).catch(() => {
    throw new Error("This file is damaged or password-protected.");
  });
  const slides = await { pptx: readPptx, odf: readOdf, ofd: readOfd }[kind](zip);
  if (slides.length === 0) throw new Error("No pages found in this file.");
  const out = await PDFDocument.create();
  for (const [i, slide] of slides.entries()) {
    progress(`Drawing page ${i + 1} of ${slides.length}`);
    const jpg = await canvasToBlob(drawSlide(slide), "image/jpeg", 0.92);
    out.addPage([slide.w, slide.h]).drawImage(await out.embedJpg(await jpg.arrayBuffer()), { x: 0, y: 0, width: slide.w, height: slide.h });
  }
  return pdfBlob(await out.save({ useObjectStreams: true }));
}
