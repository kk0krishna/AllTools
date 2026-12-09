export const SAMPLE_RATE = 16000;
/** Whisper reads 30 s windows; cut a little earlier at the quietest moment so words aren't split. */
export const CHUNK_SECONDS = 28;
const SEARCH_SECONDS = 4;
const WINDOW_SECONDS = 0.2;
/** Below this RMS a chunk is silence; Whisper invents "Thank you." on silence, so skip it. */
const SILENCE_RMS = 0.003;

export function concat(parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function rms(buf: Float32Array, from = 0, to = buf.length): number {
  let sum = 0;
  for (let i = from; i < to; i++) sum += buf[i] * buf[i];
  return to > from ? Math.sqrt(sum / (to - from)) : 0;
}

export const isSilent = (buf: Float32Array) => rms(buf) < SILENCE_RMS;

/** Sample index of the quietest short window within the last few seconds of buf. */
export function quietestCut(buf: Float32Array, rate = SAMPLE_RATE): number {
  const win = Math.round(WINDOW_SECONDS * rate);
  const from = Math.max(0, buf.length - Math.round(SEARCH_SECONDS * rate));
  let best = buf.length;
  let bestRms = Infinity;
  for (let i = from; i + win <= buf.length; i += Math.round(win / 2)) {
    const r = rms(buf, i, i + win);
    if (r < bestRms) {
      bestRms = r;
      best = i + Math.round(win / 2);
    }
  }
  return best;
}
