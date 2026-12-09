"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Check, Copy, ExternalLink, Loader2, ScanText, Search } from "lucide-react";
import {
  analyzeCaption,
  CAPTION_LIMIT,
  embedCode,
  EmbedReading,
  HASHTAG_LIMIT,
  ParsedLink,
  parseEmbedText,
  parseInstagramLink,
} from "./lib";
import { readElementText } from "./ocr";
import { isTabCaptureSupported } from "@/lib/tab-capture";

const IG_ORIGIN = "https://www.instagram.com";
const DEFAULT_EMBED_HEIGHT = 720;

type Status = "checking" | "public" | "unavailable" | "unknown";

/** Meta's oEmbed answers without a token for public, embeddable media and sends CORS headers. */
async function checkEmbeddable(permalink: string): Promise<Status> {
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/instagram_oembed?url=${encodeURIComponent(permalink)}`);
    const data = await res.json();
    if (res.ok && data.html) return "public";
    return data?.error?.code === 24 ? "unavailable" : "unknown";
  } catch {
    return "unknown";
  }
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!text}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check className="w-4 h-4 mr-2 text-ok" /> : <Copy className="w-4 h-4 mr-2" />}
      {done ? "Copied" : label}
    </Button>
  );
}

const STATUS_TEXT: Record<Status, string> = {
  checking: "Checking…",
  public: "Public and embeddable",
  unavailable: "Not found, private, or embedding turned off",
  unknown: "Could not check (the preview below may still load)",
};

export function InstagramPostInspector() {
  const [url, setUrl] = useState("");
  const [post, setPost] = useState<ParsedLink | null>(null);
  const [status, setStatus] = useState<Status>("unknown");
  const [error, setError] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const stats = useMemo(() => analyzeCaption(caption), [caption]);
  const [reading, setReading] = useState<EmbedReading | null>(null);
  const [readStatus, setReadStatus] = useState<string | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [embedHeight, setEmbedHeight] = useState(DEFAULT_EMBED_HEIGHT);
  const [canCapture, setCanCapture] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setCanCapture(isTabCaptureSupported()); // eslint-disable-line react-hooks/set-state-in-effect -- browser-only check after hydration
    // The embed reports its full height, so it can be shown without an inner scrollbar
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== IG_ORIGIN || e.source !== frameRef.current?.contentWindow || typeof e.data !== "string") return;
      try {
        const msg = JSON.parse(e.data);
        if (msg.type === "MEASURE" && msg.details?.height > 100) setEmbedHeight(Math.ceil(msg.details.height));
      } catch {
        /* not an embed message */
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const readAutomatically = async () => {
    if (!frameRef.current) return;
    setReadError(null);
    setReadStatus("Waiting for you to share this tab…");
    try {
      const text = await readElementText(frameRef.current, setReadStatus);
      const r = parseEmbedText(text);
      if (!r.caption && !r.likes) throw new Error("Couldn't find the caption. Wait until the post has fully loaded, then try again.");
      setReading(r);
      if (r.caption) setCaption(r.caption);
    } catch (e) {
      setReadError(e instanceof Error ? e.message : String(e));
    } finally {
      setReadStatus(null);
    }
  };

  const inspect = async () => {
    const parsed = parseInstagramLink(url);
    if (!parsed) {
      setError("That doesn't look like an Instagram post, reel, story or profile link.");
      setPost(null);
      return;
    }
    setError(null);
    setPost(parsed);
    setCaption("");
    setReading(null);
    setReadError(null);
    setEmbedHeight(DEFAULT_EMBED_HEIGHT);
    if (parsed.embedUrl) {
      setStatus("checking");
      setStatus(await checkEmbeddable(parsed.permalink));
    } else {
      setStatus("unknown");
    }
  };

  const details: [string, React.ReactNode][] = post
    ? [
        ["Type", post.kind === "tv" ? "IGTV video" : post.kind[0].toUpperCase() + post.kind.slice(1)],
        ...((post.username ?? reading?.username) ? [["Account", `@${post.username ?? reading?.username}`] as [string, React.ReactNode]] : []),
        ...(reading?.likes ? [["Likes", reading.likes] as [string, React.ReactNode]] : []),
        ...(reading?.comments ? [["Comments", reading.comments] as [string, React.ReactNode]] : []),
        ...(post.kind !== "profile" && post.kind !== "story" ? [["Shortcode", post.code] as [string, React.ReactNode]] : []),
        ...(post.mediaId ? [["Media ID", post.mediaId] as [string, React.ReactNode]] : []),
        ...(post.postedAt
          ? [["Posted", `${post.postedAt.toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" })} (${post.postedAt.toISOString().replace("T", " ").slice(0, 16)} UTC)`] as [string, React.ReactNode]]
          : []),
        ...(post.embedUrl ? [["Status", STATUS_TEXT[status]] as [string, React.ReactNode]] : []),
      ]
    : [];

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6 w-full pb-12">
      <Card className="border-border bg-card">
        <CardContent className="p-6 md:p-8 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              placeholder="Paste an Instagram post, reel or story link…"
              aria-label="Instagram link"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && inspect()}
              className="h-12 text-base bg-background flex-1"
            />
            <Button size="lg" className="h-12 px-8" onClick={inspect} disabled={!url.trim()}>
              <Search className="w-4 h-4 mr-2" /> Inspect
            </Button>
          </div>
          {error && (
            <div className="p-3 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg flex items-start gap-2 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {error}
            </div>
          )}
        </CardContent>
      </Card>

      {post && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr] items-start">
          {post.embedUrl ? (
            <div className="flex flex-col gap-2">
              <div className="overflow-hidden rounded-lg border border-border bg-white">
                <iframe
                  ref={frameRef}
                  key={post.embedUrl}
                  // cr/v/rd make the embed post its height to this page, as Instagram's embed.js does
                  src={`${post.embedUrl}?cr=1&v=14&wp=540&rd=${encodeURIComponent(typeof window !== "undefined" ? window.location.origin : "")}`}
                  title="Instagram post"
                  className="w-full"
                  style={{ height: embedHeight }}
                  scrolling="no"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
              <p className="text-xs text-muted-foreground">Official Instagram embed, shown live from Instagram.</p>
            </div>
          ) : (
            <div className="rounded-lg border border-border bg-muted/30 p-5 text-sm text-muted-foreground">
              Instagram offers no public embed for {post.kind === "story" ? "stories" : "profiles"}. Open it on Instagram to view it.
            </div>
          )}

          <div className="flex flex-col gap-6 min-w-0">
            <Card className="border-border bg-card">
              <CardContent className="p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">Details</h3>
                  {status === "checking" && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  {details.map(([k, v]) => (
                    <React.Fragment key={k}>
                      <dt className="text-muted-foreground">{k}</dt>
                      <dd className="font-medium break-all">{v}</dd>
                    </React.Fragment>
                  ))}
                </dl>
                <div className="flex flex-wrap gap-2">
                  <a href={post.permalink} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
                    <ExternalLink className="w-4 h-4 mr-2" /> Open on Instagram
                  </a>
                  <CopyButton text={post.permalink} label="Copy clean link" />
                  {post.embedUrl && <CopyButton text={embedCode(post.permalink)} label="Copy embed code" />}
                </div>
              </CardContent>
            </Card>

            {post.kind !== "profile" && (
              <Card className="border-border bg-card">
                <CardContent className="p-5 flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">Caption</h3>
                    {post.embedUrl && canCapture && (
                      <Button size="sm" onClick={readAutomatically} disabled={!!readStatus}>
                        {readStatus ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ScanText className="w-4 h-4 mr-2" />}
                        {readStatus ? "Reading…" : "Read caption & likes automatically"}
                      </Button>
                    )}
                  </div>
                  {readStatus && <p className="text-sm text-muted-foreground">{readStatus}</p>}
                  {!readStatus && !reading && post.embedUrl && canCapture && (
                    <p className="text-xs text-muted-foreground">
                      Your browser asks to share this tab once; pick <strong>this tab</strong>. The post is read on your device, nothing is uploaded.
                    </p>
                  )}
                  {readError && <p className="text-sm text-destructive">{readError}</p>}
                  {reading?.caption && (
                    <p className="text-xs text-muted-foreground">Read from the post. Check emojis and unusual characters, then edit if needed.</p>
                  )}
                  <Textarea
                    aria-label="Caption text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Paste the caption here to pull out hashtags, mentions and counts…"
                    className="min-h-[140px]"
                  />
                  {caption && (
                    <>
                      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                        {[
                          ["Characters", `${stats.characters} / ${CAPTION_LIMIT}`, stats.characters > CAPTION_LIMIT],
                          ["Hashtags", `${stats.hashtags.length} / ${HASHTAG_LIMIT}`, stats.hashtags.length > HASHTAG_LIMIT],
                          ["Words", stats.words, false],
                          ["Mentions", stats.mentions.length, false],
                          ["Emojis", stats.emojis, false],
                          ["Lines", stats.lines, false],
                        ].map(([k, v, over]) => (
                          <div key={String(k)} className="rounded-md border border-border p-2">
                            <dt className="text-xs text-muted-foreground">{k}</dt>
                            <dd className={`font-semibold ${over ? "text-destructive" : ""}`}>{v}</dd>
                          </div>
                        ))}
                      </dl>
                      {stats.hashtags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {stats.hashtags.map((h) => (
                            <span key={h} className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">{h}</span>
                          ))}
                        </div>
                      )}
                      {stats.mentions.length > 0 && (
                        <p className="text-sm text-muted-foreground break-words">Mentions: {stats.mentions.join(", ")}</p>
                      )}
                      {stats.links.length > 0 && (
                        <p className="text-sm text-muted-foreground break-all">Links: {stats.links.join(", ")}</p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <CopyButton text={caption.trim()} label="Copy caption" />
                        <CopyButton text={stats.withoutHashtags} label="Copy without hashtags" />
                        <CopyButton text={stats.hashtags.join(" ")} label="Copy hashtags" />
                        <CopyButton text={stats.mentions.join(" ")} label="Copy mentions" />
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
