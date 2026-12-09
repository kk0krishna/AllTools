export type PostKind = "post" | "reel" | "tv" | "story" | "profile";

export interface ParsedLink {
  kind: PostKind;
  /** Shortcode for posts/reels/tv; numeric media id for stories; username for profiles. */
  code: string;
  username?: string;
  mediaId?: string;
  postedAt?: Date;
  permalink: string;
  embedUrl?: string;
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
// Instagram ids keep milliseconds since this epoch in their top 41 bits
const IG_EPOCH_MS = 1314220021721;
const RESERVED = new Set(["p", "reel", "reels", "tv", "stories", "explore", "accounts", "direct", "about", "developer", "legal"]);

/** Shortcode → numeric media id. Private-post codes carry extra chars after the first 11. */
export function shortcodeToMediaId(code: string): string | undefined {
  let id = BigInt(0);
  for (const ch of code.slice(0, 11)) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return undefined;
    id = id * BigInt(64) + BigInt(v);
  }
  return id.toString();
}

/** Media id → upload time, or undefined when the id is not a plausible Instagram id. */
export function mediaIdToDate(mediaId: string): Date | undefined {
  if (!/^\d{10,25}$/.test(mediaId)) return undefined;
  const ms = Number(BigInt(mediaId) >> BigInt(23)) + IG_EPOCH_MS;
  return ms > Date.UTC(2010, 9, 1) && ms < Date.now() + 86_400_000 ? new Date(ms) : undefined;
}

export function parseInstagramLink(input: string): ParsedLink | null {
  const raw = input.trim();
  if (/^[A-Za-z0-9_-]{10,40}$/.test(raw) && !/^\d+$/.test(raw)) return withIds({ kind: "post", code: raw });

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (!/(^|\.)instagram\.com$|^instagr\.am$/i.test(url.hostname)) return null;

  const parts = url.pathname.split("/").filter(Boolean);
  // instagram.com/<user>/p/<code>/ is the newer share format
  const user = parts.length >= 3 && !RESERVED.has(parts[0].toLowerCase()) ? parts.shift() : undefined;
  const [head, a, b] = parts;
  const h = head?.toLowerCase();

  if ((h === "p" || h === "reel" || h === "reels" || h === "tv") && a && /^[A-Za-z0-9_-]+$/.test(a)) {
    const kind: PostKind = h === "p" ? "post" : h === "tv" ? "tv" : "reel";
    return withIds({ kind, code: a, username: user });
  }
  if (h === "stories" && a && b && /^\d+$/.test(b)) {
    return { kind: "story", code: b, username: a, mediaId: b, postedAt: mediaIdToDate(b), permalink: `https://www.instagram.com/stories/${a}/${b}/` };
  }
  if (head && h && parts.length === 1 && !RESERVED.has(h) && /^[A-Za-z0-9._]{1,30}$/.test(head)) {
    return { kind: "profile", code: head, username: head, permalink: `https://www.instagram.com/${head}/` };
  }
  return null;
}

function withIds(p: { kind: PostKind; code: string; username?: string }): ParsedLink {
  const mediaId = shortcodeToMediaId(p.code);
  const seg = p.kind === "reel" ? "reel" : p.kind === "tv" ? "tv" : "p";
  return {
    ...p,
    mediaId,
    postedAt: mediaId ? mediaIdToDate(mediaId) : undefined,
    permalink: `https://www.instagram.com/${seg}/${p.code}/`,
    embedUrl: `https://www.instagram.com/${seg}/${p.code}/embed/captioned/`,
  };
}

export interface CaptionStats {
  characters: number;
  words: number;
  lines: number;
  hashtags: string[];
  mentions: string[];
  links: string[];
  emojis: number;
  withoutHashtags: string;
}

export const CAPTION_LIMIT = 2200;
export const HASHTAG_LIMIT = 30;

const HASHTAG = /#[\p{L}\p{N}_]+/gu;
const FILLER_LINE = /^[\s.•·_-]*$/; // the "." spacer lines people put above a hashtag block

export function analyzeCaption(text: string): CaptionStats {
  const uniq = (xs: string[]) => [...new Set(xs)];
  const lines = text.replace(HASHTAG, "").split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim());
  while (lines.length && FILLER_LINE.test(lines[lines.length - 1])) lines.pop();
  return {
    characters: [...text].length,
    words: (text.replace(HASHTAG, "").match(/[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu) ?? []).length,
    lines: text ? text.split("\n").length : 0,
    hashtags: uniq(text.match(HASHTAG) ?? []),
    mentions: uniq((text.match(/(?<![\w.@])@[A-Za-z0-9._]{1,30}/g) ?? []).map((m) => m.replace(/\.+$/, ""))),
    links: uniq(text.match(/https?:\/\/[^\s]+/g) ?? []),
    emojis: (text.match(/\p{Extended_Pictographic}/gu) ?? []).length,
    withoutHashtags: lines.join("\n").replace(/\n{3,}/g, "\n\n").trim(),
  };
}

export const embedCode = (permalink: string) =>
  `<blockquote class="instagram-media" data-instgrm-captioned data-instgrm-permalink="${permalink}" data-instgrm-version="14"></blockquote>\n<script async src="https://www.instagram.com/embed.js"></script>`;
