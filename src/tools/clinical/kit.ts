/** Small helpers for writing calculators, and the one function that runs them. No React. */
import type { Band, Calc, ChoiceField, Field, HeadingField, NumberField, Outcome, Values } from "./types";
import type { Quantity } from "./units";

type Extra<T> = Partial<Omit<T, "type" | "id" | "label">>;

/** A yes/no question. `points` is the value of Yes; No is 0 unless `no` says otherwise. */
export function yes(id: string, label: string, points = 1, extra: Extra<ChoiceField> & { no?: number } = {}): ChoiceField {
  const { no = 0, ...rest } = extra;
  return { type: "choice", id, label, initial: 0, ...rest, options: [{ label: "No", value: no }, { label: "Yes", value: points }] };
}

/** One answer out of several. Nothing is selected at the start unless `initial` gives an index. */
export function pick(id: string, label: string, options: [label: string, value: number][], extra: Extra<ChoiceField> = {}): ChoiceField {
  return { type: "choice", id, label, ...extra, options: options.map(([text, value]) => ({ label: text, value })) };
}

/** A typed number. `min` and `max` are in the quantity's first unit. */
export function num(id: string, label: string, quantity: Quantity, min: number, max: number, extra: Extra<NumberField> = {}): NumberField {
  return { type: "number", id, label, quantity, min, max, ...extra };
}

export function heading(label: string, extra: Omit<HeadingField, "type" | "label"> = {}): HeadingField {
  return { type: "heading", label, ...extra };
}

export function round(value: number, places = 0): number {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
}

/** Keeps a value inside a range, as many models require before taking a logarithm. */
export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** Adds up the answers, all of them or only the ids given. Unanswered optional fields count as 0. */
export function sum(values: Values, ids: readonly string[] = Object.keys(values)): number {
  return round(ids.reduce((total, id) => total + (values[id] ?? 0), 0), 6);
}

/** The first band whose ceiling holds the score. */
export function bandFor(score: number, bands: readonly Band[]): Band {
  return bands.find((band) => score <= band.upTo) ?? bands[bands.length - 1];
}

/** Turns a score and its bands into a result. */
export function banded(score: number, bands: readonly Band[], more: Partial<Outcome> = {}): Outcome {
  const { tone, verdict, detail } = bandFor(score, bands);
  return { value: score, unit: "points", tone, verdict, detail, ...more };
}

/** Probability in percent from a logistic model's linear predictor. */
export function logistic(linear: number): number {
  return 100 / (1 + Math.exp(-linear));
}

export function isVisible(field: Field, values: Values): boolean {
  return field.when?.(values) ?? true;
}

/** Ids of the questions that are on screen and still need an answer. */
export function missing(calc: Calc, values: Values): string[] {
  return calc.fields.flatMap((field) =>
    field.type === "heading" || field.optional || !isVisible(field, values) || values[field.id] !== undefined ? [] : [field.id],
  );
}

/** Drops answers to questions that are hidden, so they can never affect a result. */
export function visibleValues(calc: Calc, values: Values): Values {
  return Object.fromEntries(
    calc.fields.flatMap((field) =>
      field.type !== "heading" && isVisible(field, values) && values[field.id] !== undefined ? [[field.id, values[field.id]]] : [],
    ),
  );
}

/** The result, or null while something is still unanswered. */
export function evaluate(calc: Calc, answers: Values): Outcome | null {
  const values = visibleValues(calc, answers);
  if (missing(calc, values).length > 0) return null;
  return calc.compute ? calc.compute(values) : banded(sum(values), calc.bands, calc.unit ? { unit: calc.unit } : {});
}

export function initialValues(calc: Calc): Values {
  return Object.fromEntries(
    calc.fields.flatMap((field): [string, number][] => {
      if (field.type === "heading" || field.initial === undefined) return [];
      return [[field.id, field.type === "choice" ? field.options[field.initial].value : field.initial]];
    }),
  );
}
