"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import type { ChoiceField, NumberField } from "./types";
import { fromCanonical, QUANTITIES, type Unit } from "./units";

/** Past this many answers a menu is quicker than a list. */
const MENU_FROM = 13;
/** Short answers sit side by side, long ones stack. */
const INLINE_LABEL = 12;

const fieldClass =
  "h-11 w-full min-w-0 rounded-[var(--radius)] border border-input bg-card px-3 text-base tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-alarm";

function Hint({ id, children }: { id: string; children?: string }) {
  return children ? (
    <span id={id} className="mt-1 block text-sm leading-snug font-normal text-muted-foreground">
      {children}
    </span>
  ) : null;
}

function signed(points: number): string {
  return points > 0 ? `+${points}` : String(points).replace("-", "−");
}

interface ChoiceProps {
  field: ChoiceField;
  picked: number | undefined;
  showPoints: boolean;
  onPick: (index: number | undefined) => void;
}

export function ChoiceQuestion({ field, picked, showPoints, onPick }: ChoiceProps) {
  const name = useId();
  const hintId = `${name}-hint`;
  const inline = field.options.length <= 3 && field.options.every((option) => option.label.length <= INLINE_LABEL);

  if (field.options.length >= MENU_FROM) {
    return (
      <div id={`q-${field.id}`} className="scroll-mt-24 py-5">
        <label htmlFor={name} className="font-medium">
          {field.label}
        </label>
        <Hint id={hintId}>{field.hint}</Hint>
        <select
          id={name}
          aria-describedby={field.hint ? hintId : undefined}
          value={picked ?? ""}
          onChange={(event) => onPick(event.target.value === "" ? undefined : Number(event.target.value))}
          className={cn(fieldClass, "mt-3")}
        >
          <option value="">Choose one</option>
          {field.options.map((option, index) => (
            <option key={option.label} value={index}>
              {option.label}
              {showPoints ? ` (${signed(option.value)})` : ""}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <fieldset
      id={`q-${field.id}`}
      aria-describedby={field.hint ? hintId : undefined}
      className={cn("scroll-mt-24 py-5", inline && "sm:flex sm:items-start sm:justify-between sm:gap-8")}
    >
      {/* A legend ignores flex, so the visible text is a span that a float takes out of the border slot. */}
      <legend className={cn("float-left w-full font-medium", inline && "sm:w-auto sm:flex-1")}>
        {field.label}
        {field.optional && <span className="meta ml-2">Optional</span>}
        <Hint id={hintId}>{field.hint}</Hint>
      </legend>
      <div className={cn("clear-both grid gap-2 pt-3", inline && "grid-flow-col auto-cols-fr sm:clear-none sm:shrink-0 sm:pt-0")}>
        {field.options.map((option, index) => (
          <label
            key={option.label}
            className={cn(
              "flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-[var(--radius)] border border-border bg-card px-4 py-2.5 text-[0.9375rem] leading-snug transition-colors select-none hover:border-foreground",
              "has-checked:border-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:ring-3 has-focus-visible:ring-ring/40",
              inline && "justify-center sm:min-w-20",
            )}
          >
            <input
              type="radio"
              name={name}
              checked={picked === index}
              onChange={() => onPick(index)}
              onClick={() => field.optional && picked === index && onPick(undefined)}
              className="sr-only"
            />
            <span>{option.label}</span>
            {showPoints && <span className="font-mono text-xs tabular-nums opacity-70">{signed(option.value)}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function tidy(value: number): string {
  return String(Number(value.toPrecision(3)));
}

export function rangeText(field: NumberField, unitIndex: number): string {
  const { label }: Unit = QUANTITIES[field.quantity][unitIndex] ?? QUANTITIES[field.quantity][0];
  return `${tidy(fromCanonical(field.quantity, unitIndex, field.min))} to ${tidy(fromCanonical(field.quantity, unitIndex, field.max))}${label ? ` ${label}` : ""}`;
}

interface NumberProps {
  field: NumberField;
  text: string;
  unitIndex: number;
  invalid: boolean;
  onText: (text: string) => void;
  onUnit: (index: number) => void;
}

export function NumberQuestion({ field, text, unitIndex, invalid, onText, onUnit }: NumberProps) {
  const id = useId();
  const units: readonly Unit[] = QUANTITIES[field.quantity];
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div id={`q-${field.id}`} className="scroll-mt-24 py-5 sm:flex sm:items-start sm:justify-between sm:gap-8">
      <label htmlFor={id} className="block font-medium sm:flex-1">
        {field.label}
        {field.optional && <span className="meta ml-2">Optional</span>}
        <Hint id={hintId}>{field.hint}</Hint>
      </label>
      <div className="mt-3 sm:mt-0 sm:w-60 sm:shrink-0">
        <div className="flex items-center gap-2">
          <input
            id={id}
            type="text"
            inputMode={field.min < 0 ? "text" : "decimal"}
            autoComplete="off"
            value={text}
            aria-invalid={invalid}
            aria-describedby={[field.hint && hintId, invalid && errorId].filter(Boolean).join(" ") || undefined}
            onChange={(event) => onText(event.target.value)}
            className={fieldClass}
          />
          {units.length > 1 ? (
            <select
              aria-label={`Unit for ${field.label}`}
              value={unitIndex}
              onChange={(event) => onUnit(Number(event.target.value))}
              className={cn(fieldClass, "w-auto shrink-0 px-2 text-sm")}
            >
              {units.map((unit, index) => (
                <option key={unit.label} value={index}>
                  {unit.label}
                </option>
              ))}
            </select>
          ) : (
            units[0].label && <span className="shrink-0 text-sm text-muted-foreground">{units[0].label}</span>
          )}
        </div>
        {invalid && (
          <p id={errorId} role="alert" className="mt-1.5 text-sm text-alarm">
            Enter {rangeText(field, unitIndex)}
            {units.length > 1 && ". Check the unit"}
          </p>
        )}
      </div>
    </div>
  );
}
