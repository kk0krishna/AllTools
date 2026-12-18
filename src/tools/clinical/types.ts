import type { CategoryId } from "@/config/categories";
import type { Quantity } from "./units";

/** Answers by field id. Choices and yes/no give their option's value, numbers the canonical unit. */
export type Values = Record<string, number>;

interface FieldBase {
  id: string;
  label: string;
  hint?: string;
  /** Show (and require) the field only when this holds. */
  when?: (values: Values) => boolean;
}

export interface ChoiceOption {
  label: string;
  value: number;
}

export interface ChoiceField extends FieldBase {
  type: "choice";
  options: ChoiceOption[];
  /** Index of the option selected at the start. Yes/no fields start on No. */
  initial?: number;
  optional?: boolean;
}

export interface NumberField extends FieldBase {
  type: "number";
  quantity: Quantity;
  /** Accepted range in the canonical unit. */
  min: number;
  max: number;
  initial?: number;
  optional?: boolean;
}

export interface HeadingField {
  type: "heading";
  label: string;
  hint?: string;
  when?: (values: Values) => boolean;
}

export type Field = ChoiceField | NumberField | HeadingField;

/** How worried the reader should be. `info` is for results that carry no risk level. */
export type Tone = "ok" | "caution" | "elevated" | "alarm" | "info";

export interface Band {
  /** Highest total that falls in this band; the last band uses Infinity. */
  upTo: number;
  tone: Tone;
  verdict: string;
  detail?: string;
}

export interface Outcome {
  /** The headline figure, already rounded, or a short word for classifications. */
  value: number | string;
  unit?: string;
  tone: Tone;
  verdict: string;
  detail?: string;
  /** Further figures shown as a small table. */
  rows?: [label: string, value: string][];
}

export type CalcKind =
  | "score" // points added up
  | "equation" // a formula on measurements
  | "criteria" // a rule: met or not met
  | "scale" // one choice, one grade
  | "questionnaire"; // answered by or with the patient

export interface Reference {
  text: string;
  url?: string;
}

interface CalcBase {
  slug: string;
  name: string;
  /** One sentence for lists and search engines: what it gives, for whom. */
  description: string;
  category: CategoryId;
  /** Other subjects whose page also lists it. */
  alsoIn?: CategoryId[];
  keywords: string[];
  kind: CalcKind;
  fields: Field[];
  guide: {
    /** When to reach for it. */
    use: string;
    /** How the result is worked out, one line per step. */
    method: string[];
    /** Limits and traps. */
    cautions: string[];
  };
  references: Reference[];
}

/** Either plain points with bands, or its own sum. */
export type Calc = CalcBase &
  (
    | { bands: Band[]; unit?: string; compute?: undefined }
    | { compute: (values: Values) => Outcome; bands?: undefined; unit?: undefined }
  );
