"use client";

import React, { useEffect, useState } from "react";
import {
  Combine,
  Scissors,
  ListOrdered,
  FileMinus,
  RotateCw,
  Images,
  FileImage,
  Hash,
  Stamp,
  Upload,
  FileText,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
  Loader2,
  Lock,
  CheckCircle2,
  FileType,
  Split,
  FilePlus2,
  Crop,
  LayoutGrid,
  Signature,
  Tags,
  type LucideIcon,
} from "lucide-react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  OutputFile,
  friendlyPdfError,
  getPageCount,
  mergePdfs,
  extractPages,
  deletePages,
  splitEveryPage,
  rotatePages,
  imagesToPdf,
  pdfToImages,
  addPageNumbers,
  addWatermark,
  pdfToText,
  splitByRanges,
  insertBlankPages,
  cropMargins,
  nUp,
  addImageStamp,
  readMetadata,
  writeMetadata,
  type ImagePageSize,
  type NumberPosition,
  type StampPosition,
  type PdfMeta,
} from "./engine";
import { parsePageRange } from "./page-range";

type ToolId =
  | "merge" | "split" | "split-ranges" | "extract" | "delete" | "rotate" | "blank" | "crop" | "nup"
  | "images" | "to-images" | "text" | "numbers" | "watermark" | "stamp" | "metadata";

interface ToolDef {
  id: ToolId;
  title: string;
  desc: string;
  icon: LucideIcon;
  accepts: "pdf" | "image";
  multi: boolean;
}

const TOOLS: ToolDef[] = [
  { id: "merge", title: "Merge PDFs", desc: "Combine several PDFs into one, in any order.", icon: Combine, accepts: "pdf", multi: true },
  { id: "split", title: "Split PDF", desc: "Save every page as its own PDF (ZIP).", icon: Scissors, accepts: "pdf", multi: false },
  { id: "split-ranges", title: "Split by Ranges", desc: "Cut into parts like 1-3; 4-6; 7-.", icon: Split, accepts: "pdf", multi: false },
  { id: "extract", title: "Extract / Reorder", desc: "Pick pages, or type a new order like 3,1,2.", icon: ListOrdered, accepts: "pdf", multi: false },
  { id: "delete", title: "Delete Pages", desc: "Remove blank or unwanted pages.", icon: FileMinus, accepts: "pdf", multi: false },
  { id: "rotate", title: "Rotate Pages", desc: "Fix sideways or upside-down scans.", icon: RotateCw, accepts: "pdf", multi: false },
  { id: "blank", title: "Insert Blank Pages", desc: "Add empty pages for notes or duplex printing.", icon: FilePlus2, accepts: "pdf", multi: false },
  { id: "crop", title: "Crop Margins", desc: "Trim white borders from pages.", icon: Crop, accepts: "pdf", multi: false },
  { id: "nup", title: "Pages per Sheet", desc: "Print 2 or 4 pages on one sheet.", icon: LayoutGrid, accepts: "pdf", multi: false },
  { id: "images", title: "Images to PDF", desc: "Turn photos or scans into one PDF.", icon: Images, accepts: "image", multi: true },
  { id: "to-images", title: "PDF to Images", desc: "Export pages as JPG or PNG.", icon: FileImage, accepts: "pdf", multi: false },
  { id: "text", title: "PDF to Text", desc: "Pull out all selectable text as .txt.", icon: FileType, accepts: "pdf", multi: false },
  { id: "numbers", title: "Page Numbers", desc: "Stamp page numbers on every page.", icon: Hash, accepts: "pdf", multi: false },
  { id: "watermark", title: "Watermark", desc: "Add a diagonal text watermark.", icon: Stamp, accepts: "pdf", multi: false },
  { id: "stamp", title: "Add Signature / Image", desc: "Place a signature, logo or stamp image.", icon: Signature, accepts: "pdf", multi: false },
  { id: "metadata", title: "Edit Properties", desc: "Change or wipe title, author and other metadata.", icon: Tags, accepts: "pdf", multi: false },
];

interface PickedFile {
  id: string;
  file: File;
  pages?: number;
}

const matches = (f: File, accepts: ToolDef["accepts"]) =>
  accepts === "pdf"
    ? f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    : f.type.startsWith("image/");

const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export function PdfToolkitTool() {
  const [toolId, setToolId] = useState<ToolId>("merge");
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [outputs, setOutputs] = useState<OutputFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  // Options
  const [range, setRange] = useState("");
  const [angle, setAngle] = useState<90 | 180 | 270>(90);
  const [pageSize, setPageSize] = useState<ImagePageSize>("a4");
  const [margin, setMargin] = useState(24);
  const [imgFormat, setImgFormat] = useState<"image/jpeg" | "image/png">("image/jpeg");
  const [dpi, setDpi] = useState(150);
  const [numPos, setNumPos] = useState<NumberPosition>("bottom-center");
  const [numStart, setNumStart] = useState(1);
  const [numFormat, setNumFormat] = useState<"n" | "n-of-total">("n");
  const [wmText, setWmText] = useState("CONFIDENTIAL");
  const [wmOpacity, setWmOpacity] = useState(0.2);
  const [rangeGroups, setRangeGroups] = useState("");
  const [blankAfter, setBlankAfter] = useState("");
  const [cropMm, setCropMm] = useState(10);
  const [perSheet, setPerSheet] = useState<2 | 4>(2);
  const [stampImage, setStampImage] = useState<File | null>(null);
  const [stampPos, setStampPos] = useState<StampPosition>("bottom-right");
  const [stampWidth, setStampWidth] = useState(25);
  const [meta, setMeta] = useState<PdfMeta>({ title: "", author: "", subject: "", keywords: "" });
  const [stripMeta, setStripMeta] = useState(false);

  // Prefill the properties form from the chosen PDF
  const metaFile = toolId === "metadata" ? files[0]?.file : undefined;
  useEffect(() => {
    if (!metaFile) return;
    let alive = true;
    readMetadata(metaFile)
      .then((m) => alive && setMeta(m))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [metaFile]);

  const tool = TOOLS.find((t) => t.id === toolId)!;

  const selectTool = (id: ToolId) => {
    const next = TOOLS.find((t) => t.id === id)!;
    setToolId(id);
    setOutputs([]);
    setError("");
    setRange("");
    // Keep files that still fit the new tool
    setFiles((prev) => {
      const kept = prev.filter((p) => matches(p.file, next.accepts));
      return next.multi ? kept : kept.slice(0, 1);
    });
  };

  const addFiles = async (list: File[]) => {
    const ok = list.filter((f) => matches(f, tool.accepts));
    setError(ok.length < list.length ? `Skipped ${list.length - ok.length} file(s): this tool needs ${tool.accepts === "pdf" ? "PDFs" : "images"}.` : "");
    if (ok.length === 0) return;
    const picked: PickedFile[] = ok.map((file) => ({ id: Math.random().toString(36).slice(2, 10), file }));
    setFiles((prev) => (tool.multi ? [...prev, ...picked] : picked.slice(0, 1)));
    setOutputs([]);

    if (tool.accepts !== "pdf") return;
    for (const p of picked) {
      try {
        const pages = await getPageCount(p.file);
        setFiles((prev) => prev.map((f) => (f.id === p.id ? { ...f, pages } : f)));
      } catch (e) {
        setFiles((prev) => prev.filter((f) => f.id !== p.id));
        setError(`${p.file.name}: ${friendlyPdfError(e)}`);
      }
    }
  };

  const move = (index: number, dir: -1 | 1) => {
    setFiles((prev) => {
      const next = [...prev];
      const j = index + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setOutputs([]);
  };

  const run = async () => {
    setError("");
    setOutputs([]);
    const first = files[0];
    if (!first) return;
    const pages = first.pages ?? 0;
    const indices = (required: boolean) => {
      if (!range.trim()) {
        if (required) throw new Error("Enter which pages to use, e.g. 1-3, 5.");
        return undefined;
      }
      return parsePageRange(range, pages);
    };

    setBusy(true);
    setProgress("Working...");
    try {
      let result: OutputFile[];
      switch (toolId) {
        case "merge":
          result = [await mergePdfs(files.map((f) => f.file))];
          break;
        case "split":
          result = await splitEveryPage(first.file);
          break;
        case "extract":
          result = [await extractPages(first.file, indices(true)!)];
          break;
        case "delete":
          result = [await deletePages(first.file, indices(true)!)];
          break;
        case "rotate":
          result = [await rotatePages(first.file, angle, indices(false))];
          break;
        case "images":
          result = [await imagesToPdf(files.map((f) => f.file), pageSize, margin)];
          break;
        case "to-images":
          result = await pdfToImages(first.file, imgFormat, dpi, indices(false), (d, t) => setProgress(`Rendering page ${d} of ${t}`));
          break;
        case "numbers":
          result = [await addPageNumbers(first.file, numPos, Math.max(0, numStart), numFormat)];
          break;
        case "watermark":
          result = [await addWatermark(first.file, wmText, wmOpacity)];
          break;
        case "split-ranges":
          result = await splitByRanges(first.file, rangeGroups, parsePageRange);
          break;
        case "blank": {
          const after = blankAfter.split(/[,\s]+/).filter(Boolean).map(Number);
          if (after.length === 0 || after.some((n) => !Number.isInteger(n))) {
            throw new Error("Enter page numbers to insert after, e.g. 2, 5 (0 = before page 1).");
          }
          result = [await insertBlankPages(first.file, after)];
          break;
        }
        case "crop":
          result = [await cropMargins(first.file, cropMm, indices(false))];
          break;
        case "nup":
          result = [await nUp(first.file, perSheet)];
          break;
        case "text":
          result = [await pdfToText(first.file)];
          break;
        case "stamp":
          if (!stampImage) throw new Error("Choose the signature or image to place.");
          result = [await addImageStamp(first.file, stampImage, stampPos, stampWidth, indices(false))];
          break;
        case "metadata":
          result = [await writeMetadata(first.file, meta, stripMeta)];
          break;
      }
      setOutputs(result);
    } catch (e) {
      setError(friendlyPdfError(e));
    } finally {
      setBusy(false);
      setProgress("");
    }
  };

  const downloadAll = async () => {
    if (outputs.length === 1) return saveAs(outputs[0].blob, outputs[0].name);
    const zip = new JSZip();
    outputs.forEach((o) => zip.file(o.name, o.blob));
    saveAs(await zip.generateAsync({ type: "blob" }), `${tool.id}_files.zip`);
  };

  const needsRange = toolId === "extract" || toolId === "delete";
  const optionalRange = toolId === "rotate" || toolId === "to-images" || toolId === "crop" || toolId === "stamp";
  const canRun =
    !busy &&
    files.length >= (toolId === "merge" ? 2 : 1) &&
    (tool.accepts !== "pdf" || files.every((f) => f.pages !== undefined)) &&
    (!needsRange || range.trim().length > 0) &&
    (toolId !== "split-ranges" || rangeGroups.trim().length > 0) &&
    (toolId !== "blank" || blankAfter.trim().length > 0) &&
    (toolId !== "stamp" || stampImage !== null);

  const selectClass = "w-full h-10 rounded-lg border bg-background px-3 text-sm font-medium";

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-24 px-4 sm:px-6">
      <div className="text-center space-y-2 pt-6">
        <h2 className="text-3xl sm:text-4xl font-black tracking-tight flex justify-center items-center gap-3">
          <FileText className="w-9 h-9 text-primary" /> PDF Toolkit
        </h2>
        <p className="text-muted-foreground font-medium">
          Merge, split, reorder, rotate, number and convert PDFs.
        </p>
        <p className="text-xs text-muted-foreground font-medium flex justify-center items-center gap-1">
          <Lock className="w-3.5 h-3.5" /> Runs entirely in your browser. Files never leave your device.
        </p>
      </div>

      {/* Tool picker */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5" role="tablist" aria-label="PDF tools">
        {TOOLS.map(({ id, title, desc, icon: Icon }) => {
          const active = id === toolId;
          return (
            <button
              key={id}
              role="tab"
              aria-selected={active}
              onClick={() => selectTool(id)}
              className={`text-left p-3 rounded-xl border-2 transition-all ${
                active ? "border-primary bg-primary/10" : "border-border hover:border-primary/40 bg-card/50"
              }`}
            >
              <Icon className={`w-5 h-5 mb-1.5 ${active ? "text-primary" : "text-muted-foreground"}`} />
              <span className="block text-sm font-bold leading-tight">{title}</span>
              <span className="hidden sm:block text-[11px] text-muted-foreground mt-0.5 leading-snug">{desc}</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border bg-card/60 p-4 sm:p-6 space-y-5">
        <div>
          <h3 className="text-lg font-bold">{tool.title}</h3>
          <p className="text-sm text-muted-foreground">{tool.desc}</p>
        </div>

        {/* Drop zone */}
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            addFiles(Array.from(e.dataTransfer.files));
          }}
          className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
            isDragging ? "border-primary bg-primary/10" : "border-primary/25 bg-primary/5 hover:bg-primary/10"
          }`}
        >
          <Upload className="w-8 h-8 text-primary/70 mb-2" />
          <span className="font-semibold text-sm">
            Drop {tool.accepts === "pdf" ? (tool.multi ? "PDFs" : "a PDF") : "images"} here or click to browse
          </span>
          <input
            type="file"
            className="hidden"
            multiple={tool.multi}
            accept={tool.accepts === "pdf" ? "application/pdf,.pdf" : "image/*"}
            onChange={(e) => {
              if (e.target.files) addFiles(Array.from(e.target.files));
              e.target.value = "";
            }}
          />
        </label>

        {/* File list */}
        {files.length > 0 && (
          <ul className="space-y-2">
            {files.map((f, i) => (
              <li key={f.id} className="flex items-center gap-3 bg-background border rounded-lg p-2.5">
                {tool.multi && <span className="w-6 text-center text-xs font-bold text-muted-foreground">{i + 1}</span>}
                <FileText className="w-5 h-5 text-red-500 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{f.file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {kb(f.file.size)}
                    {tool.accepts === "pdf" && (f.pages === undefined ? " · reading..." : ` · ${f.pages} page${f.pages === 1 ? "" : "s"}`)}
                  </p>
                </div>
                {tool.multi && (
                  <>
                    <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="p-1.5 rounded-md hover:bg-muted disabled:opacity-30">
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button onClick={() => move(i, 1)} disabled={i === files.length - 1} aria-label="Move down" className="p-1.5 rounded-md hover:bg-muted disabled:opacity-30">
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button onClick={() => removeFile(f.id)} aria-label={`Remove ${f.file.name}`} className="p-1.5 rounded-md text-red-500 hover:bg-red-500/10">
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* Options */}
        {files.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {(needsRange || optionalRange) && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="pdf-range">
                  {toolId === "extract" ? "Pages to keep, in order" : toolId === "delete" ? "Pages to delete" : "Pages (leave empty for all)"}
                </Label>
                <Input
                  id="pdf-range"
                  value={range}
                  onChange={(e) => setRange(e.target.value)}
                  placeholder={toolId === "extract" ? "e.g. 1-3, 5 or 3,1,2" : "e.g. 2, 4-6"}
                />
                <p className="text-xs text-muted-foreground">Use commas and ranges. &quot;5-&quot; means page 5 to the end.</p>
              </div>
            )}

            {toolId === "rotate" && (
              <div className="space-y-1.5">
                <Label htmlFor="pdf-angle">Rotate by</Label>
                <select id="pdf-angle" className={selectClass} value={angle} onChange={(e) => setAngle(Number(e.target.value) as 90 | 180 | 270)}>
                  <option value={90}>90° clockwise</option>
                  <option value={180}>180°</option>
                  <option value={270}>90° counter-clockwise</option>
                </select>
              </div>
            )}

            {toolId === "images" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-pagesize">Page size</Label>
                  <select id="pdf-pagesize" className={selectClass} value={pageSize} onChange={(e) => setPageSize(e.target.value as ImagePageSize)}>
                    <option value="a4">A4</option>
                    <option value="letter">US Letter</option>
                    <option value="fit">Same as image</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-margin">Margin</Label>
                  <select id="pdf-margin" className={selectClass} value={margin} onChange={(e) => setMargin(Number(e.target.value))}>
                    <option value={0}>None</option>
                    <option value={24}>Small</option>
                    <option value={48}>Large</option>
                  </select>
                </div>
              </>
            )}

            {toolId === "to-images" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-imgformat">Format</Label>
                  <select id="pdf-imgformat" className={selectClass} value={imgFormat} onChange={(e) => setImgFormat(e.target.value as "image/jpeg" | "image/png")}>
                    <option value="image/jpeg">JPG (smaller)</option>
                    <option value="image/png">PNG (sharp text)</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-dpi">Resolution</Label>
                  <select id="pdf-dpi" className={selectClass} value={dpi} onChange={(e) => setDpi(Number(e.target.value))}>
                    <option value={72}>72 DPI (screen)</option>
                    <option value={150}>150 DPI (standard)</option>
                    <option value={300}>300 DPI (print)</option>
                  </select>
                </div>
              </>
            )}

            {toolId === "numbers" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-numpos">Position</Label>
                  <select id="pdf-numpos" className={selectClass} value={numPos} onChange={(e) => setNumPos(e.target.value as NumberPosition)}>
                    <option value="bottom-center">Bottom center</option>
                    <option value="bottom-right">Bottom right</option>
                    <option value="top-right">Top right</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-numformat">Style</Label>
                  <select id="pdf-numformat" className={selectClass} value={numFormat} onChange={(e) => setNumFormat(e.target.value as "n" | "n-of-total")}>
                    <option value="n">1, 2, 3</option>
                    <option value="n-of-total">1 / 10</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-numstart">Start at</Label>
                  <Input id="pdf-numstart" type="number" min={0} value={numStart} onChange={(e) => setNumStart(Number(e.target.value) || 0)} />
                </div>
              </>
            )}

            {toolId === "split-ranges" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="pdf-groups">Parts (one per line, or separated by ;)</Label>
                <textarea
                  id="pdf-groups"
                  value={rangeGroups}
                  onChange={(e) => setRangeGroups(e.target.value)}
                  rows={3}
                  placeholder={"1-3\n4-6\n7-"}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm font-mono"
                />
                <p className="text-xs text-muted-foreground">Each line becomes its own PDF. Pages can repeat across parts.</p>
              </div>
            )}

            {toolId === "blank" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="pdf-blank">Insert a blank page after page(s)</Label>
                <Input id="pdf-blank" value={blankAfter} onChange={(e) => setBlankAfter(e.target.value)} placeholder="e.g. 2, 5 (0 = at the start)" />
              </div>
            )}

            {toolId === "crop" && (
              <div className="space-y-1.5">
                <Label htmlFor="pdf-crop">Trim from each side: {cropMm} mm</Label>
                <input id="pdf-crop" type="range" min={2} max={40} step={1} value={cropMm} onChange={(e) => setCropMm(Number(e.target.value))} className="w-full accent-primary" />
              </div>
            )}

            {toolId === "nup" && (
              <div className="space-y-1.5">
                <Label htmlFor="pdf-nup">Pages per sheet</Label>
                <select id="pdf-nup" className={selectClass} value={perSheet} onChange={(e) => setPerSheet(Number(e.target.value) as 2 | 4)}>
                  <option value={2}>2 per sheet (landscape A4)</option>
                  <option value={4}>4 per sheet (portrait A4)</option>
                </select>
              </div>
            )}

            {toolId === "stamp" && (
              <>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="pdf-stamp-img">Signature or image (PNG with transparency works best)</Label>
                  <Input id="pdf-stamp-img" type="file" accept="image/*" onChange={(e) => setStampImage(e.target.files?.[0] ?? null)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-stamp-pos">Position</Label>
                  <select id="pdf-stamp-pos" className={selectClass} value={stampPos} onChange={(e) => setStampPos(e.target.value as StampPosition)}>
                    <option value="bottom-right">Bottom right</option>
                    <option value="bottom-left">Bottom left</option>
                    <option value="top-right">Top right</option>
                    <option value="top-left">Top left</option>
                    <option value="center">Center</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-stamp-w">Width: {stampWidth}% of page</Label>
                  <input id="pdf-stamp-w" type="range" min={5} max={80} step={1} value={stampWidth} onChange={(e) => setStampWidth(Number(e.target.value))} className="w-full accent-primary" />
                </div>
              </>
            )}

            {toolId === "metadata" && (
              <>
                {(["title", "author", "subject", "keywords"] as const).map((k) => (
                  <div key={k} className="space-y-1.5">
                    <Label htmlFor={`pdf-meta-${k}`} className="capitalize">
                      {k}
                      {k === "keywords" ? " (comma separated)" : ""}
                    </Label>
                    <Input
                      id={`pdf-meta-${k}`}
                      value={meta[k]}
                      disabled={stripMeta}
                      onChange={(e) => setMeta((m) => ({ ...m, [k]: e.target.value }))}
                    />
                  </div>
                ))}
                <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
                  <input type="checkbox" checked={stripMeta} onChange={(e) => setStripMeta(e.target.checked)} className="h-4 w-4 accent-primary" />
                  Remove all properties (author, software, dates) before sharing
                </label>
              </>
            )}

            {toolId === "watermark" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-wmtext">Text</Label>
                  <Input id="pdf-wmtext" value={wmText} maxLength={60} onChange={(e) => setWmText(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-wmopacity">Opacity: {Math.round(wmOpacity * 100)}%</Label>
                  <input
                    id="pdf-wmopacity"
                    type="range"
                    min={0.05}
                    max={0.6}
                    step={0.05}
                    value={wmOpacity}
                    onChange={(e) => setWmOpacity(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                </div>
              </>
            )}
          </div>
        )}

        {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}

        {files.length > 0 && (
          <Button onClick={run} disabled={!canRun} className="w-full h-12 text-base font-bold rounded-xl">
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> {progress}
              </>
            ) : toolId === "merge" && files.length < 2 ? (
              "Add at least 2 PDFs"
            ) : (
              tool.title
            )}
          </Button>
        )}

        {outputs.length > 0 && (
          <div className="rounded-xl border-2 border-green-500/60 bg-green-500/5 p-4 space-y-3">
            <p className="font-bold flex items-center gap-2 text-green-700 dark:text-green-400">
              <CheckCircle2 className="w-5 h-5" /> Done: {outputs.length} file{outputs.length === 1 ? "" : "s"} ready
            </p>
            <ul className="space-y-1.5 max-h-56 overflow-y-auto">
              {outputs.map((o) => (
                <li key={o.name} className="flex items-center justify-between gap-2 text-sm bg-background border rounded-lg px-3 py-2">
                  <span className="truncate font-medium">{o.name}</span>
                  <span className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-muted-foreground">{kb(o.blob.size)}</span>
                    <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => saveAs(o.blob, o.name)} aria-label={`Download ${o.name}`}>
                      <Download className="w-4 h-4" />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
            <Button onClick={downloadAll} className="w-full font-bold">
              <Download className="w-4 h-4 mr-2" /> {outputs.length === 1 ? "Download" : `Download all (${outputs.length}) as ZIP`}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default PdfToolkitTool;
