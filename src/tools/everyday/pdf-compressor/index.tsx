"use client";

import React, { useState } from "react";
import { Upload, FileText, ArrowRight, Download, CheckCircle2, AlertCircle, XCircle, Trash2, FilePlus, Lock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { processPDF, PDFFile, PDFProcessResult, PDFRequirement, CompressionLevel } from "./engine";
import { saveAs } from "file-saver";
import JSZip from "jszip";

const LEVELS: { id: CompressionLevel; title: string; hint: string }[] = [
  { id: "low", title: "Lossless", hint: "Keeps text selectable. Small savings." },
  { id: "medium", title: "Balanced", hint: "150 DPI pages. Good for sharing." },
  { id: "high", title: "Smallest", hint: "96 DPI pages. For upload portals." },
];

const isPdf = (f: File) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function PDFCompressorTool() {
  const [files, setFiles] = useState<PDFFile[]>([]);
  const [results, setResults] = useState<PDFProcessResult[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [req, setReq] = useState<PDFRequirement>({ compressionLevel: "medium" });
  const [customKB, setCustomKB] = useState<string>("");
  const [grayscale, setGrayscale] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [rejectNotice, setRejectNotice] = useState("");

  const addFiles = (list: File[]) => {
    const pdfs = list.filter(isPdf);
    setRejectNotice(pdfs.length < list.length ? `${list.length - pdfs.length} non-PDF file(s) skipped.` : "");
    if (pdfs.length === 0) return;
    const newFiles: PDFFile[] = pdfs.map((f) => ({
      id: Math.random().toString(36).substring(2, 10),
      file: f,
      originalSizeKb: Math.round(f.size / 1024),
    }));
    setFiles((prev) => [...prev, ...newFiles]);
    setResults([]);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(Array.from(e.target.files));
    e.target.value = ""; // allow re-selecting the same file
  };

  const dropHandlers = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(true);
    },
    onDragLeave: () => setIsDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      addFiles(Array.from(e.dataTransfer.files));
    },
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setResults((prev) => prev.filter((r) => r.id !== id));
  };

  const handleProcess = async () => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setResults([]);

    const kb = Number(customKB);
    const currentReq: PDFRequirement = {
      ...req,
      grayscale,
      maxKB: customKB && Number.isFinite(kb) && kb > 0 ? kb : undefined,
    };

    try {
      const processed: PDFProcessResult[] = [];
      for (const [i, file] of files.entries()) {
        const prefix = files.length > 1 ? `File ${i + 1}/${files.length}: ` : "";
        processed.push(await processPDF(file, currentReq, (label) => setProgressLabel(prefix + label)));
      }
      setResults(processed);
      window.setTimeout(() => {
        window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
      }, 100);
    } catch (e) {
      console.error(e);
    } finally {
      setIsProcessing(false);
      setProgressLabel("");
    }
  };

  const downloadAll = async () => {
    const ok = results.filter((r) => !r.error && r.blob && r.downloadName);
    if (ok.length === 1) {
      saveAs(ok[0].blob!, ok[0].downloadName);
    } else if (ok.length > 1) {
      const zip = new JSZip();
      ok.forEach((r, i) => zip.file(r.downloadName!.replace(/\.([^.]+)$/, `_${i + 1}.$1`), r.blob!));
      saveAs(await zip.generateAsync({ type: "blob" }), "compressed_pdfs.zip");
    }
  };

  const successCount = results.filter((r) => !r.error).length;
  const levelActive = (id: CompressionLevel) => req.compressionLevel === id && !customKB;

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-24 px-4 sm:px-6">
      <div className="text-center space-y-6 pt-8">
        <div className="space-y-2">
          <h2 className="text-3xl sm:text-5xl font-black tracking-tight flex justify-center items-center gap-3">
            <FileText className="w-10 h-10 text-primary" /> PDF Compressor
          </h2>
          <p className="text-lg sm:text-xl text-muted-foreground font-medium px-4">
            Shrink PDFs losslessly, or squeeze them under an exact KB limit.
          </p>
        </div>

        <Label
          {...dropHandlers}
          className={`flex flex-col items-center justify-center w-full h-40 border-4 border-dashed rounded-2xl transition-colors cursor-pointer group shadow-sm ${
            isDragging ? "border-primary bg-primary/15" : "border-primary/20 bg-primary/5 hover:bg-primary/10"
          }`}
        >
          <Upload className="w-12 h-12 text-primary/60 mb-4 group-hover:text-primary transition-colors" />
          <span className="text-lg font-semibold text-foreground">Drop PDF files here</span>
          <span className="text-sm text-muted-foreground mt-1">or click to browse</span>
          <input type="file" multiple accept="application/pdf,.pdf" className="hidden" onChange={handleFileChange} />
        </Label>

        <p className="text-xs text-muted-foreground font-medium flex justify-center items-center gap-1">
          <Lock className="w-3.5 h-3.5" /> Processed entirely in your browser. Files never leave your device.
        </p>
        {rejectNotice && <p className="text-xs font-medium text-amber-600">{rejectNotice}</p>}
      </div>

      {files.length > 0 && (
        <div className="space-y-6 animate-in slide-in-from-bottom-8 fade-in duration-500">
          <div className="bg-muted/30 rounded-2xl p-4 sm:p-6 border">
            <h3 className="font-bold mb-4">Selected Files ({files.length})</h3>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-2 scrollbar-thin">
              {files.map((f) => (
                <div key={f.id} className="flex items-center justify-between bg-background p-3 rounded-lg border shadow-sm">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <FileText className="w-6 h-6 text-red-500 shrink-0" />
                    <div className="overflow-hidden">
                      <p className="font-medium text-sm truncate">{f.file.name}</p>
                      <p className="text-xs text-muted-foreground">{f.originalSizeKb} KB</p>
                    </div>
                  </div>
                  <button
                    onClick={() => removeFile(f.id)}
                    disabled={isProcessing}
                    aria-label={`Remove ${f.file.name}`}
                    className="p-2 hover:bg-red-500/10 text-red-500 rounded-lg transition-colors disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Label className="cursor-pointer text-sm font-semibold text-primary flex items-center gap-2 hover:underline">
                <FilePlus className="w-4 h-4" /> Add more PDFs
                <input type="file" multiple accept="application/pdf,.pdf" className="hidden" onChange={handleFileChange} />
              </Label>
            </div>
          </div>

          {!results.length && (
            <Card className="border-2 shadow-xl bg-gradient-to-b from-card to-muted/20">
              <div className="p-6 border-b bg-muted/30">
                <h3 className="text-xl font-bold">Compression Settings</h3>
              </div>
              <CardContent className="p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                  {LEVELS.map(({ id, title, hint }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={levelActive(id)}
                      onClick={() => {
                        setReq({ compressionLevel: id });
                        setCustomKB("");
                      }}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        levelActive(id) ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"
                      }`}
                    >
                      <span className={`block font-bold ${levelActive(id) ? "text-primary" : ""}`}>{title}</span>
                      <span className="block text-xs text-muted-foreground mt-1">{hint}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-4">
                  <div className="h-px bg-border flex-1" />
                  <span className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Or target max KB</span>
                  <div className="h-px bg-border flex-1" />
                </div>

                <div>
                  <Label htmlFor="pdf-max-kb" className="font-bold mb-2 block">Maximum File Size (KB)</Label>
                  <input
                    id="pdf-max-kb"
                    type="number"
                    min={1}
                    inputMode="numeric"
                    placeholder="e.g. 500"
                    value={customKB}
                    onChange={(e) => {
                      setCustomKB(e.target.value);
                      setReq({ compressionLevel: undefined });
                    }}
                    className="w-full p-4 border-2 rounded-xl bg-background font-bold text-lg"
                  />
                  <p className="text-xs text-muted-foreground mt-2 font-medium">
                    Tries a lossless rebuild first. Only if that is still too big are pages flattened to images (text then stops being selectable).
                  </p>
                </div>

                <label className="flex items-center gap-3 text-sm font-medium cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={grayscale}
                    onChange={(e) => setGrayscale(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Convert to grayscale (smaller scans; flattens pages)
                </label>

                <Button
                  className="w-full h-16 text-xl font-black rounded-xl shadow-xl transition-all hover:scale-[1.02] active:scale-[0.98] mt-6"
                  onClick={handleProcess}
                  disabled={isProcessing}
                >
                  {isProcessing ? (
                    <span className="flex items-center gap-3 text-base sm:text-lg font-bold">
                      <Loader2 className="w-5 h-5 animate-spin" /> {progressLabel || "Compressing..."}
                    </span>
                  ) : (
                    <>
                      COMPRESS {files.length} FILE{files.length > 1 ? "S" : ""} <ArrowRight className="ml-3 w-6 h-6" />
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-6 animate-in slide-in-from-bottom-8 duration-700 pt-8">
          <div className="flex justify-center mb-6">
            <Button variant="outline" onClick={() => setResults([])} className="rounded-full font-semibold shadow-sm">
              ← Change Settings
            </Button>
          </div>

          <div className="space-y-4">
            {results.map((res) => {
              const file = files.find((f) => f.id === res.id);
              if (!file) return null;

              if (res.error) {
                return (
                  <Card key={res.id} className="border-2 border-red-500 overflow-hidden">
                    <div className="bg-red-500 p-3 text-white font-bold flex items-center gap-2">
                      <XCircle className="w-5 h-5 shrink-0" /> <span className="truncate">FAILED: {file.file.name}</span>
                    </div>
                    <div className="p-4 bg-background">
                      <p className="text-red-500 text-sm font-medium">{res.error}</p>
                    </div>
                  </Card>
                );
              }

              const saved =
                res.sizeKb !== undefined && file.originalSizeKb > 0
                  ? Math.round((1 - res.sizeKb / file.originalSizeKb) * 100)
                  : 0;

              return (
                <Card key={res.id} className={`border-2 ${res.valid ? "border-green-500" : "border-amber-500"} overflow-hidden`}>
                  <div className={`${res.valid ? "bg-green-500" : "bg-amber-500"} p-3 text-white font-bold flex items-center justify-between`}>
                    <div className="flex items-center gap-2 truncate pr-4">
                      {res.valid ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
                      <span className="truncate">{file.file.name}</span>
                    </div>
                    <span className="shrink-0">{res.sizeKb} KB</span>
                  </div>
                  <div className="p-4 bg-background flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 text-center">
                      <div>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Original</p>
                        <p className="text-lg font-bold text-muted-foreground line-through decoration-2">{file.originalSizeKb} KB</p>
                      </div>
                      <ArrowRight className="w-6 h-6 text-muted-foreground/30" />
                      <div>
                        <p className="text-[10px] font-bold text-green-600 uppercase tracking-widest mb-1">Compressed</p>
                        <p className={`text-xl font-black ${res.valid ? "text-green-600" : "text-amber-500"}`}>
                          {res.sizeKb} KB {saved > 0 && <span className="text-xs font-bold">(-{saved}%)</span>}
                        </p>
                      </div>
                    </div>
                    {res.note && <p className="text-xs text-muted-foreground sm:max-w-xs">{res.note}</p>}
                    <Button
                      onClick={() => saveAs(res.blob!, res.downloadName)}
                      variant={res.valid ? "default" : "secondary"}
                      className="font-bold shrink-0"
                    >
                      <Download className="w-4 h-4 mr-2" /> Download
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          {successCount > 0 && (
            <div className="pt-4">
              <Button size="lg" onClick={downloadAll} className="w-full h-16 text-xl rounded-xl font-bold shadow-lg">
                <Download className="mr-3 w-6 h-6" />
                {successCount > 1 ? `Download All (${successCount} files, ZIP)` : "Download Result"}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
