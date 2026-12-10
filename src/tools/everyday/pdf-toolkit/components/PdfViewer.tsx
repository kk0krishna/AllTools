"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, Download, FolderOpen, LayoutGrid, Loader2, PanelLeft, Printer, Search, X } from "lucide-react";
import { saveAs } from "file-saver";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import { friendlyPdfError } from "../engine";
import type { OutlineEntry } from "../lib/booklet";
import { readRichOutline } from "../lib/detect-bookmarks";
import { anyToPdf } from "../lib/to-pdf";
import { useHandoff } from "./handoff";
import { DropZone, ErrorNote } from "./parts";
import { usePageSizes, usePdfDocument } from "./pdf-view";
import { FullScreen } from "./preview";
import { PageZoomControls, PdfPageStage, TextSearchPanel, ThumbnailGridPanel, printPdfBlob } from "./StudioParts";

/** Cross-device studio PDF reader with clickable outline, page thumbnails, text search, zoom, and print. */
export function PdfViewer({ accept }: { accept: string }) {
  const handoff = useHandoff();
  const [pdfFile, setPdfFile] = useState<File | null>(() => {
    const first = handoff.files[0];
    return first && (first.type.startsWith("application/pdf") || /\.pdf$/i.test(first.name)) ? first : null;
  });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const { doc, error: docError } = usePdfDocument(pdfFile);
  const sizes = usePageSizes(doc);

  const openPicked = async (file: File) => {
    setError("");
    setBusy("Opening…");
    try {
      const blob = await anyToPdf(file, setBusy);
      if (!blob) {
        setError('This text needs your system fonts, so the print dialog was opened instead. Choose "Save as PDF" there.');
        return;
      }
      const nextPdfName = /\.pdf$/i.test(file.name) ? file.name : `${file.name.replace(/\.[^.]+$/, "")}.pdf`;
      setPdfFile(new File([blob], nextPdfName, { type: "application/pdf" }));
    } catch (e) {
      setError(friendlyPdfError(e));
    } finally {
      setBusy("");
    }
  };

  if (!pdfFile || docError) {
    return (
      <div className="space-y-4">
        <DropZone accept={accept} multi={false} onFiles={(f) => void openPicked(f[0])} />
        {busy && (
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> {busy}
          </p>
        )}
        <ErrorNote>{error || docError}</ErrorNote>
      </div>
    );
  }

  if (!doc || sizes.length === 0) {
    return (
      <p className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" /> Rendering PDF…
      </p>
    );
  }

  return (
    <ReaderWorkspace
      key={pdfFile.name + pdfFile.size + pdfFile.lastModified}
      file={pdfFile}
      doc={doc}
      sizes={sizes}
      accept={accept}
      onOpenFile={(next) => void openPicked(next)}
      onClose={() => setPdfFile(null)}
    />
  );
}

function ReaderWorkspace({
  file,
  doc,
  sizes,
  accept,
  onOpenFile,
  onClose,
}: {
  file: File;
  doc: PDFDocumentProxy;
  sizes: { w: number; h: number }[];
  accept: string;
  onOpenFile: (file: File) => void;
  onClose: () => void;
}) {
  const handoff = useHandoff();
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(0);
  const [leftTab, setLeftTab] = useState<"thumbs" | "bookmarks" | "search">("thumbs");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobilePane, setMobilePane] = useState<"preview" | "sidebar">("preview");
  const [outlineState, setOutlineState] = useState<{ doc: PDFDocumentProxy; items: OutlineEntry[] } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const openInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    void readRichOutline(doc)
      .then((items) => alive && setOutlineState({ doc, items }))
      .catch(() => alive && setOutlineState({ doc, items: [] }));
    return () => {
      alive = false;
    };
  }, [doc]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const outline = outlineState?.doc === doc ? outlineState.items : [];
  const activeSize = sizes[currentPage - 1] ?? { w: 595, h: 842 };
  const fitScaleEstimate = Math.max(0.4, Math.min(2.2, 680 / activeSize.w));

  const toggleBrowserFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // ignore if blocked
    }
  };

  return (
    <FullScreen label={`Viewing ${file.name}`}>
      <header className="flex flex-wrap items-center gap-1.5 border-b bg-card px-2.5 py-2 sm:gap-2 sm:px-3">
        <div className="flex items-center gap-1">
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Close reader" title="Close" onClick={onClose}>
            <X className="size-4" />
          </Button>
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Open another file" title="Open another file" onClick={() => openInput.current?.click()}>
            <FolderOpen className="size-4" />
          </Button>
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Download PDF" title="Download PDF" onClick={() => saveAs(file, file.name)}>
            <Download className="size-4" />
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={() => printPdfBlob(file)} className="h-8 gap-1.5 px-2.5 text-xs font-medium">
            <Printer className="size-3.5" /> Print
          </Button>
        </div>

        <span className="hidden min-w-0 flex-1 truncate text-xs font-semibold lg:inline">{file.name}</span>

        <div className="mx-auto flex items-center">
          <PageZoomControls
            currentPage={currentPage}
            totalPages={doc.numPages}
            zoom={zoom}
            fitScale={fitScaleEstimate}
            isFullscreen={isFullscreen}
            onPageChange={setCurrentPage}
            onZoomChange={setZoom}
            onToggleFullscreen={() => void toggleBrowserFullscreen()}
          />
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <select
            aria-label="Open in another studio"
            value="view"
            onChange={(e) => {
              if (e.target.value !== "view") handoff.open(e.target.value, [file]);
            }}
            className="hidden h-8 rounded-md border bg-background px-2 text-xs font-medium sm:block"
          >
            <option value="view">PDF Reader</option>
            <option value="bookmarks">Edit bookmarks</option>
            <option value="edit">Edit PDF</option>
            <option value="annotate">Annotate</option>
            <option value="assemble">Organize pages</option>
          </select>
          <Button
            type="button"
            size="icon-sm"
            variant={sidebarOpen ? "secondary" : "ghost"}
            aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            onClick={() => setSidebarOpen((o) => !o)}
            className="hidden md:inline-flex"
          >
            <PanelLeft className="size-4" />
          </Button>
        </div>
      </header>

      <div className="flex border-b bg-card px-3 py-1.5 md:hidden">
        <div className="grid w-full grid-cols-2 gap-1 rounded-lg bg-muted p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMobilePane("preview")}
            className={`rounded-md py-1.5 transition-colors ${mobilePane === "preview" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"}`}
          >
            Page {currentPage} / {doc.numPages}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("sidebar")}
            className={`rounded-md py-1.5 transition-colors ${mobilePane === "sidebar" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"}`}
          >
            Pages & Search
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {(sidebarOpen || mobilePane === "sidebar") && (
          <aside
            className={`flex min-h-0 shrink-0 flex-col border-r bg-card ${
              mobilePane === "sidebar" ? "w-full md:w-72 lg:w-80" : "hidden md:flex md:w-72 lg:w-80"
            } ${!sidebarOpen ? "md:hidden" : ""}`}
          >
            <div role="tablist" aria-label="Reader sidebar" className="grid grid-cols-3 border-b">
              {[
                { id: "thumbs", label: "Pages", icon: LayoutGrid },
                { id: "bookmarks", label: "Outline", icon: Bookmark },
                { id: "search", label: "Search", icon: Search },
              ].map(({ id, label, icon: Icon }) => {
                const active = leftTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLeftTab(id as typeof leftTab)}
                    className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-medium transition-colors ${
                      active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="size-4" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </div>

            {leftTab === "thumbs" && (
              <ThumbnailGridPanel
                doc={doc}
                sizes={sizes}
                currentPage={currentPage}
                onSelectPage={(p) => {
                  setCurrentPage(p);
                  setMobilePane("preview");
                }}
              />
            )}

            {leftTab === "bookmarks" && (
              <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {outline.length === 0 ? (
                  <div className="space-y-3 px-3 py-10 text-center text-xs text-muted-foreground">
                    <p>This PDF has no bookmarks yet.</p>
                    <Button type="button" size="sm" variant="outline" onClick={() => handoff.open("bookmarks", [file])}>
                      <Bookmark className="size-3.5" /> Add bookmarks
                    </Button>
                  </div>
                ) : (
                  <ul className="space-y-0.5">
                    {outline.map((b, idx) => (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() => {
                            if (b.url) window.open(b.url, "_blank", "noopener,noreferrer");
                            else setCurrentPage(b.page);
                            setMobilePane("preview");
                          }}
                          style={{ paddingLeft: `${b.level * 12 + 8}px`, ...(b.color ? { color: b.color } : undefined) }}
                          className={`flex w-full items-center gap-2 rounded-md py-1.5 pr-2 text-left text-xs hover:bg-muted ${
                            b.bold ? "font-semibold" : ""
                          } ${b.italic ? "italic" : ""}`}
                        >
                          <span className="min-w-0 flex-1 truncate">{b.title}</span>
                          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] tabular-nums text-muted-foreground">
                            {b.url ? "URL" : b.page}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {leftTab === "search" && (
              <TextSearchPanel
                doc={doc}
                onSelectPage={(p) => {
                  setCurrentPage(p);
                  setMobilePane("preview");
                }}
              />
            )}
          </aside>
        )}

        <div className={`min-h-0 min-w-0 flex-1 flex-col ${mobilePane === "preview" ? "flex" : "hidden md:flex"}`}>
          <PdfPageStage doc={doc} sizes={sizes} currentPage={currentPage} zoom={zoom} />
          <div className="flex items-center justify-between border-t bg-card px-3 py-1.5 text-xs text-muted-foreground">
            <span className="tabular-nums">Page {currentPage} of {doc.numPages}</span>
            <span className="hidden tabular-nums sm:inline">{Math.round(activeSize.w)} × {Math.round(activeSize.h)} pt</span>
          </div>
        </div>
      </div>

      <input
        ref={openInput}
        type="file"
        accept={accept}
        hidden
        aria-label="Open another file"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) onOpenFile(picked);
          e.target.value = "";
        }}
      />
    </FullScreen>
  );
}
