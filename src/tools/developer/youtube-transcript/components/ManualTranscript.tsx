"use client";

import React, { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ClipboardPaste, FileUp, ExternalLink } from "lucide-react";
import type { TranscriptSegment } from "../lib/providers/types";
import { parseAnyTranscript } from "../lib/parse-captions";

const MAX_FILE_BYTES = 10 * 1024 * 1024;

interface ManualTranscriptProps {
  videoId: string | null;
  onLoad: (segments: TranscriptSegment[], label: string) => void;
}

/** Paste from YouTube's "Show transcript" panel, or upload a caption file. Always works, no network. */
export function ManualTranscript({ videoId, onLoad }: ManualTranscriptProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = (raw: string, label: string, fileName?: string) => {
    const segments = parseAnyTranscript(raw, fileName);
    if (segments.length === 0) {
      setError("Nothing readable found. Paste the transcript text or upload an .srt, .vtt or .xml file.");
      return;
    }
    setError(null);
    onLoad(segments, label);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError("That file is over 10 MB; caption files are far smaller.");
      return;
    }
    load(await file.text(), `Uploaded: ${file.name}`, file.name);
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-4 sm:p-5">
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">Paste or upload the transcript</h3>
        <ol className="list-decimal pl-5 text-sm text-muted-foreground space-y-0.5">
          <li>
            Open the video on YouTube
            {videoId && (
              <a
                href={`https://www.youtube.com/watch?v=${videoId}`}
                target="_blank"
                rel="noreferrer"
                className="ml-1 inline-flex items-center gap-1 text-primary hover:underline"
              >
                (open <ExternalLink className="w-3 h-3" />)
              </a>
            )}
            , click <strong>…more</strong> under the title, then <strong>Show transcript</strong>.
          </li>
          <li>Select all the text in the transcript panel (drag from the first line to the last) and copy it.</li>
          <li>Paste below. Timestamps are kept; the &ldquo;5 seconds&rdquo; screen-reader lines are removed.</li>
        </ol>
      </div>
      <textarea
        aria-label="Pasted transcript"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"0:00\nWelcome back to the channel\n0:04\nToday we are looking at..."}
        className="min-h-[160px] w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => load(text, "Pasted transcript")} disabled={!text.trim()}>
          <ClipboardPaste className="w-4 h-4 mr-2" /> Use pasted text
        </Button>
        <Button variant="outline" onClick={() => fileRef.current?.click()}>
          <FileUp className="w-4 h-4 mr-2" /> Upload .srt / .vtt / .xml
        </Button>
        <input ref={fileRef} type="file" accept=".srt,.vtt,.xml,.ttml,.txt,text/*" className="hidden" onChange={handleFile} />
      </div>
    </div>
  );
}
