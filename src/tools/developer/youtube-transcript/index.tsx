"use client";

import React, { useRef, useState } from "react";
import { ToolComponentProps } from "@/tools/registry";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Video, Loader2, AlertCircle } from "lucide-react";
import { TranscriptDocument, TranscriptTrackInfo, TranscriptProvider } from "./lib/providers/types";
import { formatters } from "./lib/formatters";
import { TranscriptViewer } from "./components/TranscriptViewer";
import { DownloadMenu } from "./components/DownloadMenu";
import { saveAs } from "file-saver";
import TurndownService from "turndown";
import { VercelTranscriptProvider } from './lib/providers/vercel-transcript-provider';
import { CorsProxyProvider } from './lib/providers/cors-proxy-provider';
import { ManualTranscript } from "./components/ManualTranscript";
import { VideoEmbed, VideoEmbedHandle } from "./components/VideoEmbed";
import type { TranscriptSegment, VideoMetadata } from "./lib/providers/types";
import { AutoTranscriber } from "./components/AutoTranscriber";

// Tried in order. YouTube often answers cloud IPs with a "confirm you're not a bot" wall
// (checked Dec 2026), so when both fail the paste/upload panel takes over.
const SERVER = new VercelTranscriptProvider("https://vercel-transcript-backend.vercel.app");
const PROVIDERS: { name: string; provider: TranscriptProvider }[] = [
  { name: "server", provider: SERVER },
  { name: "proxy", provider: new CorsProxyProvider() },
];
const AUTO_FAILED =
  "YouTube blocked the quick caption download for this video. Use Auto-transcribe below: it plays the video here and writes the transcript for you.";

/** Pick the user's language, then English, then whatever comes first. */
function pickInitialTrack(tracks: TranscriptTrackInfo[]): TranscriptTrackInfo {
  const prefs = typeof navigator !== "undefined" ? navigator.languages ?? [navigator.language] : [];
  const base = (c: string) => c.toLowerCase().split(/[-:_]/)[0];
  for (const p of [...prefs, "en"]) {
    const manual = tracks.find((t) => base(t.languageCode) === base(p) && t.kind !== "auto");
    const any = tracks.find((t) => base(t.languageCode) === base(p));
    if (manual || any) return (manual || any)!;
  }
  return tracks[0];
}

export function YoutubeTranscriptTool({ metadata }: ToolComponentProps) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState("");
  const [document, setDocument] = useState<TranscriptDocument | null>(null);
  const [availableTracks, setAvailableTracks] = useState<TranscriptTrackInfo[]>([]);
  const [selectedLanguageCode, setSelectedLanguageCode] = useState<string>("en");
  const [editedHtml, setEditedHtml] = useState<string | null>(null);
  // Language changes must use the route that actually worked for this video
  const activeProviderRef = useRef<TranscriptProvider>(PROVIDERS[0].provider);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [showManual, setShowManual] = useState(false);
  const playerRef = useRef<VideoEmbedHandle>(null);

  // oEmbed is CORS-enabled and not bot-walled; it falls back to a bare record on failure
  const videoInfoRef = useRef<Promise<VideoMetadata> | null>(null);

  const loadSegments = async (segments: TranscriptSegment[], label: string, source: string) => {
    const video = videoId && videoInfoRef.current
      ? await videoInfoRef.current
      : { videoId: "", url: "https://www.youtube.com/watch?v=", title: label.replace(/^Uploaded: /, "") };
    setEditedHtml(null);
    setAvailableTracks([]);
    setError(null);
    setDocument({
      video,
      selectedTrack: { languageCode: "", languageName: label, kind: "unknown", segments },
      fetchedAt: new Date().toISOString(),
      source,
    });
  };

  const handleManualLoad = (segments: TranscriptSegment[], label: string) => {
    setShowManual(false);
    void loadSegments(segments, label, "manual");
  };

  const handleAutoSegments = (segments: TranscriptSegment[], done: boolean) => {
    if (segments.length === 0 && !done) return setDocument(null); // a new run started
    if (done && segments.length === 0) {
      setError("No speech was heard. Make sure the video played with sound, then try again.");
      return;
    }
    void loadSegments(segments, done ? "Auto-transcribed" : "Auto-transcribing…", "whisper");
  };

  // URL validation regex for youtube (handles watch, shorts, live, embed, youtu.be, m.youtube.com)
  const extractVideoId = (inputUrl: string): string | null => {
    const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts|live)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i;
    const trimmed = inputUrl.trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed; // bare video ID
    const match = trimmed.match(regExp);
    return match ? match[1] : null;
  };

  const handleFetch = async () => {
    const videoId = extractVideoId(url);
    if (!videoId) {
      setError("Please enter a valid YouTube video URL.");
      return;
    }

    setLoading(true);
    setError(null);
    setDocument(null);
    setEditedHtml(null); // never let edits from the previous video leak into this download
    setAvailableTracks([]);
    setVideoId(videoId);
    setShowManual(false);
    videoInfoRef.current = SERVER.getVideoInfo(videoId);

    try {
      for (const [i, { provider }] of PROVIDERS.entries()) {
        setStatusText(i === 0 ? "Finding captions..." : "Trying a backup route...");
        try {
          const tracks = await provider.listTracks(videoId);
          if (tracks.length === 0) throw new Error("This video has no captions or transcripts available.");
          const initial = pickInitialTrack(tracks);
          setStatusText("Loading transcript...");
          const [videoInfo, transcriptTrack] = await Promise.all([
            provider.getVideoInfo(videoId),
            provider.getTranscript(videoId, initial.languageCode || undefined),
          ]);
          activeProviderRef.current = provider;
          setSelectedLanguageCode(initial.languageCode);
          setAvailableTracks(tracks);
          setDocument({ video: videoInfo, selectedTrack: transcriptTrack, fetchedAt: new Date().toISOString(), source: "youtube" });
          return;
        } catch (e) {
          console.warn(`Transcript route ${PROVIDERS[i].name} failed:`, e);
        }
      }
      // Route messages are unreliable here (a bot wall reads as "captions disabled"), so one honest message
      setError(AUTO_FAILED);
    } finally {
      setLoading(false);
    }
  };

  const handleLanguageChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newLang = e.target.value;
    if (!document) return;
    const previousLang = selectedLanguageCode;
    setSelectedLanguageCode(newLang);

    setLoading(true);
    setError(null);
    try {
      setStatusText("Loading transcript...");
      const transcriptTrack = await activeProviderRef.current.getTranscript(document.video.videoId, newLang || undefined);
      setEditedHtml(null);
      setDocument(prev => prev ? { ...prev, selectedTrack: transcriptTrack } : null);
    } catch (err: unknown) {
      setSelectedLanguageCode(previousLang); // keep the dropdown in sync with what is shown
      setError(err instanceof Error && err.message ? err.message : "Failed to load the selected language.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = (format: "txt" | "md" | "json" | "csv" | "srt" | "vtt") => {
    if (!document) return;
    
    // If we have edited text and are downloading a text format, use the edited HTML
    if (editedHtml && (format === "txt" || format === "md")) {
      let finalContent = "";
      if (format === "md") {
        const turndownService = new TurndownService();
        finalContent = turndownService.turndown(editedHtml);
      } else {
        // Simple HTML strip for plain text
        const tempDiv = window.document.createElement("div");
        tempDiv.innerHTML = editedHtml;
        finalContent = tempDiv.textContent || tempDiv.innerText || "";
      }
      
      const blob = new Blob([finalContent], { type: "text/plain;charset=utf-8" });
      const sanitizeFilename = (name: string) => name.replace(/[\\/:*?"<>|]/g, "").trim() || "transcript";
      const filename = `${sanitizeFilename(document.video.title || document.video.videoId)}-transcript.${format}`;
      saveAs(blob, filename);
      return;
    }
    
    const formatter = formatters[format];
    const content = formatter.format(document);
    
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const sanitizeFilename = (name: string) => name.replace(/[\\/:*?"<>|]/g, "").trim() || "transcript";
    
    const filename = `${sanitizeFilename(document.video.title || document.video.videoId)}-transcript.${format}`;
    saveAs(blob, filename);
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-8 w-full animate-in fade-in zoom-in-95 duration-500 pb-12">
      {/* Hero Section */}
      <section className="text-center space-y-4 pt-8">
        <div className="mx-auto w-16 h-16 bg-muted text-foreground rounded-lg flex items-center justify-center mb-6 border border-border">
          <Video className="w-8 h-8" />
        </div>
        <h2 className="text-4xl md:text-5xl font-bold font-heading tracking-tight">
          YouTube Transcript
        </h2>
        <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
          Get a clean, copyable transcript from any accessible YouTube video.
        </p>
      </section>

      {/* Input Section */}
      <Card className="border-border bg-card overflow-hidden">
        <CardContent className="p-6 md:p-8">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Video className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="Paste a YouTube link or video ID..."
                aria-label="YouTube video URL or ID"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleFetch()}
                className="pl-12 h-14 text-lg bg-background"
                disabled={loading}
              />
            </div>
            <Button
              size="lg"
              className="h-14 px-8 text-base font-semibold"
              onClick={handleFetch}
              disabled={loading || !url.trim()}
              suppressHydrationWarning
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Get Transcript"}
            </Button>
          </div>
          
          {loading && (
            <div className="mt-6 flex flex-col items-center justify-center text-muted-foreground animate-pulse gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <p className="text-sm font-medium">{statusText}</p>
            </div>
          )}

          {error && (
            <div
              className={`mt-6 p-4 rounded-lg flex items-start gap-3 border ${
                error === AUTO_FAILED ? "bg-muted/40 text-foreground border-border" : "bg-destructive/10 text-destructive border-destructive/20"
              }`}
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="text-sm leading-relaxed">{error}</p>
            </div>
          )}

          {!loading && !showManual && (
            <button
              type="button"
              onClick={() => setShowManual(true)}
              className="mt-4 text-sm text-muted-foreground hover:text-foreground underline underline-offset-4"
            >
              Already have the transcript or a caption file? Paste or upload it
            </button>
          )}
        </CardContent>
      </Card>

      {videoId && !loading && <VideoEmbed key={videoId} ref={playerRef} videoId={videoId} />}

      {videoId && !loading && document?.source !== "youtube" && (
        <AutoTranscriber key={`auto-${videoId}`} player={playerRef} onSegments={handleAutoSegments} />
      )}

      {showManual && !loading && <ManualTranscript videoId={videoId} onLoad={handleManualLoad} />}

      {/* Results Section */}
      {document && !loading && (
        <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-150">
          {/* Metadata Header */}
          <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between p-6 bg-card border border-border/50 rounded-lg shadow-sm">
            <div className="flex items-center gap-4">
              {document.video.thumbnailUrl && (
                <img 
                  src={document.video.thumbnailUrl} 
                  alt="Thumbnail" 
                  className="w-32 h-auto rounded-lg object-cover shadow-sm border border-border/50"
                  onError={(e) => (e.currentTarget.style.display = 'none')}
                />
              )}
              <div className="flex flex-col gap-1">
                <h2 className="font-semibold text-lg line-clamp-1" title={document.video.title}>{document.video.title || "Unknown Video"}</h2>
                <div className="text-sm text-muted-foreground flex flex-wrap items-center gap-2">
                  {document.video.channelName && (
                    <>
                      <span>{document.video.channelName}</span>
                      <span>•</span>
                    </>
                  )}
                  {document.selectedTrack.kind !== "unknown" && (
                    <>
                      <span className="capitalize">{document.selectedTrack.kind} captions</span>
                      <span>•</span>
                    </>
                  )}
                  <span>{document.selectedTrack.languageName}</span>
                  <span>•</span>
                  <span>{document.selectedTrack.segments.length} lines</span>
                </div>
              </div>
            </div>
            
            <div className="flex flex-col sm:flex-row items-center gap-4 shrink-0 w-full md:w-auto mt-4 md:mt-0">
              {availableTracks.length > 1 && (
                <div className="flex items-center gap-2 bg-muted/30 px-3 py-1.5 rounded-lg border border-border/50 w-full sm:w-auto">
                  <label htmlFor="lang-select" className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                    Language
                  </label>
                  <select
                    id="lang-select"
                    value={selectedLanguageCode}
                    onChange={handleLanguageChange}
                    className="bg-transparent border-0 text-sm font-medium focus:ring-0 cursor-pointer w-full sm:w-auto outline-none"
                  >
                    {availableTracks.map(track => (
                      <option key={`${track.languageCode}-${track.kind}`} value={track.languageCode}>
                        {track.languageName} {track.kind === "auto" ? "(Auto)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              
              <div className="flex gap-2 w-full sm:w-auto justify-end">
                <DownloadMenu onDownload={handleDownload} />
              </div>
            </div>
          </div>

          {/* Transcript Viewer */}
          <TranscriptViewer 
            document={document} 
            onContentChange={setEditedHtml}
            onSeek={videoId && document.video.videoId === videoId ? (t) => playerRef.current?.seekTo(t) : undefined}
          />
        </div>
      )}
    </div>
  );
}
