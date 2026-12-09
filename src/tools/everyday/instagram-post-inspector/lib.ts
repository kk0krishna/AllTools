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

// Instagram tags need at least one letter, so "#4" (often an OCR-misread emoji) is not a tag
const HASHTAG = /#[\p{N}_]*\p{L}[\p{L}\p{N}_]*/gu;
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

export interface EmbedReading {
  username?: string;
  likes?: string;
  comments?: string;
  caption: string;
}

const LIKES = /^([\d.,]+\s*[KMB]?)\s+(likes?|views?|plays?)\b/i;
const COMMENTS = /view all ([\d.,]+\s*[KMB]?) comments?/i;
const CAPTION_END = /^(view all [\d.,]+\s*[KMB]?\s+comments?|add a comment|view more on instagram|log in to like or comment)/i;
const HANDLE = /^@?([a-z0-9._]{2,30})$/i;
/** OCR of the heart/comment/share icons comes out as a few stray symbols or letters. */
const isJunk = (l: string) => (l.match(/[\p{L}\p{N}]/gu) ?? []).length < 3 && !/\p{Extended_Pictographic}/u.test(l);

/**
 * Pull post details out of OCR text of Instagram's captioned embed. Layout, top to bottom:
 * header (username, "View profile"), media, "View more on Instagram", icons, "N likes",
 * username, caption, "View all N comments", "Add a comment...".
 */
export function parseEmbedText(text: string): EmbedReading {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const header = lines.findIndex((l) => /view profile/i.test(l));
  const headerName = header >= 0 ? (lines[header].replace(/view profile.*/i, "").trim() || lines[header - 1] || "") : "";
  const username = headerName.split(/\s+/).map((w) => w.match(HANDLE)?.[1]).find(Boolean);

  const likesAt = lines.findIndex((l) => LIKES.test(l));
  const moreAt = lines.findIndex((l) => /view more on instagram/i.test(l));
  let i = likesAt >= 0 ? likesAt + 1 : moreAt >= 0 ? moreAt + 1 : -1;
  const comments = text.match(COMMENTS)?.[1]?.replace(/\s/g, "");
  if (i < 0) return { username, comments, caption: "" };

  while (i < lines.length && isJunk(lines[i])) i++;
  const body: string[] = [];
  for (; i < lines.length && !CAPTION_END.test(lines[i]); i++) body.push(lines[i]);
  // The caption opens with the author's handle, alone (OCR may split it: "world _record_egg") or inline
  const loneHandle = body[0] && body[0].split(/\s+/).length <= 3 ? body[0].replace(/\s+/g, "").match(HANDLE)?.[1] : undefined;
  // Without a known username, only a handle-shaped word (has . _ or digits) counts, so "Beautiful" stays caption
  const isAuthor = loneHandle && (username ? loneHandle.toLowerCase() === username.toLowerCase() : /[._\d]/.test(loneHandle));
  if (isAuthor) {
    body.shift();
  } else if (body.length) {
    const first = body[0].split(/\s+/);
    const handle = first[0].match(HANDLE)?.[1];
    if (handle && (username ? handle.toLowerCase() === username.toLowerCase() : /[._\d]/.test(handle))) {
      first.shift();
      body[0] = first.join(" ");
      if (!body[0]) body.shift();
    }
  }
  return {
    username: username ?? loneHandle,
    likes: likesAt >= 0 ? lines[likesAt].match(LIKES)?.[1].replace(/\s/g, "") : undefined,
    comments,
    caption: body.join("\n").trim(),
  };
}

/** Join OCR texts of overlapping screen slices, dropping the lines read twice. */
export function mergeSlices(slices: string[]): string {
  const out: string[] = [];
  for (const s of slices) {
    const lines = s.split("\n").map((l) => l.trim()).filter(Boolean);
    let skip = 0;
    for (let k = Math.min(lines.length, out.length); k > 0; k--) {
      if (out.slice(-k).join("\n") === lines.slice(0, k).join("\n")) {
        skip = k;
        break;
      }
    }
    out.push(...lines.slice(skip));
  }
  return out.join("\n");
}

export const embedCode = (permalink: string) =>
  `<blockquote class="instagram-media" data-instgrm-captioned data-instgrm-permalink="${permalink}" data-instgrm-version="14"></blockquote>\n<script async src="https://www.instagram.com/embed.js"></script>`;
