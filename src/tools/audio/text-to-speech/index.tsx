"use client";

import React, { useState, useEffect, useRef, useMemo, useSyncExternalStore } from "react";
import { VoiceOption, AudioExportItem } from "./types";
import {
  parseVoice,
  sortVoices,
  splitIntoSentences,
  SentenceSpan,
  SCRIPT_PRESETS,
} from "./utils/speech-synthesis";
import { TabAudioRecorder } from "./utils/audio-recorder";
import { ScriptEditor } from "./components/ScriptEditor";
import { VoiceSelector } from "./components/VoiceSelector";
import { VoiceAcoustics } from "./components/VoiceAcoustics";
import { AudioVisualizer } from "./components/AudioVisualizer";
import { AudioExportSection } from "./components/AudioExportSection";

import { Badge } from "@/components/ui/badge";
import { ShieldCheck, Zap, Headphones, Info } from "lucide-react";

// Browser voices are an external store: they arrive asynchronously via `voiceschanged`.
const NO_VOICES: SpeechSynthesisVoice[] = [];
let voiceCacheKey = "";
let voiceCache: SpeechSynthesisVoice[] = NO_VOICES;
const hasSpeech = () => typeof window !== "undefined" && "speechSynthesis" in window;

function subscribeVoices(onChange: () => void) {
  if (!hasSpeech()) return () => {};
  const synth = window.speechSynthesis;
  synth.addEventListener("voiceschanged", onChange);
  return () => synth.removeEventListener("voiceschanged", onChange);
}

// getVoices() returns a fresh array each call; hand React the same one until the list changes.
function getVoicesSnapshot(): SpeechSynthesisVoice[] {
  if (!hasSpeech()) return NO_VOICES;
  const list = window.speechSynthesis.getVoices();
  const key = list.map((v) => v.voiceURI).join("|");
  if (key !== voiceCacheKey) {
    voiceCacheKey = key;
    voiceCache = list;
  }
  return voiceCache;
}

const getServerVoices = (): SpeechSynthesisVoice[] => NO_VOICES;

export function TextToSpeechStudio() {
  // Script state
  const [text, setText] = useState<string>(
    "Experience the next evolution of sound. Lightning-fast performance, crystal-clear acoustics, and zero-compromise privacy—crafted for creators who demand perfection."
  );

  // Voices state
  const rawVoices = useSyncExternalStore(subscribeVoices, getVoicesSnapshot, getServerVoices);
  const voices = useMemo<VoiceOption[]>(() => sortVoices(rawVoices.map(parseVoice)), [rawVoices]);

  // Keep the visitor's pick while it exists; otherwise the best natural English voice, then the first.
  const [pickedVoiceURI, setPickedVoiceURI] = useState<string | null>(null);
  const selectedVoice = useMemo<VoiceOption | null>(
    () =>
      voices.find((v) => v.voice.voiceURI === pickedVoiceURI) ??
      voices.find((v) => v.isNatural && v.lang.startsWith("en")) ??
      voices[0] ??
      null,
    [voices, pickedVoiceURI]
  );
  const setSelectedVoice = (v: VoiceOption) => setPickedVoiceURI(v.voice.voiceURI);

  // Acoustics state
  const [rate, setRate] = useState<number>(1.0);
  const [pitch, setPitch] = useState<number>(1.0);
  const [volume, setVolume] = useState<number>(1.0);

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [activeSentenceIndex, setActiveSentenceIndex] = useState<number | null>(null);
  const [speechError, setSpeechError] = useState("");

  // Preview voice state
  const [isPreviewing, setIsPreviewing] = useState<boolean>(false);
  const [previewVoiceURI, setPreviewVoiceURI] = useState<string | null>(null);

  // Audio capture state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  // Read from callbacks queued by older renders (utterance onend → stopPlayback)
  const isRecordingRef = useRef(false);
  isRecordingRef.current = isRecording;
  const [exportedItems, setExportedItems] = useState<AudioExportItem[]>([]);
  const exportedRef = useRef(exportedItems);
  exportedRef.current = exportedItems;
  const recorderRef = useRef<TabAudioRecorder | null>(null);

  // Speech tracking refs
  const sentencesRef = useRef<SentenceSpan[]>([]);
  const sentenceIndexRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);

  // Stop speech and any capture when the studio unmounts.
  useEffect(() => {
    if (!hasSpeech()) return;
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (recorderRef.current) {
        recorderRef.current.cancel();
      }
      // Stop queued sentence timers from speaking after the page is gone
      isPlayingRef.current = false;
      playTokenRef.current++;
      exportedRef.current.forEach((item) => item.url && URL.revokeObjectURL(item.url));
    };
  }, []);

  // Update sentences breakdown; playback callbacks read the latest list through the ref.
  const sentences = useMemo(() => splitIntoSentences(text), [text]);
  useEffect(() => {
    sentencesRef.current = sentences;
  }, [sentences]);

  // Latest settings for utterances queued from old closures (onend → next sentence)
  const settingsRef = useRef({ selectedVoice, rate, pitch, volume });
  settingsRef.current = { selectedVoice, rate, pitch, volume };
  // Every (re)start bumps the token; events from cancelled chains are ignored
  const playTokenRef = useRef(0);
  // Chrome garbage-collects unreferenced utterances and then never fires onend
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const speakSentence = (index: number, token: number) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (token !== playTokenRef.current || !isPlayingRef.current) return;
    if (index >= sentencesRef.current.length) {
      stopPlayback();
      return;
    }

    sentenceIndexRef.current = index;
    setActiveSentenceIndex(index);

    const { selectedVoice: v, rate: r, pitch: p, volume: vol } = settingsRef.current;
    const utterance = new SpeechSynthesisUtterance(sentencesRef.current[index].text);
    if (v) {
      utterance.voice = v.voice;
      utterance.lang = v.lang;
    }
    utterance.rate = r;
    utterance.pitch = p;
    utterance.volume = vol;
    utteranceRef.current = utterance;

    const next = () => {
      if (token !== playTokenRef.current || !isPlayingRef.current) return;
      if (index + 1 < sentencesRef.current.length) setTimeout(() => speakSentence(index + 1, token), 120);
      else stopPlayback();
    };
    utterance.onend = next;
    utterance.onerror = (e) => {
      // "interrupted"/"canceled" come from our own cancel(): not a failure
      if (e.error === "interrupted" || e.error === "canceled") return;
      console.warn("Speech synthesis error:", e.error);
      if (e.error === "not-allowed") {
        setSpeechError("The browser blocked speech. Click Play again to allow audio.");
        stopPlayback();
        return;
      }
      next();
    };

    window.speechSynthesis.resume(); // clears a stuck paused state left by a previous session
    window.speechSynthesis.speak(utterance);
  };

  /** Cancel whatever is speaking and start a fresh chain at `index`. */
  const restartAt = (index: number) => {
    const token = ++playTokenRef.current;
    window.speechSynthesis.cancel();
    isPlayingRef.current = true;
    setIsPlaying(true);
    setIsPaused(false);
    // Chrome can drop a speak() issued in the same tick as cancel()
    setTimeout(() => speakSentence(index, token), 60);
  };

  const startPlayback = (startIndex: number = 0) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeechError("This browser has no speech engine. Try Chrome, Edge or Safari.");
      return;
    }
    if (!text.trim()) return;
    setSpeechError("");
    restartAt(startIndex);
  };

  const pausePlayback = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.pause();
    setIsPaused(true);
  };

  const resumePlayback = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.resume();
    setIsPaused(false);
  };

  const stopPlayback = async () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    isPlayingRef.current = false;
    playTokenRef.current++;
    window.speechSynthesis.cancel();
    setIsPlaying(false);
    setIsPaused(false);
    setActiveSentenceIndex(null);

    // Stop recorder if active
    if (recorderRef.current && isRecordingRef.current) {
      try {
        const recorded = await recorderRef.current.stop();
        recorderRef.current = null;
        setIsRecording(false);

        const newItem: AudioExportItem = {
          id: `rec-${Date.now()}`,
          name: `recorded-speech-${Date.now().toString().slice(-4)}.webm`,
          blob: recorded.blob,
          url: recorded.url,
          format: "webm",
          durationSeconds: recorded.durationSeconds,
          sizeBytes: recorded.blob.size,
          createdAt: new Date(),
          textExcerpt: text.trim().slice(0, 70) + (text.length > 70 ? "..." : ""),
        };
        setExportedItems((prev) => [newItem, ...prev]);
      } catch (err) {
        console.error("Failed to stop recording:", err);
        setIsRecording(false);
      }
    }
  };

  // Skip sentence navigation
  const handlePrevSentence = () => {
    const current = sentenceIndexRef.current;
    if (current > 0) restartAt(current - 1);
  };

  const handleNextSentence = () => {
    const current = sentenceIndexRef.current;
    if (current < sentencesRef.current.length - 1) restartAt(current + 1);
  };

  // Preview single voice
  const handlePreviewVoice = (v: VoiceOption) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isPlayingRef.current) stopPlayback();
    window.speechSynthesis.cancel();
    setIsPreviewing(true);
    setPreviewVoiceURI(v.voice.voiceURI);

    const sample = `Hello! I am ${v.displayName}, ready to speak for you.`;
    const utterance = new SpeechSynthesisUtterance(sample);
    utterance.voice = v.voice;
    utterance.lang = v.lang;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;

    utterance.onend = () => {
      setIsPreviewing(false);
      setPreviewVoiceURI(null);
    };
    utterance.onerror = () => {
      setIsPreviewing(false);
      setPreviewVoiceURI(null);
    };

    window.speechSynthesis.speak(utterance);
  };

  // Apply script preset
  const handleApplyPreset = (id: string) => {
    const preset = SCRIPT_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    stopPlayback();
    setText(preset.text);
    if (preset.suggestedRate) setRate(preset.suggestedRate);
    if (preset.suggestedPitch) setPitch(preset.suggestedPitch);
  };

  // Tab Audio Recording
  const handleStartTabRecording = async () => {
    if (!text.trim()) return;
    try {
      const recorder = new TabAudioRecorder();
      recorderRef.current = recorder;
      await recorder.start();
      setIsRecording(true);

      // Brief delay to ensure stream is active before speaking
      setTimeout(() => {
        startPlayback(0);
      }, 300);
    } catch (err: unknown) {
      recorderRef.current = null;
      setIsRecording(false);
      const errorMsg = err instanceof Error ? err.message : "Audio recording was cancelled or failed.";
      alert(errorMsg);
    }
  };

  const handleStopTabRecording = () => {
    stopPlayback();
  };

  const handleAddExportItem = (item: AudioExportItem) => {
    setExportedItems((prev) => [item, ...prev]);
  };

  const handleRemoveExportItem = (id: string) => {
    setExportedItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.url) URL.revokeObjectURL(target.url);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleResetAcoustics = () => {
    setRate(1.0);
    setPitch(1.0);
    setVolume(1.0);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Studio Banner */}
      <div className="p-4 sm:p-5 rounded-lg border border-border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="size-11 rounded-lg bg-muted border border-border flex items-center justify-center text-foreground shrink-0">
            <Headphones className="size-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-heading font-bold text-lg sm:text-xl text-foreground">
                Instant Text to Natural Voice Studio
              </h2>
              <Badge variant="outline" className="font-mono text-[10px] hidden sm:inline-flex">
                Neural TTS Engine
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Natural speech synthesis with live waveform tracking & instant audio file export
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground shrink-0">
          <span className="flex items-center gap-1 text-foreground">
            <ShieldCheck className="size-3.5" />
            <span>100% Local Privacy</span>
          </span>
          <span className="text-border">•</span>
          <span className="flex items-center gap-1 text-primary">
            <Zap className="size-3.5" />
            <span>Zero Server Latency</span>
          </span>
        </div>
      </div>

      {voices.length === 0 && (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Info className="size-3.5" /> No browser voices detected yet. Playback uses the system default voice; the Neural Voice Generator below works regardless.
        </p>
      )}
      {speechError && (
        <p role="alert" className="text-sm text-destructive">{speechError}</p>
      )}

      {/* Script Text Editor */}
      <ScriptEditor
        text={text}
        setText={setText}
        isPlaying={isPlaying}
        activeSentenceIndex={activeSentenceIndex}
        sentences={sentences}
        onSelectSentence={(idx) => startPlayback(idx)}
        onApplyPreset={handleApplyPreset}
        rate={rate}
      />

      {/* Playback & Live Waveform Suite */}
      <AudioVisualizer
        isPlaying={isPlaying}
        isPaused={isPaused}
        onPlay={() => startPlayback(0)}
        onPause={pausePlayback}
        onResume={resumePlayback}
        onStop={stopPlayback}
        onPrevSentence={handlePrevSentence}
        onNextSentence={handleNextSentence}
        currentSentenceIdx={activeSentenceIndex}
        totalSentences={sentences.length}
        disabled={!text.trim()}
      />

      {/* Voice Selection & Acoustics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <VoiceSelector
            voices={voices}
            selectedVoice={selectedVoice}
            onSelectVoice={(v) => {
              setSelectedVoice(v);
              settingsRef.current = { ...settingsRef.current, selectedVoice: v };
              if (isPlayingRef.current) restartAt(sentenceIndexRef.current);
            }}
            onPreviewVoice={handlePreviewVoice}
            isPreviewing={isPreviewing}
            previewVoiceURI={previewVoiceURI}
          />
        </div>

        <div className="lg:col-span-5">
          <VoiceAcoustics
            rate={rate}
            setRate={setRate}
            pitch={pitch}
            setPitch={setPitch}
            volume={volume}
            setVolume={setVolume}
            onReset={handleResetAcoustics}
          />
        </div>
      </div>

      {/* Audio Files Generation & Export Section */}
      <AudioExportSection
        text={text}
        rate={rate}
        pitch={pitch}
        selectedLang={selectedVoice?.lang || "en-US"}
        isRecording={isRecording}
        onStartTabRecording={handleStartTabRecording}
        onStopTabRecording={handleStopTabRecording}
        exportedItems={exportedItems}
        onAddExportItem={handleAddExportItem}
        onRemoveExportItem={handleRemoveExportItem}
      />
    </div>
  );
}
