import { TranscriptProvider, TranscriptSegment, VideoMetadata, TranscriptTrackInfo, TranscriptTrack } from './types';

/** One caption line as the transcript backend returns it (times in ms). */
interface BackendTranscriptItem {
  offset: number;
  duration: number;
  text: string;
}

interface BackendItem {
  text: string;
  offset: number;
  duration: number;
}

interface BackendResponse {
  transcript?: BackendItem[];
  unit?: 'seconds';
  lang?: string | null;
  languages?: string[];
  error?: string;
}

/** "" means "whatever the backend picks" (older backends ignore lang). */
export const DEFAULT_LANG = '';

const languageName = (code: string): string => {
  if (!code) return 'Default';
  try {
    return new Intl.DisplayNames(undefined, { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
};

const decodeEntities = (s: string): string => {
  if (!s.includes('&') || typeof document === 'undefined') return s;
  const el = document.createElement('textarea');
  el.innerHTML = s; // textarea content is never parsed as HTML
  return el.value;
};

/**
 * Old backend deployments pass the library's raw numbers through: milliseconds for srv3
 * captions, seconds for classic XML. Cues last ~1-10 s, so a median above 30 means ms.
 */
const divisorFor = (data: BackendResponse, items: BackendItem[]): number => {
  if (data.unit === 'seconds') return 1;
  const d = items.map((i) => i.duration).sort((a, b) => a - b);
  return (d[Math.floor(d.length / 2)] ?? 0) > 30 ? 1000 : 1;
};

export class VercelTranscriptProvider implements TranscriptProvider {
  private vercelUrl: string;

  constructor(vercelUrl: string) {
    this.vercelUrl = vercelUrl.replace(/\/$/, '');
  }

  private api(videoId: string, params: Record<string, string> = {}) {
    const q = new URLSearchParams({ videoId, ...params });
    return `${this.vercelUrl}/api/transcript?${q}`;
  }

  async getVideoInfo(videoId: string): Promise<VideoMetadata> {
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    try {
      // oEmbed gives title/channel without scraping and supports CORS
      const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
      if (!res.ok) throw new Error(`oEmbed ${res.status}`);
      const data = await res.json();
      return { videoId, url, title: data.title, channelName: data.author_name, thumbnailUrl: data.thumbnail_url };
    } catch {
      return { videoId, url, thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` };
    }
  }

  async listTracks(videoId: string): Promise<TranscriptTrackInfo[]> {
    const fallback: TranscriptTrackInfo[] = [
      { languageCode: DEFAULT_LANG, languageName: 'Default', kind: 'unknown', url: this.api(videoId) },
    ];
    try {
      const res = await fetch(this.api(videoId, { list: '1' }));
      if (!res.ok) return fallback;
      const data: BackendResponse = await res.json();
      if (!Array.isArray(data.languages) || data.languages.length === 0) return fallback; // older backend
      return data.languages.map((code) => ({
        languageCode: code,
        languageName: languageName(code),
        kind: 'unknown',
        url: this.api(videoId, { lang: code }),
      }));
    } catch {
      return fallback;
    }
  }

  async getTranscript(videoId: string, languageCode?: string): Promise<TranscriptTrack> {
    const res = await fetch(this.api(videoId, languageCode ? { lang: languageCode } : {}));
    const data: BackendResponse = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(
        data.error ||
          (res.status === 429
            ? 'YouTube is rate-limiting requests. Try again in a minute.'
            : `Transcript server error (${res.status}).`)
      );
    }
    if (!Array.isArray(data.transcript)) throw new Error('Unexpected response from the transcript server.');
    if (data.transcript.length === 0) throw new Error('This video has an empty transcript.');

    const div = divisorFor(data, data.transcript);
    const segments: TranscriptSegment[] = data.transcript
      .map((item, index) => ({
        id: String(index),
        start: item.offset / div,
        end: (item.offset + item.duration) / div,
        text: decodeEntities(item.text).replace(/\s+/g, ' ').trim(),
      }))
      .filter((s) => s.text.length > 0);

    const code = data.lang || languageCode || DEFAULT_LANG;
    return { languageCode: code, languageName: languageName(code), kind: 'unknown', segments };
  }
}
