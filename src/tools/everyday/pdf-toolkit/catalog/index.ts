import { FileCode2, FileDown, FileImage, FileSpreadsheet, FileText, FileType, FileUp, Image as ImageIcon, Presentation, type LucideIcon } from "lucide-react";
import { pdfToImages, pdfToText } from "../engine";
import type { DocFormat } from "../lib/writers";
import { PDF, type Field, type ToolDef, type ToolGroup } from "../types";
import { IMAGES_TO_PDF_FIELDS, PDFA_TOOL, checkTools, createTools, editTools, invoiceTools, optimizeTools, runImagesToPdf, securityTools } from "./edit";
import { TO_PDF, TO_PDF_ACCEPT, TO_PDF_NOTES } from "./formats";
import { organizeTools, pagesField, pagesOf } from "./organize";

const iconOf = (label: string): LucideIcon =>
  /excel|xls|ods|csv/i.test(label) ? FileSpreadsheet : /power|ppt|odp/i.test(label) ? Presentation
    : /jpg|png|webp|heic|svg|tiff|image|odg/i.test(label) ? FileImage : /html|markdown/i.test(label) ? FileCode2 : FileText;

const isImage = (label: string) => /^(JPG|PNG|WEBP|HEIC|SVG|TIFF)$/.test(label);
const runToPdf: NonNullable<ToolDef["run"]> = async (files, _, progress) => (await import("../lib/to-pdf")).convertToPdf(files, progress);

const toPdfTools: ToolDef[] = [
  { id: "to-pdf", title: "Convert to PDF", desc: "Office files, pictures, e-mails, e-books and more.", icon: FileUp, group: "Convert to PDF", keywords: "converter create pdf", accept: TO_PDF_ACCEPT, multi: true, run: runToPdf },
  ...TO_PDF.map(([label, accept, words]): ToolDef => ({
    id: `${label.toLowerCase()}-to-pdf`, title: `${label} to PDF`, icon: iconOf(label), group: "Convert to PDF", keywords: words, accept, multi: true,
    desc: TO_PDF_NOTES[label] ?? `Turn ${label} files into PDF.`,
    ...(isImage(label) ? { fields: IMAGES_TO_PDF_FIELDS, run: runImagesToPdf } : { run: runToPdf }),
  })),
];

const DPI: Field = { key: "dpi", label: "Resolution", type: "select", value: "150", options: [["72", "72 DPI (screen)"], ["150", "150 DPI (standard)"], ["300", "300 DPI (print)"]] };

const toPicture = (id: string, title: string, format: "jpeg" | "png" | "tiff" | "svg", desc: string): ToolDef => ({
  id, title, desc, icon: FileImage, group: "Convert from PDF", accept: PDF, fields: [DPI, pagesField()],
  run: async ([file], o, progress) => {
    const pages = await pagesOf(file, o);
    const onPage = (d: number, t: number) => progress(`Rendering page ${d} of ${t}`);
    if (format === "jpeg" || format === "png") return { files: await pdfToImages(file, `image/${format}`, o.num("dpi"), pages, onPage) };
    return { files: await (await import("../lib/pictures")).pdfToPictures(file, format, o.num("dpi"), pages, onPage) };
  },
});

const toDocument = (id: string, title: string, format: DocFormat, desc: string, keywords = ""): ToolDef => ({
  id, title, desc, keywords, icon: iconOf(title), group: "Convert from PDF", accept: PDF,
  run: async ([file], _, progress) => ({ files: [await (await import("../lib/writers")).convertPdf(file, format, progress)] }),
});

const WORD = "Editable text, headings, lists and pictures. Complex layouts are simplified.";
const SLIDES = "One slide per page with movable text boxes and pictures. Backgrounds and drawings are left out.";
const TABLES = "Puts the text into rows and columns, one sheet per page.";
const text: Pick<ToolDef, "accept" | "icon" | "group" | "run"> = { accept: PDF, icon: FileType, group: "Convert from PDF", run: async ([file]) => ({ files: [await pdfToText(file)] }) };

const fromPdfTools: ToolDef[] = [
  {
    id: "from-pdf", title: "Convert PDF to …", desc: "Choose any target format.", icon: FileDown, group: "Convert from PDF", keywords: "converter export", accept: PDF,
    fields: [{ key: "format", label: "Convert to", type: "select", value: "docx", options: [["docx", "Word (.docx)"], ["xlsx", "Excel (.xlsx)"], ["pptx", "PowerPoint (.pptx)"], ["odt", "OpenDocument text (.odt)"], ["ods", "OpenDocument sheet (.ods)"], ["odp", "OpenDocument slides (.odp)"], ["rtf", "Rich text (.rtf)"], ["epub", "E-book (.epub)"], ["html", "Web page (.html)"], ["md", "Markdown (.md)"]] }],
    run: async ([file], o, progress) => ({ files: [await (await import("../lib/writers")).convertPdf(file, o.str("format") as DocFormat, progress)] }),
  },
  toDocument("pdf-to-word", "PDF to Word", "docx", WORD, "docx doc document"),
  toDocument("pdf-to-powerpoint", "PDF to PowerPoint", "pptx", SLIDES, "pptx ppt slides"),
  toDocument("pdf-to-excel", "PDF to Excel", "xlsx", TABLES, "xlsx xls table spreadsheet"),
  { ...toPicture("to-images", "PDF to Images", "png", "Export pages as PNG pictures."), keywords: "png picture photo" },
  toPicture("pdf-to-jpg", "PDF to JPG", "jpeg", "Export pages as JPG pictures."),
  toPicture("pdf-to-png", "PDF to PNG", "png", "Export pages as PNG pictures."),
  toPicture("pdf-to-svg", "PDF to SVG", "svg", "Page picture with selectable text in an SVG file. Lines are not editable shapes."),
  toPicture("pdf-to-tiff", "PDF to TIFF", "tiff", "Uncompressed TIFF pictures, one per page."),
  toDocument("pdf-to-docx", "PDF to DOCX", "docx", WORD),
  toDocument("pdf-to-pptx", "PDF to PPTX", "pptx", SLIDES),
  toDocument("pdf-to-xlsx", "PDF to XLSX", "xlsx", TABLES),
  toDocument("pdf-to-odt", "PDF to ODT", "odt", WORD, "libreoffice writer"),
  toDocument("pdf-to-ods", "PDF to ODS", "ods", TABLES, "libreoffice calc"),
  toDocument("pdf-to-odp", "PDF to ODP", "odp", SLIDES, "libreoffice impress"),
  { id: "text", title: "PDF to Text", desc: "Pull out all selectable text as .txt.", keywords: "txt", ...text },
  toDocument("pdf-to-rtf", "PDF to RTF", "rtf", WORD),
  toDocument("pdf-to-epub", "PDF to EPUB", "epub", "E-book with one chapter per page.", "ebook kindle"),
  toDocument("pdf-to-html", "PDF to HTML", "html", "One web page with all text and pictures.", "website"),
  toDocument("pdf-to-markdown", "PDF to Markdown", "md", "Headings, lists and emphasis as Markdown.", "md"),
  { id: "pdf-to-pdfa", title: "PDF to PDF/A", desc: "Make an archive copy for long-term storage.", icon: FileText, group: "Convert from PDF", keywords: "archive", ...PDFA_TOOL },
];

const toImage = (from: string, accept: string, to: "JPG" | "PNG"): ToolDef => ({
  id: `${from.toLowerCase()}-to-${to.toLowerCase()}`, title: `${from} to ${to}`, desc: `Convert ${from} pictures to ${to}.`, icon: ImageIcon, group: "Convert images", accept, multi: true,
  run: async (files, _, progress) => ({ files: await (await import("../lib/pictures")).convertImages(files, to === "JPG" ? "jpeg" : "png", progress) }),
});

const imageTools: ToolDef[] = [
  { id: "compress-images", title: "Compress images", desc: "Make pictures smaller, down to an exact KB limit.", icon: ImageIcon, group: "Convert images", keywords: "reduce photo size kb", href: "/tools/everyday/image-converter/" },
  toImage("PNG", "image/png,.png", "JPG"),
  toImage("JPG", "image/jpeg,.jpg,.jpeg", "PNG"),
  toImage("HEIC", ".heic,.heif", "JPG"),
  toImage("HEIC", ".heic,.heif", "PNG"),
  toImage("WEBP", "image/webp,.webp", "JPG"),
  toImage("WEBP", "image/webp,.webp", "PNG"),
  toImage("SVG", "image/svg+xml,.svg", "JPG"),
  toImage("SVG", "image/svg+xml,.svg", "PNG"),
  { ...toImage("TIFF", "image/tiff,.tif,.tiff", "JPG") },
];

export const GROUPS: ToolGroup[] = ["Create", "Invoices", "Edit", "Organize", "Optimize & repair", "Security", "View & check", "Convert to PDF", "Convert from PDF", "Convert images"];
export const FREQUENT = ["merge", "split", "compress", "edit", "sign", "to-pdf", "images", "to-images", "protect", "ocr"];
export const TOOLS: ToolDef[] = [...createTools, ...invoiceTools, ...editTools, ...organizeTools, ...optimizeTools, ...securityTools, ...checkTools, ...toPdfTools, ...fromPdfTools, ...imageTools];
