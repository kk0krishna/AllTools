import {
  BadgeCheck, Camera, Contrast, Eye, EyeOff, FileCheck2, FileInput, FileLock2, FilePen, FileSearch, FileText, FileX2, Gauge, Hash, Heading, Info, Images, KeyRound,
  Layers, Layers2, LetterText, LockOpen, Mail, Maximize, MonitorCog, Palette, Paintbrush, QrCode, Receipt, ReceiptText, ScanLine, ScanText, Search, Shrink, Signature, SquarePen, Stamp,
  Tags, TextCursorInput, Wrench, GitCompare, LayoutDashboard, BriefcaseBusiness, ShieldCheck, type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import {
  addImageStamp, addPageNumbers, addWatermark, imagesToPdf, readMetadata, writeMetadata, type ImagePageSize, type NumberPosition, type StampPosition,
} from "../engine";
import { IMAGES, PDF, type Field, type ToolDef } from "../types";
import { pagesField, pagesOf } from "./organize";

type Views = typeof import("./views");
const view = (name: keyof Views) => dynamic(() => import("./views").then((m) => m[name]), { ssr: false });
const interactive = (id: string, title: string, desc: string, icon: LucideIcon, group: ToolDef["group"], name: keyof Views, keywords = ""): ToolDef => ({
  id, title, desc, icon, group, keywords, view: view(name),
});

const CORNERS: [string, string][] = [["bottom-right", "Bottom right"], ["bottom-left", "Bottom left"], ["top-right", "Top right"], ["top-left", "Top left"], ["center", "Center"]];
const metaField = (key: string, label: string): Field => ({ key, label, type: "text", show: (o) => !o.bool("strip") });

export const IMAGES_TO_PDF_FIELDS: Field[] = [
  { key: "size", label: "Page size", type: "select", value: "a4", options: [["a4", "A4"], ["letter", "US Letter"], ["fit", "Same as image"]] },
  { key: "margin", label: "Margin", type: "select", value: "24", options: [["0", "None"], ["24", "Small"], ["48", "Large"]] },
];
export const runImagesToPdf: NonNullable<ToolDef["run"]> = async (files, o) => ({ files: [await imagesToPdf(files, o.str("size") as ImagePageSize, o.num("margin"))] });

export const createTools: ToolDef[] = [
  { id: "write", title: "Write PDF", desc: "Type and format a document, then export it.", icon: LetterText, group: "Create", keywords: "create document word", href: "/tools/office/docs/" },
  interactive("camera", "Create PDF with a camera", "Photograph pages; corners and shadows are corrected.", Camera, "Create", "CameraView", "scan scanner photo"),
  interactive("straighten", "Straighten scans", "Cut the page out of a photo and make it flat.", ScanLine, "Create", "StraightenView", "deskew perspective crop scan"),
  { id: "images", title: "Images to PDF", desc: "Turn photos or scans into one PDF.", icon: Images, group: "Create", keywords: "jpg png photo", accept: IMAGES, multi: true, fields: IMAGES_TO_PDF_FIELDS, run: runImagesToPdf },
  {
    id: "collage", title: "Create photo collage", desc: "Put several photos on one page.", icon: LayoutDashboard, group: "Create", keywords: "pictures grid", accept: IMAGES, multi: true, minFiles: 2,
    fields: [
      { key: "cols", label: "Photos per row", type: "number", value: 2, min: 1, max: 8 },
      { key: "gap", label: "Space between photos", type: "range", value: 12, min: 0, max: 40 },
      { key: "bg", label: "Background", type: "color", value: "#ffffff" },
      { key: "wide", label: "Landscape page", type: "checkbox", value: false },
    ],
    run: async (files, o) => ({ files: [await (await import("../lib/create")).makeCollage(files, Math.max(1, Math.round(o.num("cols"))), o.num("gap"), o.str("bg"), o.bool("wide"))] }),
  },
  {
    id: "card", title: "Create card", desc: "Greeting or invitation card with your photo.", icon: Mail, group: "Create", keywords: "greeting birthday invitation",
    fields: [
      { key: "title", label: "Title", type: "text", value: "Happy Birthday!", wide: true },
      { key: "message", label: "Message", type: "textarea", wide: true },
      { key: "from", label: "From", type: "text" },
      { key: "photo", label: "Photo (optional)", type: "file", accept: IMAGES },
      { key: "bg", label: "Card colour", type: "color", value: "#fff7ed" },
      { key: "color", label: "Text colour", type: "color", value: "#7c2d12" },
    ],
    run: async (_, o) => ({ files: [await (await import("../lib/create")).makeCard({ title: o.str("title"), message: o.str("message"), from: o.str("from"), photo: o.file("photo"), background: o.str("bg"), color: o.str("color") })] }),
  },
  interactive("make-form", "Create PDF form", "Build a form with text fields, checkboxes and dropdowns.", TextCursorInput, "Create", "FormView", "fillable"),
  {
    id: "application", title: "Create PDF job application", desc: "Cover page, letter, CV and certificates in one PDF.", icon: BriefcaseBusiness, group: "Create", keywords: "cv resume cover letter", accept: `${PDF},${IMAGES}`, multi: true,
    fields: [
      { key: "name", label: "Your name", type: "text", required: true },
      { key: "position", label: "Position", type: "text" },
      { key: "contact", label: "Your address, phone, e-mail", type: "textarea" },
      { key: "company", label: "Company address", type: "textarea" },
      { key: "letter", label: "Letter (leave empty to skip)", type: "textarea", wide: true, hint: "Files above follow the letter in this order: CV first, then certificates." },
    ],
    run: async (files, o, progress) => ({ files: [await (await import("../lib/create")).makeApplication(files, { name: o.str("name"), contact: o.str("contact"), position: o.str("position"), company: o.str("company"), letter: o.str("letter") }, progress)] }),
  },
  { id: "qr", title: "Generate QR code", desc: "QR codes for links, text, Wi-Fi and more.", icon: QrCode, group: "Create", href: "/tools/everyday/qr-code-generator/" },
];

export const invoiceTools: ToolDef[] = [
  interactive("invoice", "Create invoice", "Fill in a form, see the invoice live, save as PDF.", Receipt, "Invoices", "InvoiceView", "bill visually gst"),
  interactive("e-invoice", "Create electronic invoice", "ZUGFeRD / Factur-X PDF plus XML (EN 16931).", ReceiptText, "Invoices", "EInvoiceView", "xrechnung zugferd factur-x"),
  interactive("to-e-invoice", "PDF invoice to e-invoice", "Add machine-readable data to a finished invoice PDF.", FileInput, "Invoices", "AttachInvoiceView", "zugferd factur-x"),
  {
    id: "xml-invoice", title: "XML e-invoice to PDF", desc: "Make an XRechnung, ZUGFeRD or UBL invoice readable.", icon: FileText, group: "Invoices", keywords: "xrechnung view cii ubl", accept: `.xml,text/xml,${PDF}`, raw: true,
    run: async ([file]) => (await import("../lib/e-invoice")).xmlToPdf(file),
  },
  {
    id: "check-invoice", title: "Validate e-invoice", desc: "Check required fields and totals.", icon: BadgeCheck, group: "Invoices", keywords: "verify xrechnung", accept: `.xml,text/xml,${PDF}`, raw: true,
    run: async ([file]) => ({ report: await (await import("../lib/e-invoice")).validateEInvoice(file) }),
  },
];

export const editTools: ToolDef[] = [
  interactive("edit", "Edit PDF", "Write, draw, insert images and signatures, black out, rearrange pages and fill in forms, all in one place.", FilePen, "Edit", "EditView", "editor change write"),
  interactive("annotate", "Annotate PDF", "Highlight, comment and draw.", Paintbrush, "Edit", "AnnotateView", "comment highlight mark notes"),
  interactive("fill", "Fill out PDF", "Fill in forms, with or without form fields.", SquarePen, "Edit", "FillView", "form complete"),
  interactive("fillable", "Make PDF fillable", "Add form fields to an existing PDF.", TextCursorInput, "Edit", "FormView", "form fields"),
  {
    id: "watermark", title: "Add watermark", desc: "Stamp diagonal text across every page.", icon: Stamp, group: "Edit", accept: PDF,
    fields: [{ key: "text", label: "Text", type: "text", value: "CONFIDENTIAL", required: true }, { key: "opacity", label: "Opacity (%)", type: "range", value: 20, min: 5, max: 60, step: 5 }],
    run: async ([file], o) => ({ files: [await addWatermark(file, o.str("text"), o.num("opacity") / 100)] }),
  },
  {
    id: "numbers", title: "Add page numbers", desc: "Number every page.", icon: Hash, group: "Edit", accept: PDF,
    fields: [
      { key: "pos", label: "Position", type: "select", value: "bottom-center", options: [["bottom-center", "Bottom center"], ["bottom-right", "Bottom right"], ["top-right", "Top right"]] },
      { key: "format", label: "Style", type: "select", value: "n", options: [["n", "1, 2, 3"], ["n-of-total", "1 / 10"]] },
      { key: "start", label: "Start at", type: "number", value: 1, min: 0 },
    ],
    run: async ([file], o) => ({ files: [await addPageNumbers(file, o.str("pos") as NumberPosition, Math.max(0, o.num("start")), o.str("format") as "n" | "n-of-total")] }),
  },
  {
    id: "header", title: "Add header and footer", desc: "Text, date, file name or page numbers on every page.", icon: Heading, group: "Edit", accept: PDF,
    fields: [
      { key: "header", label: "Header", type: "text", placeholder: "e.g. {file}", wide: true },
      { key: "footer", label: "Footer", type: "text", value: "Page {page} of {total}", wide: true, hint: "Placeholders: {page} {total} {date} {file}" },
      { key: "align", label: "Align", type: "select", value: "center", options: [["left", "Left"], ["center", "Center"], ["right", "Right"]] },
      { key: "size", label: "Text size", type: "number", value: 10, min: 5, max: 40 },
      { key: "color", label: "Colour", type: "color", value: "#404040" },
      pagesField(),
    ],
    run: async ([file], o) => ({ files: [await (await import("../lib/page-ops")).addHeaderFooter(file, { header: o.str("header"), footer: o.str("footer"), align: o.str("align") as "left", size: o.num("size"), color: o.str("color") }, await pagesOf(file, o))] }),
  },
  {
    id: "overlay", title: "PDF Overlay", desc: "Lay one PDF over another, e.g. letterhead.", icon: Layers, group: "Edit", keywords: "letterhead background stationery", accept: PDF,
    fields: [
      { key: "layer", label: "PDF to lay over it", type: "file", accept: PDF, required: true, wide: true },
      { key: "place", label: "Place it", type: "select", value: "front", options: [["front", "In front of the pages"], ["behind", "Behind the pages (letterhead)"]] },
      { key: "opacity", label: "Opacity (%)", type: "range", value: 100, min: 10, max: 100, step: 5 },
      { key: "repeat", label: "Repeat it when it has fewer pages", type: "checkbox", value: true },
    ],
    run: async ([file], o) => ({ files: [await (await import("../lib/page-ops")).overlayPdf(file, o.file("layer")!, o.str("place") === "behind", o.bool("repeat"), o.num("opacity") / 100)] }),
  },
  {
    id: "stamp", title: "Add image or logo", desc: "Place a logo, stamp or signature picture on many pages at once.", icon: Images, group: "Edit", keywords: "signature stamp logo", accept: PDF,
    fields: [
      { key: "image", label: "Image (PNG with transparency works best)", type: "file", accept: IMAGES, required: true, wide: true },
      { key: "pos", label: "Position", type: "select", value: "bottom-right", options: CORNERS },
      { key: "width", label: "Width (% of page)", type: "range", value: 25, min: 5, max: 80 },
      pagesField(),
    ],
    run: async ([file], o) => ({ files: [await addImageStamp(file, o.file("image")!, o.str("pos") as StampPosition, o.num("width"), await pagesOf(file, o))] }),
  },
  {
    id: "resize", title: "Change PDF page size", desc: "Convert pages to A4, A5, Letter and more.", icon: Maximize, group: "Edit", keywords: "scale a4 letter resize", accept: PDF,
    fields: [
      { key: "paper", label: "New size", type: "select", value: "a4", options: [["a3", "A3"], ["a4", "A4"], ["a5", "A5"], ["a6", "A6"], ["letter", "US Letter"], ["legal", "US Legal"]] },
      { key: "turn", label: "Orientation", type: "select", value: "auto", options: [["auto", "Same as each page"], ["portrait", "Portrait"], ["landscape", "Landscape"]] },
      { key: "margin", label: "Extra margin (mm)", type: "number", value: 0, min: 0, max: 50, hint: "Links and form fields are not carried over." },
    ],
    run: async ([file], o) => ({ files: [await (await import("../lib/page-ops")).resizePages(file, o.str("paper"), o.str("turn") as "auto", o.num("margin"))] }),
  },
  {
    id: "metadata", title: "Change PDF document information", desc: "Edit title, author, subject and keywords.", icon: Tags, group: "Edit", keywords: "metadata properties", accept: PDF,
    fields: [metaField("title", "Title"), metaField("author", "Author"), metaField("subject", "Subject"), metaField("keywords", "Keywords (comma separated)")],
    prefill: async (file) => ({ ...(await readMetadata(file)) }),
    run: async ([file], o) => ({ files: [await writeMetadata(file, { title: o.str("title"), author: o.str("author"), subject: o.str("subject"), keywords: o.str("keywords") }, false)] }),
  },
  {
    id: "info", title: "PDF info", desc: "Size, pages, fonts, version and security at a glance.", icon: Info, group: "Edit", keywords: "details properties", accept: PDF, raw: true,
    run: async ([file]) => ({ report: await (await import("../lib/inspect")).describePdf(file) }),
  },
];

const QUALITY: Field = { key: "dpi", label: "Quality", type: "select", value: "150", options: [["100", "100 DPI (small)"], ["150", "150 DPI (standard)"], ["300", "300 DPI (print)"]] };
export const PDFA_TOOL: Pick<ToolDef, "accept" | "fields" | "run"> = {
  accept: PDF,
  fields: [{ ...QUALITY, hint: "Pages are stored as pictures (PDF/A-2b), so text can no longer be selected." }],
  run: async ([file], o, progress) => ({ files: [await (await import("../lib/pdfa")).toPdfA(file, o.num("dpi"), progress)] }),
};

export const optimizeTools: ToolDef[] = [
  {
    id: "compress", title: "Compress PDF", desc: "Make a PDF smaller, down to an exact KB limit.", icon: Shrink, group: "Optimize & repair", keywords: "reduce size shrink kb compressor limit", accept: PDF,
    fields: [
      { key: "level", label: "Compression", type: "select", value: "medium", wide: true, options: [["low", "Keep text (lossless)"], ["medium", "Balanced"], ["high", "Smallest"], ["limit", "Exact KB limit"]] },
      { key: "kb", label: "Largest file size (KB)", type: "number", value: 500, min: 1, required: true, hint: "Quality is lowered only as far as needed.", show: (o) => o.str("level") === "limit" },
      { key: "gray", label: "Black and white (smaller scans)", type: "checkbox", value: false },
    ],
    run: async ([file], o, progress) => {
      const limit = o.str("level") === "limit";
      if (limit && !(o.num("kb") > 0)) throw new Error("Enter a size limit above 0 KB.");
      const { compressPdf } = await import("../lib/compress");
      const made = await compressPdf(file, { level: limit ? "medium" : (o.str("level") as "low" | "medium" | "high"), maxKB: limit ? o.num("kb") : undefined, grayscale: o.bool("gray") }, progress);
      return { files: [made.file], notes: [made.note] };
    },
  },
  {
    id: "grayscale", title: "PDF to grayscale", desc: "Remove all colour; text stays sharp and selectable.", icon: Palette, group: "Optimize & repair", keywords: "black white gray", accept: PDF,
    run: async ([file]) => ({ files: [await (await import("../lib/page-ops")).recolorPdf(file, "gray")] }),
  },
  {
    id: "invert", title: "Invert PDF colors", desc: "Dark mode for PDFs.", icon: Contrast, group: "Optimize & repair", keywords: "dark negative night", accept: PDF,
    run: async ([file]) => ({ files: [await (await import("../lib/page-ops")).recolorPdf(file, "invert")] }),
  },
  {
    id: "web", title: "Web optimize PDF", desc: "Lets browsers show page one before the file has loaded.", icon: Gauge, group: "Optimize & repair", keywords: "linearize fast", accept: PDF,
    run: async ([file]) => ({ files: [await (await import("../lib/qpdf")).linearizePdf(file)] }),
  },
  {
    id: "ocr", title: "PDF OCR", desc: "Make scans searchable and copyable.", icon: ScanText, group: "Optimize & repair", keywords: "text recognition scan searchable", accept: PDF,
    fields: [
      { key: "lang", label: "Language", type: "select", value: "eng", options: [["eng", "English"], ["eng+hin", "English + Hindi"], ["eng+mal", "English + Malayalam"], ["eng+tam", "English + Tamil"], ["eng+tel", "English + Telugu"], ["eng+kan", "English + Kannada"], ["eng+ben", "English + Bengali"], ["eng+mar", "English + Marathi"], ["eng+guj", "English + Gujarati"], ["eng+ara", "English + Arabic"], ["deu", "German"], ["fra", "French"], ["spa", "Spanish"], ["ita", "Italian"], ["por", "Portuguese"], ["rus", "Russian"], ["chi_sim", "Chinese (simplified)"], ["jpn", "Japanese"]], hint: "The language data is downloaded once. Your file is not uploaded." },
      { key: "skip", label: "Skip pages that already have text", type: "checkbox", value: true },
    ],
    run: async ([file], o, progress) => (await import("../lib/inspect")).ocrPdf(file, o.str("lang"), o.bool("skip"), progress),
  },
  {
    id: "repair", title: "Repair PDF", desc: "Rebuild damaged files that will not open.", icon: Wrench, group: "Optimize & repair", keywords: "fix broken corrupt", accept: PDF, raw: true,
    run: async ([file]) => ({ files: [await (await import("../lib/qpdf")).repairPdf(file)], report: "The file was rebuilt. Open it and check that all pages are there: content missing from the damaged file cannot be brought back." }),
  },
  {
    id: "rasterize", title: "Rasterize PDF", desc: "Turn every page into a picture.", icon: Layers2, group: "Optimize & repair", keywords: "image flatten", accept: PDF, fields: [QUALITY],
    run: async ([file], o, progress) => ({ files: [await (await import("../lib/pdfa")).rasterizePdf(file, o.num("dpi"), progress)] }),
  },
  {
    id: "flatten", title: "Flatten PDF", desc: "Make form entries and comments a fixed part of the page.", icon: Layers, group: "Optimize & repair", keywords: "form annotations lock", accept: PDF,
    run: async ([file]) => ({ files: [await (await import("../lib/qpdf")).flattenPdf(file)] }),
  },
  { id: "pdfa", title: "PDF to PDF/A", desc: "Make an archive copy for long-term storage.", icon: FileCheck2, group: "Optimize & repair", keywords: "archive iso", ...PDFA_TOOL },
];

export const securityTools: ToolDef[] = [
  {
    id: "protect", title: "Protect PDF", desc: "Add a password and block printing, copying or editing (AES-256).", icon: FileLock2, group: "Security", keywords: "encrypt lock password", accept: PDF,
    fields: [
      { key: "user", label: "Password to open", type: "password", hint: "There is no way to recover a lost password." },
      { key: "owner", label: "Password to change permissions (optional)", type: "password" },
      { key: "print", label: "Allow printing", type: "checkbox", value: true },
      { key: "copy", label: "Allow copying text", type: "checkbox", value: true },
      { key: "edit", label: "Allow editing", type: "checkbox", value: false },
    ],
    run: async ([file], o) => ({ files: [await (await import("../lib/qpdf")).protectPdf(file, { userPassword: o.str("user"), ownerPassword: o.str("owner"), allowPrint: o.bool("print"), allowCopy: o.bool("copy"), allowEdit: o.bool("edit") })] }),
  },
  {
    id: "unlock", title: "Unlock PDF", desc: "Remove the password from a PDF you can open.", icon: LockOpen, group: "Security", keywords: "decrypt remove password", accept: PDF, raw: true,
    fields: [{ key: "password", label: "Password (leave empty if it opens without one)", type: "password", wide: true, hint: "You need the password. Unknown passwords cannot be cracked here." }],
    run: async ([file], o) => ({ files: [await (await import("../lib/qpdf")).unlockPdf(file, o.str("password"))] }),
  },
  interactive("sign", "Sign PDF", "Draw, type or photograph your signature and place it.", Signature, "Security", "SignView", "signature"),
  interactive("redact", "Redact PDF", "Black out text so it is really gone.", EyeOff, "Security", "RedactView", "black out censor hide"),
  {
    id: "clean", title: "Remove PDF metadata", desc: "Delete author, software and dates before sharing.", icon: FileX2, group: "Security", keywords: "privacy properties", accept: PDF,
    run: async ([file]) => ({ files: [await writeMetadata(file, { title: "", author: "", subject: "", keywords: "" }, true)] }),
  },
  {
    id: "password", title: "Generate password", desc: "Strong random passwords.", icon: KeyRound, group: "Security", keywords: "random secure",
    fields: [{ key: "length", label: "Length", type: "range", value: 16, min: 8, max: 64 }, { key: "symbols", label: "Include symbols", type: "checkbox", value: true }],
    run: async (_, o) => ({ report: (await import("../lib/qpdf")).generatePassword(o.num("length"), o.bool("symbols")) }),
  },
];

export const checkTools: ToolDef[] = [
  interactive("view", "View as PDF", "Open Word, Excel, pictures, e-mails and more as PDF.", Eye, "View & check", "AnyView", "open reader viewer"),
  {
    id: "compare", title: "Compare PDFs", desc: "See what changed between two versions.", icon: GitCompare, group: "View & check", keywords: "diff difference", accept: PDF, multi: true, minFiles: 2,
    run: async (files, _, progress) => {
      if (files.length > 2) throw new Error("Choose exactly two PDFs: the old version first, then the new one.");
      return (await import("../lib/inspect")).comparePdfs(files[0], files[1], progress);
    },
  },
  {
    id: "search", title: "Search in PDFs", desc: "Find a word across many PDFs at once.", icon: Search, group: "View & check", keywords: "find text", accept: PDF, multi: true,
    fields: [{ key: "query", label: "Search for", type: "text", required: true, wide: true }, { key: "case", label: "Match upper and lower case", type: "checkbox", value: false }],
    run: async (files, o, progress) => ({ report: await (await import("../lib/inspect")).searchPdfs(files, o.str("query"), o.bool("case"), progress) }),
  },
  {
    id: "check-pdfa", title: "Check PDF/A", desc: "Quick check of the most common PDF/A rules.", icon: FileSearch, group: "View & check", keywords: "validate archive", accept: PDF, raw: true,
    run: async ([file]) => ({ report: await (await import("../lib/pdfa")).checkPdfA(file) }),
  },
  {
    id: "verify", title: "Verify PDF signatures", desc: "Check who signed and whether the file was changed.", icon: ShieldCheck, group: "View & check", keywords: "digital signature certificate", accept: PDF, raw: true,
    run: async ([file]) => ({ report: await (await import("../lib/signature")).verifySignatures(file) }),
  },
  {
    id: "viewer", title: "Set PDF viewer preferences", desc: "Choose how the PDF opens in Adobe Reader and others.", icon: MonitorCog, group: "View & check", keywords: "open layout display", accept: PDF,
    fields: [
      { key: "mode", label: "Side panel", type: "select", value: "UseNone", options: [["UseNone", "None"], ["UseOutlines", "Bookmarks"], ["UseThumbs", "Page thumbnails"], ["UseAttachments", "Attachments"], ["FullScreen", "Full screen"]] },
      { key: "layout", label: "Page layout", type: "select", value: "OneColumn", options: [["OneColumn", "Continuous"], ["SinglePage", "Single page"], ["TwoColumnLeft", "Two columns"], ["TwoPageRight", "Book (cover alone)"]] },
      { key: "fit", label: "Fit the window to the page", type: "checkbox", value: false },
      { key: "center", label: "Center the window", type: "checkbox", value: false },
      { key: "title", label: "Show the document title instead of the file name", type: "checkbox", value: true },
      { key: "bar", label: "Hide the toolbar", type: "checkbox", value: false },
      { key: "rtl", label: "Right-to-left reading", type: "checkbox", value: false },
    ],
    run: async ([file], o) => ({ files: [await (await import("../lib/page-ops")).setViewerPreferences(file, { pageMode: o.str("mode"), pageLayout: o.str("layout"), fitWindow: o.bool("fit"), centerWindow: o.bool("center"), showTitle: o.bool("title"), hideToolbar: o.bool("bar"), rightToLeft: o.bool("rtl") })] }),
  },
];
