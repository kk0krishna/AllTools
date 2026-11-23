import type { PillarId } from "../types";

export type QualityTier = "prototype" | "production" | "premium";

export interface QuoteInput {
  hours: number; // your honest estimate of hands-on work
  rate: number; // per hour
  deadlineDays: number; // working days the client allows
  hoursPerDay: number; // focused hours you can give this project per day
  quality: QualityTier;
  bufferPct: number; // contingency for unknowns, e.g. 20
  clientBudget?: number; // what the client offered (optional)
}

export interface QuoteOption {
  id: "full" | "budget-scope" | "budget-time";
  title: string;
  price: number;
  days: number;
  scopePct: number;
  note: string;
}

export interface QuoteResult {
  effectiveHours: number;
  realisticDays: number;
  overload: number; // effective hours ÷ hours available before the deadline
  rushFactor: number;
  fairPrice: number; // full scope by the deadline (incl. rush premium)
  calmPrice: number; // full scope at a sustainable pace (no rush)
  budgetGapPct: number | null; // how far below the calm price the client budget is
  pillars: PillarId[]; // where this request lands on the matrix
  options: QuoteOption[];
}

/** Testing, polish and handover grow with the quality bar. */
export const QUALITY_FACTOR: Record<QualityTier, number> = { prototype: 0.75, production: 1, premium: 1.35 };

const round = (n: number, step = 1) => Math.round(n / step) * step;

export function computeQuote(input: QuoteInput): QuoteResult {
  const hours = Math.max(0.5, input.hours);
  const rate = Math.max(0, input.rate);
  const perDay = Math.min(14, Math.max(1, input.hoursPerDay));
  const deadline = Math.max(1, input.deadlineDays);

  const effectiveHours = hours * QUALITY_FACTOR[input.quality] * (1 + Math.max(0, input.bufferPct) / 100);
  const realisticDays = Math.ceil(effectiveHours / perDay);
  const overload = effectiveHours / (deadline * perDay);
  // Rush premium: +25% once the deadline needs overtime, growing to +75% at 3x overload
  const rushFactor = overload <= 1 ? 1 : Math.min(1.75, 1.25 + 0.25 * (overload - 1));
  const calmPrice = effectiveHours * rate;
  const fairPrice = calmPrice * rushFactor;

  const budget = input.clientBudget && input.clientBudget > 0 ? input.clientBudget : undefined;
  const budgetGapPct = budget !== undefined && calmPrice > 0 ? Math.max(0, Math.round((1 - budget / calmPrice) * 100)) : null;

  const pillars: PillarId[] = [];
  if (overload > 1) pillars.push("fast");
  if (budget !== undefined && budget <= 0.05 * calmPrice) pillars.push("free");
  else if (budget !== undefined && budget < 0.85 * calmPrice) pillars.push("cheap");
  if (input.quality !== "prototype") pillars.push("quality");

  const options: QuoteOption[] = [
    {
      id: "full",
      title: overload > 1 ? "Full scope by your deadline" : "Full scope, on time",
      price: round(fairPrice, 5),
      days: Math.min(deadline, realisticDays),
      scopePct: 100,
      note: overload > 1 ? `Includes a ${Math.round((rushFactor - 1) * 100)}% rush premium for overtime.` : "Fits the deadline at a normal pace.",
    },
  ];
  if (budget !== undefined && budget < calmPrice) {
    const affordableHours = rate > 0 ? budget / rate : 0;
    options.push({
      id: "budget-scope",
      title: "Fit the budget by trimming scope",
      price: round(budget, 5),
      days: Math.max(1, Math.min(deadline, Math.ceil(affordableHours / perDay))),
      scopePct: Math.max(0, Math.min(100, Math.round((affordableHours / effectiveHours) * 100))),
      note: "Deliver the most important features first; the rest becomes phase 2.",
    });
  }
  if (overload > 1) {
    options.push({
      id: "budget-time",
      title: "Same quality, realistic timeline",
      price: round(calmPrice, 5),
      days: realisticDays,
      scopePct: 100,
      note: `No rush premium if the deadline moves to ${realisticDays} working days.`,
    });
  }

  return { effectiveHours, realisticDays, overload, rushFactor, fairPrice, calmPrice, budgetGapPct, pillars, options };
}

export function formatMoney(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${currency} ${Math.round(n)}`;
  }
}

/** A polite, numbers-first reply the freelancer can paste to the client. */
export function buildReply(r: QuoteResult, currency: string, clientName: string, project: string): string {
  const who = clientName.trim() ? `Hi ${clientName.trim()},` : "Hi,";
  const what = project.trim() || "the project";
  const lines = [
    who,
    "",
    `Thanks for the details on ${what}. To give you a clear picture, here are the options I can commit to:`,
    "",
    ...r.options.map(
      (o, i) =>
        `${i + 1}. ${o.title}: ${formatMoney(o.price, currency)}, ${o.days} working day${o.days === 1 ? "" : "s"}` +
        (o.scopePct < 100 ? `, about ${o.scopePct}% of the scope` : "") +
        `. ${o.note}`
    ),
    "",
    "Each option keeps the work tested and maintainable. Happy to walk through which features matter most if you'd like to adjust.",
    "",
    "Best regards",
  ];
  return lines.join("\n");
}
