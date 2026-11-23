"use client";

import { useMemo, useState } from "react";
import { Calculator, Check, Copy, Crosshair } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PillarId } from "../types";
import { OUTCOMES, PILLARS, resolveOutcomeId } from "../data";
import { buildReply, computeQuote, formatMoney, type QualityTier } from "../utils/quote";

const CURRENCIES = ["USD", "INR", "EUR", "GBP", "AUD", "CAD"];

interface Props {
  onShowOnMatrix: (pillars: PillarId[]) => void;
}

const num = (v: string) => (v.trim() === "" ? NaN : Number(v));

export function QuoteCalculator({ onShowOnMatrix }: Props) {
  const [hours, setHours] = useState("40");
  const [rate, setRate] = useState("50");
  const [currency, setCurrency] = useState("USD");
  const [deadline, setDeadline] = useState("5");
  const [perDay, setPerDay] = useState("6");
  const [quality, setQuality] = useState<QualityTier>("production");
  const [buffer, setBuffer] = useState(20);
  const [budget, setBudget] = useState("");
  const [client, setClient] = useState("");
  const [project, setProject] = useState("");
  const [copied, setCopied] = useState(false);

  const valid = [hours, rate, deadline, perDay].every((v) => Number.isFinite(num(v)) && num(v) > 0);
  const result = useMemo(
    () =>
      valid
        ? computeQuote({
            hours: num(hours),
            rate: num(rate),
            deadlineDays: num(deadline),
            hoursPerDay: num(perDay),
            quality,
            bufferPct: buffer,
            clientBudget: Number.isFinite(num(budget)) ? num(budget) : undefined,
          })
        : null,
    [valid, hours, rate, deadline, perDay, quality, buffer, budget]
  );
  const outcome = result ? OUTCOMES[resolveOutcomeId(result.pillars)] : null;
  const reply = result ? buildReply(result, currency, client, project) : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reply);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked: the text stays selectable in the box
    }
  };

  return (
    <section className="rounded-3xl border border-border/70 bg-card/70 p-5 sm:p-7 space-y-5">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold font-heading">
          <Calculator className="size-5 text-primary" /> Quote Reality Check
        </h2>
        <p className="text-sm text-muted-foreground">
          Put real numbers on a client request: fair price, rush premium, realistic timeline, and three honest offers you can send.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="q-hours">Work estimate (hours)</Label>
          <Input id="q-hours" type="number" min={1} inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="q-rate">Your hourly rate</Label>
          <div className="flex gap-2">
            <select
              aria-label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="h-9 rounded-md border bg-background px-2 text-sm"
            >
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <Input id="q-rate" type="number" min={1} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="q-deadline">Client deadline (working days)</Label>
          <Input id="q-deadline" type="number" min={1} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="q-perday">Your focused hours per day</Label>
          <Input id="q-perday" type="number" min={1} max={14} value={perDay} onChange={(e) => setPerDay(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="q-quality">Quality bar</Label>
          <select
            id="q-quality"
            value={quality}
            onChange={(e) => setQuality(e.target.value as QualityTier)}
            className="h-9 w-full rounded-md border bg-background px-2 text-sm"
          >
            <option value="prototype">Prototype / demo</option>
            <option value="production">Production-ready</option>
            <option value="premium">Premium (polish, docs, tests)</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="q-buffer">Unknowns buffer: {buffer}%</Label>
          <input
            id="q-buffer"
            type="range"
            min={0}
            max={60}
            step={5}
            value={buffer}
            onChange={(e) => setBuffer(Number(e.target.value))}
            className="w-full accent-primary"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="q-budget">Client&apos;s budget (optional)</Label>
          <Input id="q-budget" type="number" min={0} placeholder="e.g. 1000" value={budget} onChange={(e) => setBudget(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="q-client">Client name (for the reply)</Label>
          <Input id="q-client" value={client} maxLength={60} onChange={(e) => setClient(e.target.value)} placeholder="optional" />
        </div>
      </div>

      {!result ? (
        <p className="text-sm text-amber-600">Fill in hours, rate, deadline and hours per day with numbers above zero.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {[
                ["Real effort", `${Math.round(result.effectiveHours)} h`],
                ["Realistic timeline", `${result.realisticDays} days`],
                ["Calm price", formatMoney(result.calmPrice, currency)],
                [
                  result.rushFactor > 1 ? "With rush premium" : "Deadline fit",
                  result.rushFactor > 1 ? formatMoney(result.fairPrice, currency) : "Comfortable",
                ],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-muted/50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{k}</p>
                  <p className="text-lg font-bold">{v}</p>
                </div>
              ))}
            </div>
            {result.overload > 1 && (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                The deadline needs {Math.round(result.overload * 100)}% of your available hours.
              </p>
            )}
            {result.budgetGapPct !== null && result.budgetGapPct > 0 && (
              <p className="text-xs text-amber-700 dark:text-amber-300">The budget is {result.budgetGapPct}% below a sustainable price.</p>
            )}
            {outcome && (
              <div className="rounded-2xl border p-3 space-y-2">
                <p className="text-xs text-muted-foreground">
                  This request is{" "}
                  <strong className="text-foreground">
                    {result.pillars.length ? result.pillars.map((p) => PILLARS[p].label).join(" + ") : "unconstrained"}
                  </strong>{" "}
                  on the matrix:
                </p>
                <p className="font-bold">{outcome.title}</p>
                <Button size="sm" variant="outline" onClick={() => onShowOnMatrix(result.pillars)}>
                  <Crosshair className="size-4 mr-1" /> Show on matrix
                </Button>
              </div>
            )}
          </div>

          <div className="lg:col-span-3 space-y-3">
            <ol className="space-y-2">
              {result.options.map((o, i) => (
                <li key={o.id} className="rounded-2xl border p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold">
                      {i + 1}. {o.title}
                    </p>
                    <p className="font-mono font-bold">{formatMoney(o.price, currency)}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {o.days} working day{o.days === 1 ? "" : "s"}
                    {o.scopePct < 100 ? ` · about ${o.scopePct}% of scope` : " · full scope"} · {o.note}
                  </p>
                </li>
              ))}
            </ol>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="q-project" className="text-xs">
                  Reply to client
                </Label>
                <Input
                  id="q-project"
                  value={project}
                  maxLength={80}
                  onChange={(e) => setProject(e.target.value)}
                  placeholder="Project name (optional)"
                  className="h-8 max-w-56 text-xs"
                />
              </div>
              <textarea
                readOnly
                value={reply}
                rows={9}
                aria-label="Reply to client"
                className="w-full rounded-xl border bg-background p-3 text-xs leading-relaxed"
              />
              <Button size="sm" onClick={copy}>
                {copied ? <Check className="size-4 mr-1" /> : <Copy className="size-4 mr-1" />}
                {copied ? "Copied" : "Copy reply"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
