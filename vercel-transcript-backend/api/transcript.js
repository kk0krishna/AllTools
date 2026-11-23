import {
  YoutubeTranscript,
  YoutubeTranscriptTooManyRequestError,
  YoutubeTranscriptVideoUnavailableError,
  YoutubeTranscriptDisabledError,
  YoutubeTranscriptNotAvailableError,
  YoutubeTranscriptNotAvailableLanguageError,
} from 'youtube-transcript';

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const LANG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
// Impossible language code: makes the library list the real ones in its error
const PROBE_LANG = 'zz-probe';

const parseLanguages = (message) => {
  const m = /Available languages:\s*(.*)$/.exec(message || '');
  return m ? m[1].split(',').map((s) => s.trim()).filter(Boolean) : [];
};

/**
 * The library returns milliseconds for srv3 captions but seconds for classic XML.
 * Caption cues last ~1-10 s, so a median duration above 30 can only be milliseconds.
 */
const toSeconds = (items) => {
  const durations = items.map((i) => i.duration).sort((a, b) => a - b);
  const median = durations[Math.floor(durations.length / 2)] ?? 0;
  const div = median > 30 ? 1000 : 1;
  return items.map((i) => ({ text: i.text, offset: i.offset / div, duration: i.duration / div }));
};

const fail = (res, status, error, extra = {}) => res.status(status).json({ error, ...extra });

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return fail(res, 405, 'Method not allowed');

  const { videoId, lang, list } = req.query;
  if (typeof videoId !== 'string' || !VIDEO_ID.test(videoId)) {
    return fail(res, 400, 'Invalid or missing videoId (expected the 11-character YouTube ID).');
  }
  if (lang !== undefined && (typeof lang !== 'string' || !LANG.test(lang))) {
    return fail(res, 400, 'Invalid lang parameter.');
  }

  try {
    if (list) {
      try {
        await YoutubeTranscript.fetchTranscript(videoId, { lang: PROBE_LANG });
        return res.status(200).json({ languages: [] });
      } catch (e) {
        if (e instanceof YoutubeTranscriptNotAvailableLanguageError) {
          res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
          return res.status(200).json({ languages: parseLanguages(e.message) });
        }
        throw e;
      }
    }

    const raw = await YoutubeTranscript.fetchTranscript(videoId, lang ? { lang } : undefined);
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json({
      transcript: toSeconds(raw),
      unit: 'seconds',
      lang: raw[0]?.lang ?? lang ?? null,
    });
  } catch (e) {
    console.error(`transcript ${videoId}:`, e?.message);
    if (e instanceof YoutubeTranscriptNotAvailableLanguageError) {
      return fail(res, 404, 'This language is not available for this video.', { languages: parseLanguages(e.message) });
    }
    if (e instanceof YoutubeTranscriptTooManyRequestError) {
      return fail(res, 429, 'YouTube is rate-limiting the transcript server. Try again in a minute.');
    }
    if (e instanceof YoutubeTranscriptVideoUnavailableError) {
      return fail(res, 404, 'This video is unavailable (private, deleted or region-locked).');
    }
    if (e instanceof YoutubeTranscriptDisabledError || e instanceof YoutubeTranscriptNotAvailableError) {
      return fail(res, 404, 'This video has no captions or transcripts available.');
    }
    return fail(res, 502, 'Could not reach YouTube right now. Please try again.');
  }
}
