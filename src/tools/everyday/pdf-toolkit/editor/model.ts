import {
  BlendMode, LineCapStyle, PDFArray, PDFCheckBox, PDFDict, PDFDocument, PDFDropdown, PDFHexString, PDFName, PDFNumber, PDFOptionList,
  PDFPage, PDFRadioGroup, PDFTextField, StandardFonts, degrees, rgb, type PDFFont,
} from "pdf-lib";
import { canvasToBlob, renderPageToCanvas } from "@/lib/pdfjs";
import { baseName, loadPdf, pdfBlob, type OutputFile } from "../engine";
import { withPdfjs } from "../lib/extract";
import { drawUpright, makeLabel, parseHex, toUserBox, visualSize } from "../lib/page-space";
import { repairPdf } from "../lib/qpdf";

export type ItemKind =
  | "text" | "rect" | "ellipse" | "line" | "arrow" | "draw" | "highlight" | "whiteout" | "redact"
  | "image" | "check" | "cross" | "comment" | "field-text" | "field-multiline" | "field-check" | "field-dropdown";

/** Position and size in points, from the top-left corner of the page as displayed. */
export interface Item {
  id: string;
  page: string;
  kind: ItemKind;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  fill: string; // "" = none
  stroke: number;
  opacity: number;
  text: string;
  size: number;
  bold: boolean;
  /** Strokes: 0..1 inside the box. */
  points?: [number, number][];
  /** PNG or JPEG data URI. */
  src?: string;
}

export interface EditorPage {
  id: string;
  source: number; // page index in the file, -1 = new blank page
  w: number;
  h: number;
  rotate: 0 | 90 | 180 | 270;
}

export type FormValues = Record<string, string | boolean>;

export const LINE_HEIGHT = 1.2;

export const MARKS: Record<"check" | "cross", [number, number][][]> = {
  check: [[[0.1, 0.55], [0.4, 0.85], [0.9, 0.15]]],
  cross: [[[0.15, 0.15], [0.85, 0.85]], [[0.85, 0.15], [0.15, 0.85]]],
};

/** The two ends of an arrow head, in the same 0..1 space as the line. */
export function arrowHead(p: [number, number][], w: number, h: number, stroke: number): [number, number][] {
  const [a, b] = [p[p.length - 2], p[p.length - 1]];
  const angle = Math.atan2((b[1] - a[1]) * h, (b[0] - a[0]) * w);
  const size = 6 + stroke * 2.5;
  return [0.45, -0.45].map((d) => [b[0] - (Math.cos(angle + d) * size) / (w || 1), b[1] - (Math.sin(angle + d) * size) / (h || 1)]);
}

type Fonts = { regular: PDFFont; bold: PDFFont };

async function drawText(doc: PDFDocument, page: PDFPage, item: Item, fonts: Fonts, top: number) {
  const color = parseHex(item.color);
  const font = item.bold ? fonts.bold : fonts.regular;
  const labels = await Promise.all(item.text.split("\n").map((t) => (t ? makeLabel(doc, font, t, item.size, color, item.bold) : null)));
  drawUpright(page, () => {
    if (item.fill) page.drawRectangle({ x: item.x, y: top - item.h, width: item.w, height: item.h, color: parseHex(item.fill) });
    labels.forEach((l, i) => l?.draw(page, item.x, top - i * item.size * LINE_HEIGHT - item.size * 0.95, item.opacity));
  });
}

function addComment(doc: PDFDocument, page: PDFPage, item: Item, top: number) {
  const at = toUserBox(page, item.x, top - 20, 20, 20);
  const note = doc.context.obj({
    Type: "Annot", Subtype: "Text", Name: "Comment", Open: false, F: 4,
    Rect: [at.x, at.y, at.x + at.width, at.y + at.height], C: [1, 0.82, 0.2],
  }) as PDFDict;
  note.set(PDFName.of("Contents"), PDFHexString.fromText(item.text));
  page.node.addAnnot(doc.context.register(note));
}

// shortcut: field text runs sideways on pages stored rotated; pass pdf-lib's rotate option if that is ever reported
function addField(doc: PDFDocument, page: PDFPage, item: Item, box: { x: number; y: number; width: number; height: number }) {
  const form = doc.getForm();
  const taken = new Set(form.getFields().map((f) => f.getName()));
  const wanted = (item.text.split("\n")[0].trim() || item.kind.replace("field-", "")).replace(/\./g, "_"); // a dot would mean "child of"
  let name = wanted;
  for (let i = 2; taken.has(name); i++) name = `${wanted}_${i}`;
  const look = { ...box, borderWidth: 1, borderColor: rgb(0.45, 0.45, 0.45), backgroundColor: rgb(0.96, 0.97, 1) };
  if (item.kind === "field-check") return form.createCheckBox(name).addToPage(page, look);
  const size = Math.min(12, item.h * 0.6);
  if (item.kind === "field-dropdown") {
    const field = form.createDropdown(name);
    field.setOptions(item.text.split("\n").slice(1).map((s) => s.trim()).filter(Boolean));
    field.addToPage(page, look);
    return field.setFontSize(size);
  }
  const field = form.createTextField(name);
  if (item.kind === "field-multiline") field.enableMultiline();
  field.addToPage(page, look);
  field.setFontSize(size);
}

async function drawItem(doc: PDFDocument, page: PDFPage, item: Item, fonts: Fonts) {
  const top = visualSize(page).height - item.y; // PDF counts from the bottom
  const { x, w, h, stroke, opacity, kind } = item;
  const y = top - h;
  const color = parseHex(item.color);
  const box = { x, y, width: w, height: h };
  const outline = { borderColor: color, borderWidth: stroke, borderOpacity: opacity, opacity, color: item.fill ? parseHex(item.fill) : undefined };
  const strokes = (paths: [number, number][][]) =>
    drawUpright(page, () => {
      const at = ([px, py]: [number, number]) => ({ x: x + px * w, y: y + (1 - py) * h });
      for (const p of paths) {
        for (let i = 1; i < p.length; i++) page.drawLine({ start: at(p[i - 1]), end: at(p[i]), thickness: stroke, color, opacity, lineCap: LineCapStyle.Round });
      }
    });

  if (kind === "text") return drawText(doc, page, item, fonts, top);
  if (kind === "comment") return addComment(doc, page, item, top);
  if (kind === "rect") return drawUpright(page, () => page.drawRectangle({ ...box, ...outline }));
  if (kind === "ellipse") return drawUpright(page, () => page.drawEllipse({ x: x + w / 2, y: y + h / 2, xScale: w / 2, yScale: h / 2, ...outline }));
  if (kind === "highlight") return drawUpright(page, () => page.drawRectangle({ ...box, color, opacity: 0.6, blendMode: BlendMode.Multiply }));
  if (kind === "whiteout") return drawUpright(page, () => page.drawRectangle({ ...box, color: rgb(1, 1, 1) }));
  if (kind === "redact") return drawUpright(page, () => page.drawRectangle({ ...box, color: rgb(0, 0, 0) }));
  if (kind === "check" || kind === "cross") return strokes(MARKS[kind]);
  if (kind === "image") {
    if (!item.src) return;
    const img = item.src.startsWith("data:image/png") ? await doc.embedPng(item.src) : await doc.embedJpg(item.src);
    return drawUpright(page, () => page.drawImage(img, { ...box, opacity }));
  }
  if (item.points) {
    const p = item.points;
    const heads = kind === "arrow" && p.length > 1 ? arrowHead(p, w, h, stroke).map((tip): [number, number][] => [p[p.length - 1], tip]) : [];
    return strokes([p, ...heads]);
  }
  addField(doc, page, item, toUserBox(page, x, y, w, h));
}

function fillForm(doc: PDFDocument, values: FormValues) {
  const form = doc.getForm();
  for (const [name, value] of Object.entries(values)) {
    const field = form.getFieldMaybe(name);
    if (field instanceof PDFTextField) field.setText(String(value));
    else if (field instanceof PDFCheckBox) {
      if (value) field.check();
      else field.uncheck();
    } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      if (value) field.select(String(value));
      else field.clear();
    } else if (field instanceof PDFRadioGroup && value) {
      const options = field.getOptions();
      const choice = options.includes(String(value)) ? String(value) : options[Number(value)];
      if (!choice) throw new Error(`The choice "${value}" does not exist in "${name}".`);
      field.select(choice);
    }
  }
}

const KEEP = new Set(["/Type", "/Parent"]);

/** Empty a page object in place, so links elsewhere in the file cannot lead back to its old content. */
function scrub(page: PDFPage, width: number, height: number) {
  for (const key of page.node.keys()) if (!KEEP.has(key.toString())) page.node.delete(key);
  const ctx = page.doc.context;
  page.node.set(PDFName.of("MediaBox"), ctx.obj([0, 0, width, height]));
  page.node.set(PDFName.of("CropBox"), ctx.obj([0, 0, width, height]));
  page.node.set(PDFName.of("Rotate"), PDFNumber.of(0));
  page.node.set(PDFName.of("Resources"), ctx.obj({}));
}

function removeFieldsOn(doc: PDFDocument, pages: PDFPage[]) {
  const pageRefs = new Set(pages.map((p) => p.ref.toString()));
  const annots = new Set(pages.flatMap((p) => {
    const list = p.node.Annots();
    return list instanceof PDFArray ? list.asArray().map((r) => r.toString()) : [];
  }));
  const form = doc.getForm();
  for (const field of form.getFields()) {
    const onPage = field.acroField.getWidgets().some((w) =>
      pageRefs.has(w.P()?.toString() ?? "") || annots.has(doc.context.getObjectRef(w.dict)?.toString() ?? ""));
    if (onPage) form.removeField(field);
  }
}

/** Apply the new page order, rotations, blank pages and deletions. Returns whether pages moved or went away. */
function arrangePages(doc: PDFDocument, pages: EditorPage[]): boolean {
  const original = doc.getPages();
  const unchanged = pages.length === original.length && pages.every((p, i) => p.source === i);
  if (!unchanged) {
    const kept = new Set(pages.map((p) => p.source));
    const dropped = original.filter((_, i) => !kept.has(i));
    for (const p of original) {
      // These may be inherited from a parent node that the page is about to leave
      for (const key of ["Resources", "MediaBox", "CropBox", "Rotate"]) {
        const value = p.node.getInheritableAttribute(PDFName.of(key));
        if (value) p.node.set(PDFName.of(key), value);
      }
    }
    if (dropped.length && doc.catalog.has(PDFName.of("AcroForm"))) removeFieldsOn(doc, dropped);
    for (let i = original.length - 1; i >= 0; i--) doc.removePage(i);
    for (const p of pages) {
      if (p.source < 0) doc.addPage([p.w, p.h]);
      else doc.addPage(original[p.source]);
    }
    dropped.forEach((p) => scrub(p, 10, 10));
  }
  doc.getPages().forEach((page, i) => {
    if (pages[i].rotate) page.setRotation(degrees((page.getRotation().angle + pages[i].rotate) % 360));
  });
  return !unchanged;
}

const REDACT_DPI = 200;

/** Turn the given pages into pictures, so the text under black boxes is really gone. */
async function burnPages(bytes: Uint8Array, indices: number[]): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  await withPdfjs(pdfBlob(bytes), async (src) => {
    for (const i of indices) {
      const view = await src.getPage(i + 1);
      const { width, height } = view.getViewport({ scale: 1 });
      const canvas = await renderPageToCanvas(view, REDACT_DPI / 72);
      const img = await doc.embedJpg(await (await canvasToBlob(canvas, "image/jpeg", 0.9)).arrayBuffer());
      canvas.width = canvas.height = 0;
      const page = doc.getPage(i);
      scrub(page, width, height);
      page.drawImage(img, { x: 0, y: 0, width, height });
    }
  });
  // These hold copies of the document text
  for (const key of ["StructTreeRoot", "MarkInfo", "Metadata", "PieceInfo"]) doc.catalog.delete(PDFName.of(key));
  return doc.save({ useObjectStreams: true });
}

export interface EditJob {
  file: File;
  pages: EditorPage[];
  items: Item[];
  form: FormValues;
  flatten: boolean;
}

/** Returns false when the built-in font cannot write a value (Hindi, Arabic...) and the PDF reader has to draw it. */
function refreshAppearances(doc: PDFDocument, font: PDFFont): boolean {
  try {
    doc.getForm().updateFieldAppearances(font);
    return true;
  } catch {
    doc.getForm().acroForm.dict.set(PDFName.of("NeedAppearances"), doc.context.obj(true));
    return false;
  }
}

export async function exportEdits({ file, pages, items, form, flatten }: EditJob): Promise<OutputFile> {
  if (pages.length === 0) throw new Error("Keep at least one page.");
  const doc = await loadPdf(file);
  const fonts = { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
  const redacting = items.some((i) => i.kind === "redact" && pages.some((p) => p.id === i.page));
  const hasForm = doc.catalog.has(PDFName.of("AcroForm"));
  let drawn = true;
  if (hasForm && Object.keys(form).length) {
    fillForm(doc, form);
    drawn = refreshAppearances(doc, fonts.regular);
  }
  if (hasForm && (flatten || redacting)) {
    if (!drawn) throw new Error("Form text in this script cannot be made permanent. Save without flattening or blackout.");
    doc.getForm().flatten();
  }
  const moved = arrangePages(doc, pages);
  const out = doc.getPages();
  for (const [i, p] of pages.entries()) {
    // Items are placed on the page as it looked before the extra rotation
    const { angle } = out[i].getRotation();
    out[i].setRotation(degrees((angle - p.rotate + 360) % 360));
    for (const item of items.filter((it) => it.page === p.id)) await drawItem(doc, out[i], item, fonts);
    out[i].setRotation(degrees(angle));
  }
  let bytes = await doc.save({ useObjectStreams: true, updateFieldAppearances: drawn });
  if (redacting) {
    bytes = await burnPages(bytes, pages.flatMap((p, i) => (items.some((it) => it.page === p.id && it.kind === "redact") ? [i] : [])));
  }
  const name = `${baseName(file.name)}_${redacting ? "redacted" : "edited"}.pdf`;
  if (!redacting && !moved) return { name, blob: pdfBlob(bytes) };
  // pdf-lib keeps unused objects in the file; qpdf drops them, and with them the removed content
  return { name, blob: (await repairPdf(new File([bytes as BlobPart], name))).blob };
}
