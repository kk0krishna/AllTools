"use client";

import React, { useState, useMemo, useEffect } from "react";
import { TranscriptDocument, TranscriptSegment } from "../lib/providers/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Copy, Clock, AlignLeft, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { formatTimestamp } from "../lib/timestamps";

/** Group caption cues into readable paragraphs (pause > 2.5 s, or ~80 words at a sentence end). */
export function toParagraphs(segments: TranscriptSegment[]): string {
  const paras: string[] = [];
  let cur: string[] = [];
  let words = 0;
  segments.forEach((seg, i) => {
    const prev = segments[i - 1];
    const pause = prev?.end !== undefined && seg.start - prev.end > 2.5;
    if (cur.length && (pause || (words > 80 && /[.?!]$/.test(cur[cur.length - 1])))) {
      paras.push(cur.join(" "));
      cur = [];
      words = 0;
    }
    cur.push(seg.text);
    words += seg.text.split(/\s+/).length;
  });
  if (cur.length) paras.push(cur.join(" "));
  return paras.join("\n\n");
}

const escapeHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const textToHtml = (t: string) =>
  t.split(/\n{2,}/).map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("");
const escapeRegExp = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface TranscriptViewerProps {
  document: TranscriptDocument;
  onContentChange?: (html: string) => void;
  /** When set, timestamps jump the embedded player instead of opening YouTube. */
  onSeek?: (seconds: number) => void;
}

export function TranscriptViewer({ document, onContentChange, onSeek }: TranscriptViewerProps) {
  const [viewMode, setViewMode] = useState<"clean" | "timestamped">("clean");
  const [searchQuery, setSearchQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);

  const segments = document.selectedTrack.segments;

  const [editorText, setEditorText] = useState("");

  // Tell the parent about the fresh starting content of each new document.
  useEffect(() => {
    const text = toParagraphs(document.selectedTrack.segments);
    setEditorText(text);
    onContentChange?.(textToHtml(text));
  }, [document, onContentChange]);

  const handleEditorChange = (text: string) => {
    setEditorText(text);
    onContentChange?.(textToHtml(text));
  };

  // Simple client-side search logic for timestamped view
  const matchIndices = useMemo(() => {
    if (viewMode === "clean" || !searchQuery.trim()) return [];
    const query = searchQuery.toLowerCase();
    const indices: number[] = [];
    segments.forEach((seg, i) => {
      if (seg.text.toLowerCase().includes(query)) {
        indices.push(i);
      }
    });
    return indices;
  }, [segments, searchQuery, viewMode]);

  const handleCopy = () => {
    let text = "";
    if (viewMode === "clean") {
      text = editorText;
    } else {
      text = segments
        .map((s) => `[${formatTimestamp(s.start, "short")}] ${s.text}`)
        .join("\n");
    }
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNextMatch = () => {
    if (matchIndices.length === 0) return;
    const next = (activeMatchIndex + 1) % matchIndices.length;
    setActiveMatchIndex(next);
    scrollToSegment(matchIndices[next]);
  };

  const handlePrevMatch = () => {
    if (matchIndices.length === 0) return;
    const prev = (activeMatchIndex - 1 + matchIndices.length) % matchIndices.length;
    setActiveMatchIndex(prev);
    scrollToSegment(matchIndices[prev]);
  };

  const scrollToSegment = (index: number) => {
    if (viewMode === "clean") return;
    const el = window.document.getElementById(`segment-${index}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const highlightText = (text: string) => {
    if (!searchQuery.trim() || viewMode === "clean") return text;
    const parts = text.split(new RegExp(`(${escapeRegExp(searchQuery)})`, 'gi'));
    return (
      <>
        {parts.map((part, i) =>
          part.toLowerCase() === searchQuery.toLowerCase() ? (
            <mark key={i} className="bg-primary/30 text-foreground rounded px-1">
              {part}
            </mark>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </>
    );
  };

  return (
    <div className="flex flex-col gap-4 w-full h-full">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-muted/30 p-4 rounded-lg border border-border/50">
        <div className="flex bg-muted/50 p-1 rounded-lg">
          <Button
            variant={viewMode === "clean" ? "default" : "ghost"}
            size="sm"
            onClick={() => setViewMode("clean")}
            className="rounded-md"
          >
            <AlignLeft className="w-4 h-4 mr-2" /> Clean text
          </Button>
          <Button
            variant={viewMode === "timestamped" ? "default" : "ghost"}
            size="sm"
            onClick={() => setViewMode("timestamped")}
            className="rounded-md"
          >
            <Clock className="w-4 h-4 mr-2" /> Timestamps
          </Button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {viewMode === "timestamped" && (
            <div className="relative flex items-center w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 text-muted-foreground" />
              <Input
                placeholder="Search transcript..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveMatchIndex(0);
                }}
                className="pl-9 pr-20"
              />
              {matchIndices.length > 0 && (
                <div className="absolute right-2 flex items-center gap-1 text-xs text-muted-foreground">
                  <span>{activeMatchIndex + 1}/{matchIndices.length}</span>
                  <button onClick={handlePrevMatch} className="hover:text-foreground"><ChevronLeft className="w-3 h-3"/></button>
                  <button onClick={handleNextMatch} className="hover:text-foreground"><ChevronRight className="w-3 h-3"/></button>
                </div>
              )}
            </div>
          )}
          
          <Button variant="outline" size="sm" onClick={handleCopy} className="min-w-[100px]">
            {copied ? <Check className="w-4 h-4 mr-2 text-ok" /> : <Copy className="w-4 h-4 mr-2" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </div>

      {/* Viewer */}
      <div className="bg-card border border-border/50 rounded-lg overflow-hidden font-sans leading-relaxed text-foreground/90 text-lg flex flex-col">
        {viewMode === "clean" ? (
          <textarea
            aria-label="Transcript text (editable)"
            value={editorText}
            onChange={(e) => handleEditorChange(e.target.value)}
            spellCheck={false}
            className="w-full min-h-[400px] h-[60vh] max-h-[640px] resize-y bg-transparent p-5 sm:p-6 text-base leading-7 outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          />
        ) : (
          <div className="p-6 min-h-[400px] max-h-[600px] overflow-y-auto flex flex-col gap-3 font-mono text-sm">
            {segments.map((seg, i) => {
              const isActiveMatch = matchIndices.includes(i) && activeMatchIndex === matchIndices.indexOf(i);
              return (
                <div 
                  key={seg.id} 
                  id={`segment-${i}`}
                  className={`flex gap-4 p-2 rounded-lg transition-colors hover:bg-muted/30 ${isActiveMatch ? "bg-primary/10 border border-primary/20" : ""}`}
                >
                  {onSeek ? (
                    <button
                      type="button"
                      onClick={() => onSeek(seg.start)}
                      className="text-primary/70 hover:text-primary shrink-0 select-none cursor-pointer hover:underline"
                      title="Play the video from here"
                    >
                      [{formatTimestamp(seg.start, "short")}]
                    </button>
                  ) : (
                    <a
                      href={`${document.video.url}&t=${Math.floor(seg.start)}s`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary/70 hover:text-primary shrink-0 select-none cursor-pointer hover:underline"
                      title="Open YouTube at this time"
                    >
                      [{formatTimestamp(seg.start, "short")}]
                    </a>
                  )}
                  <span className="text-foreground/90 font-sans text-base">
                    {highlightText(seg.text)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
