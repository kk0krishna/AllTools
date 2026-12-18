"use client";

/** One calculator on its page: the questions, and a result that updates with every answer. */
import { useMemo, useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCategoryLabel } from "@/config/categories";
import { cn } from "@/lib/utils";
import { bandFor, evaluate, isVisible, missing } from "./kit";
import { ChoiceQuestion, NumberQuestion } from "./Question";
import type { Calc, Field, NumberField, Outcome, Tone, Values } from "./types";
import { QUANTITIES, toCanonical, type Unit } from "./units";

const COPIED_MS = 2000;

const TONES: Record<Tone, { text: string; panel: string; dot: string }> = {
  ok: { text: "text-ok", panel: "border-ok/40 bg-ok/10", dot: "bg-ok" },
  caution: { text: "text-caution", panel: "border-caution/40 bg-caution/10", dot: "bg-caution" },
  elevated: { text: "text-elevated", panel: "border-elevated/40 bg-elevated/10", dot: "bg-elevated" },
  alarm: { text: "text-alarm", panel: "border-alarm/40 bg-alarm/10", dot: "bg-alarm" },
  info: { text: "text-foreground", panel: "border-border bg-muted", dot: "bg-muted-foreground" },
};

interface Answers {
  /** Chosen option per question, by position: two options may be worth the same. */
  picked: Record<string, number | undefined>;
  /** Numbers as typed. */
  typed: Record<string, string>;
  units: Record<string, number>;
}

function startingAnswers(calc: Calc): Answers {
  const answers: Answers = { picked: {}, typed: {}, units: {} };
  for (const field of calc.fields) {
    if (field.type === "choice") answers.picked[field.id] = field.initial;
    if (field.type === "number" && field.initial !== undefined) answers.typed[field.id] = String(field.initial);
  }
  return answers;
}

type Reading = { state: "empty" } | { state: "invalid" } | { state: "ok"; value: number };

function readNumber(field: NumberField, text: string | undefined, unitIndex: number): Reading {
  const cleaned = (text ?? "").trim().replace(",", ".").replace("−", "-");
  if (!cleaned) return { state: "empty" };
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return { state: "invalid" };
  const value = toCanonical(field.quantity, unitIndex, Number(cleaned));
  // Converted limits are shown rounded, so allow for that rounding.
  const slack = unitIndex === 0 ? 0 : (field.max - field.min) * 0.005;
  if (value < field.min - slack || value > field.max + slack) return { state: "invalid" };
  return { state: "ok", value: Math.min(field.max, Math.max(field.min, value)) };
}

function display(value: number | string): string {
  return typeof value === "number" ? value.toLocaleString("en", { maximumFractionDigits: 3 }).replace("-", "−") : value;
}

function unitLabel(outcome: Outcome): string {
  if (!outcome.unit) return "";
  return outcome.unit === "points" && outcome.value === 1 ? "point" : outcome.unit;
}

function answerText(field: Field, answers: Answers): string | null {
  if (field.type === "heading") return null;
  if (field.type === "choice") {
    const index = answers.picked[field.id];
    return index === undefined ? null : `${field.label}: ${field.options[index].label}`;
  }
  const text = answers.typed[field.id]?.trim();
  if (!text) return null;
  const unit: Unit = QUANTITIES[field.quantity][answers.units[field.id] ?? 0];
  return `${field.label}: ${text}${unit.label ? ` ${unit.label}` : ""}`;
}

function BandTable({ calc, outcome }: { calc: Calc; outcome: Outcome | null }) {
  if (!calc.bands) return null;
  const current = typeof outcome?.value === "number" ? bandFor(outcome.value, calc.bands) : null;
  const whole = calc.fields.every((field) => field.type === "heading" || (field.type === "choice" && field.options.every((option) => Number.isInteger(option.value))));
  const range = (index: number): string => {
    const below = calc.bands[index - 1]?.upTo;
    const { upTo } = calc.bands[index];
    if (below === undefined) return `≤ ${upTo}`;
    if (!whole) return upTo === Infinity ? `> ${below}` : `≤ ${upTo}`;
    if (upTo === Infinity) return `≥ ${below + 1}`;
    return upTo === below + 1 ? String(upTo) : `${below + 1} to ${upTo}`;
  };
  return (
    <table className="mt-6 w-full text-sm">
      <caption className="meta pb-2 text-left">What the total means</caption>
      <tbody>
        {calc.bands.map((band, index) => (
          <tr key={band.upTo} aria-current={band === current || undefined} className={cn("border-t border-border align-top", band === current && "bg-muted font-semibold")}>
            <th scope="row" className="w-px py-2 pr-4 pl-2 text-left font-mono text-xs leading-5 whitespace-nowrap tabular-nums">
              {range(index).replace(/-/g, "−")}
            </th>
            <td className="py-2 pr-2">{band.verdict}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Calculator({ calc }: { calc: Calc }) {
  const [answers, setAnswers] = useState<Answers>(() => startingAnswers(calc));
  const [copied, setCopied] = useState(false);

  const { values, invalid } = useMemo(() => {
    const values: Values = {};
    const invalid = new Set<string>();
    for (const field of calc.fields) {
      if (field.type === "choice") {
        const index = answers.picked[field.id];
        if (index !== undefined) values[field.id] = field.options[index].value;
      } else if (field.type === "number") {
        const reading = readNumber(field, answers.typed[field.id], answers.units[field.id] ?? 0);
        if (reading.state === "ok") values[field.id] = reading.value;
        if (reading.state === "invalid") invalid.add(field.id);
      }
    }
    return { values, invalid };
  }, [answers, calc]);

  const shown = calc.fields.filter((field) => isVisible(field, values));
  const waiting = new Set(missing(calc, values));
  for (const field of shown) if (field.type !== "heading" && invalid.has(field.id)) waiting.add(field.id);
  const outcome = waiting.size === 0 ? evaluate(calc, values) : null;
  const showPoints = calc.kind === "score" || calc.kind === "questionnaire";
  const tone = TONES[outcome?.tone ?? "info"];

  const goToNext = () => {
    const [first] = waiting;
    const question = document.getElementById(`q-${first}`);
    question?.scrollIntoView({ block: "center" });
    question?.querySelector<HTMLElement>("input, select")?.focus({ preventScroll: true });
  };

  const copy = async () => {
    if (!outcome) return;
    const lines = [
      calc.name,
      ...shown.flatMap((field) => answerText(field, answers) ?? []),
      "",
      `Result: ${[display(outcome.value), unitLabel(outcome)].filter(Boolean).join(" ")}`,
      outcome.verdict,
      ...(outcome.detail ? [outcome.detail] : []),
      ...(outcome.rows ?? []).map(([label, value]) => `${label}: ${value}`),
      "",
      window.location.href,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      window.prompt("Copy the result", lines.join(" | "));
    }
  };

  const left = `${waiting.size} ${waiting.size === 1 ? "answer" : "answers"} to go`;

  return (
    <div>
      <header className="border-b border-border pb-8">
        <p className="meta">{[calc.category, ...(calc.alsoIn ?? [])].map(getCategoryLabel).join(" · ")}</p>
        <h1 className="mt-3 font-heading text-[length:var(--t-xl)] leading-[1.02] font-semibold tracking-[-0.035em] text-balance">{calc.name}</h1>
        <p className="mt-4 max-w-[62ch] text-lg text-muted-foreground">{calc.description}</p>
      </header>

      <div className="grid gap-x-14 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <form aria-label="Questions" onSubmit={(event) => event.preventDefault()} className="divide-y divide-border">
          {shown.map((field, position) => {
            if (field.type === "heading") {
              return (
                <div key={`${field.label}-${position}`} className="pt-9 pb-3">
                  <h2 className="font-heading text-xl font-semibold tracking-tight">{field.label}</h2>
                  {field.hint && <p className="mt-1 text-sm text-muted-foreground">{field.hint}</p>}
                </div>
              );
            }
            return field.type === "choice" ? (
              <ChoiceQuestion
                key={field.id}
                field={field}
                picked={answers.picked[field.id]}
                showPoints={showPoints}
                onPick={(index) => setAnswers((prev) => ({ ...prev, picked: { ...prev.picked, [field.id]: index } }))}
              />
            ) : (
              <NumberQuestion
                key={field.id}
                field={field}
                text={answers.typed[field.id] ?? ""}
                unitIndex={answers.units[field.id] ?? 0}
                invalid={invalid.has(field.id)}
                onText={(text) => setAnswers((prev) => ({ ...prev, typed: { ...prev.typed, [field.id]: text } }))}
                onUnit={(index) => setAnswers((prev) => ({ ...prev, units: { ...prev.units, [field.id]: index } }))}
              />
            );
          })}
        </form>

        <aside aria-label="Result" className="pt-8 lg:pt-5">
          <div className="lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
            <div id="result" className={cn("scroll-mt-24 rounded-[var(--radius)] border p-5", tone.panel)}>
              <div aria-live="polite" aria-atomic="true">
                {outcome ? (
                  <>
                    <p className={cn("font-heading leading-none font-semibold tracking-tight tabular-nums", String(outcome.value).length > 8 ? "text-3xl" : "text-5xl", tone.text)}>
                      {display(outcome.value)}
                      {outcome.unit && <span className="ml-2 font-sans text-base font-medium tracking-normal">{unitLabel(outcome)}</span>}
                    </p>
                    <p className="mt-3 text-lg leading-snug font-semibold">{outcome.verdict}</p>
                    {outcome.detail && <p className="mt-2 text-[0.9375rem] leading-relaxed">{outcome.detail}</p>}
                  </>
                ) : (
                  <p className="font-heading text-2xl leading-tight font-semibold tracking-tight">{left}</p>
                )}
              </div>
              {outcome?.rows && outcome.rows.length > 0 && (
                <dl className="mt-4 border-t border-border text-sm">
                  {outcome.rows.map(([label, value]) => (
                    <div key={label} className="flex items-baseline justify-between gap-4 border-b border-border py-2 last:border-b-0">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="text-right font-semibold tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <div className="mt-5 flex flex-wrap gap-2">
                {outcome ? (
                  <Button type="button" size="lg" onClick={copy}>
                    {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                    {copied ? "Copied" : "Copy result"}
                  </Button>
                ) : (
                  <Button type="button" size="lg" onClick={goToNext}>
                    Next question
                  </Button>
                )}
                <Button type="button" size="lg" variant="outline" onClick={() => setAnswers(startingAnswers(calc))}>
                  <RotateCcw aria-hidden />
                  Reset
                </Button>
              </div>
            </div>
            <BandTable calc={calc} outcome={outcome} />
          </div>
        </aside>
      </div>

      {/* On a phone the result is below the questions, so a bar keeps it in sight. */}
      <a
        href="#result"
        aria-hidden
        tabIndex={-1}
        className="sticky bottom-3 z-20 mt-6 flex min-h-12 items-center gap-3 rounded-[var(--radius)] border border-foreground bg-card px-4 py-2.5 shadow-[0_16px_32px_-16px_rgb(0_0_0/0.5)] lg:hidden"
      >
        <span className={cn("size-2.5 shrink-0 rounded-full", outcome ? tone.dot : "bg-border")} />
        {outcome ? (
          <>
            <span className="shrink-0 font-heading text-lg font-semibold tabular-nums">{display(outcome.value)}</span>
            <span className="line-clamp-2 min-w-0 text-sm leading-tight">{outcome.verdict}</span>
          </>
        ) : (
          <span className="text-sm">{left}</span>
        )}
      </a>
    </div>
  );
}
