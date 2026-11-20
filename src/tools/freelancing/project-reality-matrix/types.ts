export type PillarId = "free" | "fast" | "cheap" | "quality";

export type OutcomeId =
  | "dream-on"
  | "expensive"
  | "slow"
  | "sloppy"
  | "crappy"
  | "diy"
  | "not-a-thing"
  | "only-free"
  | "only-fast"
  | "only-cheap"
  | "only-quality"
  | "none";

export type CardThemeId = "emerald-studio" | "clinikkit-midnight" | "editorial-light";

export type CardAspectRatio = "16:9" | "1:1";

export interface PillarMeta {
  id: PillarId;
  label: string;
  shortDesc: string;
  center: { x: number; y: number };
  radius: number;
  accentHex: string;
}

export interface OutcomeMetrics {
  speed: number;
  quality: number;
  budgetRequired: number;
  riskAndDebt: number;
}

export interface OutcomeBreakdown {
  timeline: string;
  craftAndCode: string;
  qaAndReliability: string;
  hiddenTradeoff: string;
}

export interface OutcomeSpec {
  id: OutcomeId;
  badge: string;
  title: string;
  pillars: PillarId[];
  tagline: string;
  summary: string;
  verdictTone: "impossible" | "warning" | "sustainable" | "premium" | "diy" | "neutral";
  accentBg: string;
  accentText: string;
  accentBorder: string;
  canvasAccent: string;
  canvasTextOnAccent: string;
  labelPos: { x: number; y: number; multiline?: [string, string] };
  metrics: OutcomeMetrics;
  breakdown: OutcomeBreakdown;
  clientScript: string;
  socialCaption: string;
}

export interface PresetOption {
  id: string;
  label: string;
  pillars: PillarId[];
  hint: string;
}

export interface VennThemeSpec {
  id: CardThemeId;
  name: string;
  description: string;
  canvasBgStart: string;
  canvasBgEnd: string;
  surfaceBg: string;
  textPrimary: string;
  textMuted: string;
  freeFill: string;
  freeStroke: string;
  fastStroke: string;
  cheapStroke: string;
  qualityStroke: string;
  highlightFill: string;
  highlightStroke: string;
  badgeBg: string;
  badgeText: string;
  brandAccent: string;
}

export interface ShareConfig {
  title: string;
  note: string;
  theme: CardThemeId;
  aspect: CardAspectRatio;
}

