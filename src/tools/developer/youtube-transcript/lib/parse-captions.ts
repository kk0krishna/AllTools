import type { TranscriptSegment } from "./providers/types";

/** "1:02:03.5", "00:01:02,345", "62.3s" → seconds */
export function parseClock(v: string | null): number {
  if (!v) return 0;
  const s = v.trim().replace(",", ".");
  if (s.endsWith("s")) return parseFloat(s);
  return s.split(":").map(parseFloat).reduce((acc, n) => acc * 60 + (Number.isFinite(n) ? n : 0), 0);
}

const clean = (t: string) => t.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

/** WebVTT or SRT: blocks separated by blank lines, each with an "a --> b" line. */
export function parseVttOrSrt(text: string): TranscriptSegment[] {
  const out: TranscriptSegment[] = [];
  for (const block of text.replace(/\r/g, "").split(/\n\s*\n+/)) {
    const lines = block.split("\n");
    const timeIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeIdx < 0) continue;
    const [a, b] = lines[timeIdx].split("-->").map((s) => s.trim().split(/\s+/)[0]);
    out.push({ id: String(out.length), start: parseClock(a), end: parseClock(b), text: clean(lines.slice(timeIdx + 1).join(" ")) });
  }
  return out;
}

/** TTML (<p begin end>) or YouTube timedtext XML (<text start dur>). */
export function parseXml(xml: string): TranscriptSegment[] {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const texts = Array.from(doc.getElementsByTagName("text"));
  if (texts.length) {
    return texts.map((n, i) => {
      const start = parseFloat(n.getAttribute("start") || "0");
      return { id: String(i), start, end: start + parseFloat(n.getAttribute("dur") || "0"), text: clean(n.textContent || "") };
    });
  }
  return Array.from(doc.getElementsByTagName("p")).map((p, i) => {
    Array.from(p.getElementsByTagName("br")).forEach((br) => br.replaceWith(" "));
    return { id: String(i), start: parseClock(p.getAttribute("begin")), end: parseClock(p.getAttribute("end")), text: clean(p.textContent || "") };
  });
}

const TIME_ONLY = /^(\d{1,2}:)?\d{1,2}:\d{2}$/;
const TIME_PREFIX = /^\[?((?:\d{1,2}:)?\d{1,2}:\d{2})\]?\s+(.+)$/;
// Screen-reader text YouTube copies along with each stamp, e.g. "1 minute, 5 seconds"
const SPOKEN_TIME = /^\d+\s+(hours?|minutes?|seconds?)(,\s*\d+\s+(hours?|minutes?|seconds?))*$/i;

/**
 * Text copied from YouTube's "Show transcript" panel: a stamp line then its text,
 * or "0:05 text" on one line. Without any stamps, each paragraph becomes one segment.
 */
export function parsePastedTranscript(text: string): TranscriptSegment[] {
  const lines = text.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter((l) => l && !SPOKEN_TIME.test(l));
  const out: TranscriptSegment[] = [];
  let pendingStart: number | null = null;
  let sawStamp = false;
  for (const line of lines) {
    if (TIME_ONLY.test(line)) {
      pendingStart = parseClock(line);
      sawStamp = true;
      continue;
    }
    const m = line.match(TIME_PREFIX);
    if (m) {
      out.push({ id: "", start: parseClock(m[1]), text: m[2] });
      pendingStart = null;
      sawStamp = true;
    } else if (pendingStart !== null) {
      out.push({ id: "", start: pendingStart, text: line });
      pendingStart = null;
    } else if (out.length) {
      out[out.length - 1].text += " " + line; // wrapped continuation of the previous cue
    } else {
      out.push({ id: "", start: 0, text: line });
    }
  }
  if (!sawStamp) {
    // No stamps at all: one segment per paragraph
    return text.split(/\n\s*\n+/).map(clean).filter(Boolean).map((p, i) => ({ id: String(i), start: 0, text: p }));
  }
  return out.map((s, i) => ({ ...s, id: String(i), end: out[i + 1]?.start ?? s.start + 5, text: clean(s.text) }));
}

/** Auto captions repeat the previous line as they roll; merge exact consecutive repeats. */
export function dedupe(segments: TranscriptSegment[]): TranscriptSegment[] {
  const out: TranscriptSegment[] = [];
  for (const s of segments) {
    if (!s.text) continue;
    const prev = out[out.length - 1];
    if (prev && prev.text === s.text) {
      prev.end = s.end;
      continue;
    }
    out.push({ ...s, id: String(out.length) });
  }
  return out;
}

/** Pick a parser from the file name or the content itself. */
export function parseAnyTranscript(text: string, fileName = ""): TranscriptSegment[] {
  const t = text.trimStart();
  if (/\.(vtt|srt)$/i.test(fileName) || t.startsWith("WEBVTT") || /^\d+\s*\n[\d:,.]+\s*-->/.test(t)) return dedupe(parseVttOrSrt(t));
  if (/\.(xml|ttml|srv\d)$/i.test(fileName) || t.startsWith("<")) return dedupe(parseXml(t));
  return dedupe(parsePastedTranscript(t));
}
