/// <reference lib="webworker" />
// Speech-to-text off the main thread. Model files (~77 MB) download once from Hugging Face, then the browser caches them.
import { pipeline, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";

// shortcut: CPU (wasm) int8 only; the WebGPU variants weigh ~200 MB. Revisit if smaller GPU builds appear.
const MODEL = "onnx-community/whisper-base";

export type WorkerIn = { type: "load" } | { type: "chunk"; id: number; audio: Float32Array };
export type WorkerOut =
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready" }
  | { type: "result"; id: number; chunks: { start: number; end: number; text: string }[] }
  | { type: "error"; message: string };

let asr: Promise<AutomaticSpeechRecognitionPipeline> | null = null;
const post = (m: WorkerOut) => (self as unknown as Worker).postMessage(m);

function load() {
  if (asr) return asr;
  const files = new Map<string, { loaded: number; total: number }>();
  asr = (async () => {
    const p = (await pipeline("automatic-speech-recognition", MODEL, {
      device: "wasm",
      dtype: "q8",
      progress_callback: (ev: { status: string; file?: string; loaded?: number; total?: number }) => {
        if (ev.status !== "progress" || !ev.file) return;
        files.set(ev.file, { loaded: ev.loaded ?? 0, total: ev.total ?? 0 });
        let loaded = 0;
        let total = 0;
        files.forEach((f) => {
          loaded += f.loaded;
          total += f.total;
        });
        post({ type: "progress", loaded, total });
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- pipeline() overloads are too deep for TS here
    } as any)) as AutomaticSpeechRecognitionPipeline;
    post({ type: "ready" });
    return p;
  })();
  asr.catch(() => {
    asr = null; // let the next chunk retry the download
  });
  return asr;
}

self.onmessage = async (e: MessageEvent<WorkerIn>) => {
  const msg = e.data;
  try {
    const p = await load();
    if (msg.type === "load") return;
    const out = (await p(msg.audio, { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 })) as {
      text: string;
      chunks?: { timestamp: [number, number | null]; text: string }[];
    };
    const seconds = msg.audio.length / 16000;
    const chunks = (out.chunks ?? [{ timestamp: [0, seconds] as [number, number], text: out.text }]).map((c) => ({
      start: c.timestamp[0] ?? 0,
      end: c.timestamp[1] ?? seconds,
      text: c.text.trim(),
    }));
    post({ type: "result", id: msg.id, chunks });
  } catch (err) {
    post({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
