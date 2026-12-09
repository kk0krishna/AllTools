"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { friendlyPdfError } from "../engine";
import { anyToPdf } from "../lib/to-pdf";
import { DropZone, ErrorNote } from "./parts";

/** Show any supported file as a PDF in the browser's own viewer, and print it. */
export function PdfViewer({ accept }: { accept: string }) {
  const [open, setOpen] = useState<{ name: string; url: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const url = open?.url;
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const show = async (file: File) => {
    setError("");
    setBusy("Opening…");
    try {
      const blob = await anyToPdf(file, setBusy);
      if (blob) setOpen({ name: file.name, url: URL.createObjectURL(new Blob([blob], { type: "application/pdf" })) });
      else setError('This text needs your system fonts, so the print dialog was opened instead. Choose "Save as PDF" there.');
    } catch (e) {
      setError(friendlyPdfError(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-4">
      <DropZone accept={accept} multi={false} compact={Boolean(open)} onFiles={(f) => void show(f[0])} />
      {busy && <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> {busy}</p>}
      <ErrorNote>{error}</ErrorNote>
      {open && (
        <>
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{open.name}</span>
            <Button onClick={() => frame.current?.contentWindow?.print()}><Printer /> Print</Button>
          </div>
          <iframe ref={frame} key={open.url} src={open.url} title={open.name} className="h-[80vh] w-full rounded-lg border bg-white" />
        </>
      )}
    </div>
  );
}
