export interface Case {
  /** Answers by field id. Yes/no questions that are not listed stay on No. */
  given: Record<string, number>;
  value?: number | string;
  /** Part of the verdict. */
  verdict?: string;
  rows?: [label: string, value: string][];
}

/** Keyed by our slug. */
export type Cases = Record<string, { source: string; deviates?: string; cases: Case[] }>;
