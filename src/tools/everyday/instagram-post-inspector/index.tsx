"use client";

import React, { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Check, Copy, ExternalLink, Loader2, Search } from "lucide-react";
import { analyzeCaption, CAPTION_LIMIT, embedCode, HASHTAG_LIMIT, ParsedLink, parseInstagramLink } from "./lib";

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
        ...(post.username ? [["Account", `@${post.username}`] as [string, React.ReactNode]] : []),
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
                  key={post.embedUrl}
                  src={post.embedUrl}
                  title="Instagram post"
                  className="w-full h-[720px]"
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Official Instagram embed. Select the caption text inside it and copy, then paste it on the right.
              </p>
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
                  <h3 className="font-semibold">Caption</h3>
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
