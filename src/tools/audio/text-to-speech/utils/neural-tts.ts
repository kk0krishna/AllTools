/**
 * Real speech-to-file generation with Piper neural voices running in the browser
 * (ONNX in a worker). The browser Speech API can speak but cannot return audio data,
 * so this is the only way to produce a downloadable voice file without a server.
 * Each voice model (~20–60 MB) is downloaded once and cached in the origin's OPFS.
 */
export interface NeuralVoice {
  id: string;
  label: string;
  lang: string; // BCP-47 prefix used to suggest a voice matching the browser voice
  sizeMb: number;
}

// Curated: clear, medium-quality models that download reasonably fast.
export const NEURAL_VOICES: NeuralVoice[] = [
  { id: "en_US-lessac-medium", label: "Lessac (US English, female)", lang: "en-US", sizeMb: 63 },
  { id: "en_US-ryan-medium", label: "Ryan (US English, male)", lang: "en-US", sizeMb: 63 },
  { id: "en_US-amy-medium", label: "Amy (US English, female)", lang: "en-US", sizeMb: 63 },
  { id: "en_US-joe-medium", label: "Joe (US English, male)", lang: "en-US", sizeMb: 63 },
  { id: "en_GB-alba-medium", label: "Alba (UK English, female)", lang: "en-GB", sizeMb: 63 },
  { id: "en_GB-northern_english_male-medium", label: "Northern English (UK, male)", lang: "en-GB", sizeMb: 63 },
  { id: "es_ES-davefx-medium", label: "Davefx (Spanish, male)", lang: "es", sizeMb: 63 },
  { id: "fr_FR-siwis-medium", label: "Siwis (French, female)", lang: "fr", sizeMb: 63 },
  { id: "de_DE-thorsten-medium", label: "Thorsten (German, male)", lang: "de", sizeMb: 63 },
  { id: "it_IT-riccardo-x_low", label: "Riccardo (Italian, male)", lang: "it", sizeMb: 28 },
  { id: "pt_BR-faber-medium", label: "Faber (Portuguese BR, male)", lang: "pt", sizeMb: 63 },
  { id: "ru_RU-irina-medium", label: "Irina (Russian, female)", lang: "ru", sizeMb: 63 },
  { id: "zh_CN-huayan-medium", label: "Huayan (Chinese, female)", lang: "zh", sizeMb: 63 },
];

export const MAX_NEURAL_CHARS = 5000;

/** Best default for the language of the selected browser voice. */
export function suggestNeuralVoice(lang: string): NeuralVoice {
  const l = lang.toLowerCase();
  return (
    NEURAL_VOICES.find((v) => l.startsWith(v.lang.toLowerCase())) ||
    NEURAL_VOICES.find((v) => l.split("-")[0] === v.lang.split("-")[0]) ||
    NEURAL_VOICES[0]
  );
}

export type NeuralProgress = { phase: "download"; percent: number } | { phase: "generate" };

export async function isNeuralVoiceCached(voiceId: string): Promise<boolean> {
  try {
    const tts = await import("@diffusionstudio/vits-web");
    return (await tts.stored()).includes(voiceId as never);
  } catch {
    return false;
  }
}

/** Returns a 16-bit PCM WAV blob of `text` spoken by the chosen neural voice. */
export async function generateNeuralSpeech(
  text: string,
  voiceId: string,
  onProgress?: (p: NeuralProgress) => void
): Promise<Blob> {
  const clean = text.trim();
  if (!clean) throw new Error("Enter some text first.");
  if (clean.length > MAX_NEURAL_CHARS) {
    throw new Error(`Text is too long for one file (max ${MAX_NEURAL_CHARS.toLocaleString()} characters). Split it into parts.`);
  }
  const tts = await import("@diffusionstudio/vits-web");
  let downloading = false;
  const blob = await tts.predict({ text: clean, voiceId: voiceId as never }, (p) => {
    // Progress fires only while model files download; afterwards inference runs
    if (p.total > 0 && p.url.endsWith(".onnx")) {
      downloading = true;
      onProgress?.({ phase: "download", percent: Math.min(100, Math.round((p.loaded / p.total) * 100)) });
      if (p.loaded >= p.total) onProgress?.({ phase: "generate" });
    }
  });
  if (!downloading) onProgress?.({ phase: "generate" });
  return blob;
}

/** Duration of a PCM WAV from its header (sample rate × block align). */
export async function wavDurationSeconds(wav: Blob): Promise<number> {
  const head = new DataView(await wav.slice(0, 44).arrayBuffer());
  const byteRate = head.getUint32(28, true);
  return byteRate > 0 ? (wav.size - 44) / byteRate : 0;
}
