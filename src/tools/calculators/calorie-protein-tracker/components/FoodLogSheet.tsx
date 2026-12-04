"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Globe,
  Loader2,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { searchOnlineFoods, type OnlineFoodResult } from "@/services/food-search.service";
import {
  getDefaultMealSlotByHour,
} from "../engine";
import {
  scaleFoodPer100g,
  searchLocalFoodDatabase,
  type LocalFoodEntry,
} from "../food-database";
import type {
  DietaryPreference,
  FoodEntry,
  MealSlot,
  QuickFoodItem,
} from "../types";

interface FoodLogSheetProps {
  diet: DietaryPreference;
  quickFoods: QuickFoodItem[];
  onLogFood: (entry: Omit<FoodEntry, "id" | "createdAt">) => void;
  onSaveQuickFood: (item: Omit<QuickFoodItem, "id">) => void;
  onNotify: (msg: string) => void;
}

type SelectedItem = {
  name: string;
  servingLabel: string;
  servingGrams: number;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  suggestedMeal?: MealSlot;
  sourceLabel: string;
};

const MEAL_OPTIONS: { id: MealSlot; label: string }[] = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snack" },
];

export function FoodLogSheet({
  diet,
  quickFoods,
  onLogFood,
  onSaveQuickFood,
  onNotify,
}: FoodLogSheetProps) {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [matchDietOnly, setMatchDietOnly] = useState(true);

  const [selected, setSelected] = useState<SelectedItem | null>(null);
  const [grams, setGrams] = useState<number>(100);
  const [meal, setMeal] = useState<MealSlot>(() => getDefaultMealSlotByHour());
  const [pinToStaples, setPinToStaples] = useState(false);

  // Online Open Food Facts lookup
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineError, setOnlineError] = useState("");
  const [onlineResults, setOnlineResults] = useState<OnlineFoodResult[]>([]);

  // Quick custom manual entry mode
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customKcal, setCustomKcal] = useState("");
  const [customProt, setCustomProt] = useState("");
  const [customCarbs, setCustomCarbs] = useState("");
  const [customFat, setCustomFat] = useState("");
  const [customPin, setCustomPin] = useState(false);

  const localResults = useMemo(
    () => searchLocalFoodDatabase(query, matchDietOnly ? diet : undefined, 10),
    [query, matchDietOnly, diet],
  );

  const quickStaples = useMemo(
    () =>
      quickFoods
        .filter((q) => !q.diets || q.diets.includes(diet))
        .slice(0, 6),
    [quickFoods, diet],
  );

  const pickLocalFood = (item: LocalFoodEntry) => {
    setSelected({
      name: item.name,
      servingLabel: item.servingLabel,
      servingGrams: item.servingGrams,
      kcalPer100g: item.kcalPer100g,
      proteinPer100g: item.proteinPer100g,
      carbsPer100g: item.carbsPer100g,
      fatPer100g: item.fatPer100g,
      suggestedMeal: item.suggestedMeal,
      sourceLabel: "Offline DB",
    });
    setGrams(item.servingGrams);
    setMeal(item.suggestedMeal ?? getDefaultMealSlotByHour());
    setPinToStaples(false);
    setSearchOpen(false);
  };

  const pickOnlineFood = (item: OnlineFoodResult) => {
    const baseGrams = item.servingGrams ?? 100;
    setSelected({
      name: item.brand ? `${item.name} (${item.brand})` : item.name,
      servingLabel: item.servingLabel ? `${item.servingLabel}` : "100g",
      servingGrams: baseGrams,
      kcalPer100g: item.kcalPer100g,
      proteinPer100g: item.proteinPer100g,
      carbsPer100g: item.carbsPer100g,
      fatPer100g: item.fatPer100g,
      sourceLabel: "Open Food Facts",
    });
    setGrams(baseGrams);
    setPinToStaples(true); // Default to saving online foods offline for next time
    setSearchOpen(false);
  };

  const handleOnlineSearch = async () => {
    if (query.trim().length < 2) {
      setOnlineError("Type a product name or barcode first.");
      return;
    }
    setOnlineLoading(true);
    setOnlineError("");
    const res = await searchOnlineFoods(query);
    setOnlineLoading(false);
    if (!res.ok) {
      setOnlineError(res.error.userMessage);
      return;
    }
    setOnlineResults(res.data);
    if (res.data.length === 0) {
      setOnlineError("No packaged products found online. Try another term or + Custom.");
    }
  };

  const scaled = useMemo(() => {
    if (!selected) return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    return scaleFoodPer100g(selected, grams);
  }, [selected, grams]);

  const handleConfirmSelected = () => {
    if (!selected) return;
    const portionNote =
      grams === selected.servingGrams
        ? `${selected.name} (${selected.servingLabel})`
        : `${selected.name} (${grams}g)`;

    onLogFood({
      name: portionNote,
      meal,
      calories: scaled.calories,
      protein: scaled.protein,
      carbs: scaled.carbs,
      fat: scaled.fat,
    });

    if (pinToStaples) {
      onSaveQuickFood({
        name: selected.name,
        servingLabel: grams === selected.servingGrams ? selected.servingLabel : `${grams}g`,
        meal,
        calories: scaled.calories,
        protein: scaled.protein,
        carbs: scaled.carbs,
        fat: scaled.fat,
        diets: [diet],
      });
    }

    onNotify(`Added ${portionNote} (+${scaled.calories} kcal · +${scaled.protein}g P).`);
    setSelected(null);
    setQuery("");
    setOnlineResults([]);
  };

  const handleLogCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const kcal = Number(customKcal);
    const prot = Number(customProt) || 0;
    if (!Number.isFinite(kcal) || kcal <= 0) return;

    const cleanName = customName.trim() || "Custom Food";
    const carbs = customCarbs !== "" ? Number(customCarbs) : undefined;
    const fat = customFat !== "" ? Number(customFat) : undefined;

    onLogFood({
      name: cleanName,
      meal,
      calories: Math.round(kcal),
      protein: Number(prot.toFixed(1)),
      carbs,
      fat,
    });

    if (customPin) {
      onSaveQuickFood({
        name: cleanName,
        servingLabel: "1 serving",
        meal,
        calories: Math.round(kcal),
        protein: Number(prot.toFixed(1)),
        carbs,
        fat,
        diets: [diet],
      });
    }

    onNotify(`Logged "${cleanName}" (+${Math.round(kcal)} kcal · +${prot.toFixed(0)}g P).`);
    setCustomName("");
    setCustomKcal("");
    setCustomProt("");
    setCustomCarbs("");
    setCustomFat("");
    setCustomPin(false);
    setCustomOpen(false);
  };

  return (
    <div className="space-y-3 min-w-0 w-full">
      {/* Primary Search + Custom Bar */}
      <div className="flex gap-2 min-w-0">
        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search food, Indian dish, or barcode..."
            value={query}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
              setOnlineError("");
            }}
            className="h-11 pl-9 pr-8 text-sm bg-card"
            aria-label="Search foods"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setOnlineResults([]);
                setOnlineError("");
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
              aria-label="Clear food search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <Button
          type="button"
          variant={customOpen ? "secondary" : "outline"}
          className="h-11 px-3.5 text-xs font-semibold shrink-0"
          onClick={() => {
            setCustomOpen((v) => !v);
            setSearchOpen(false);
            setSelected(null);
          }}
        >
          <Plus className="mr-1 h-4 w-4" /> Custom
        </Button>
      </div>

      {/* 1-Tap Quick Staples (visible when search & drawers are closed) */}
      {!searchOpen && !selected && !customOpen && quickStaples.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {quickStaples.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                onLogFood({
                  name: q.name,
                  meal: getDefaultMealSlotByHour(),
                  calories: q.calories,
                  protein: q.protein,
                  carbs: q.carbs,
                  fat: q.fat,
                });
                onNotify(`Added ${q.name} (+${q.calories} kcal · +${q.protein}g P).`);
              }}
              className="max-w-full rounded-full border border-border bg-card px-2.5 py-1 text-xs hover:border-foreground transition-colors truncate"
            >
              <span className="font-medium">+ {q.name.split(" (")[0]}</span>
              <span className="meta ml-1">
                {q.calories} · {q.protein}gP
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Search Results Drawer */}
      {searchOpen && !selected && (
        <div className="rounded-[var(--radius)] border border-border bg-card shadow-md overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2 bg-muted/40">
            <span className="meta">
              {localResults.length} offline match{localResults.length === 1 ? "" : "es"}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMatchDietOnly((v) => !v)}
                className="text-[11px] font-medium text-muted-foreground hover:text-foreground underline underline-offset-2"
              >
                {matchDietOnly ? "My diet only" : "All diets"}
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-xs text-muted-foreground hover:text-foreground p-1"
                aria-label="Close search results"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <ul className="max-h-64 divide-y divide-border overflow-y-auto">
            {localResults.map((item) => {
              const s = scaleFoodPer100g(item, item.servingGrams);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => pickLocalFood(item)}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-muted/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.name}</p>
                      <p className="meta truncate">
                        {item.servingLabel} · {item.category}
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums shrink-0">
                      <p className="font-semibold">{s.calories} kcal</p>
                      <p className="text-emerald-700 dark:text-emerald-400">{s.protein}g P</p>
                    </div>
                  </button>
                </li>
              );
            })}

            {onlineResults.map((item) => {
              const g = item.servingGrams ?? 100;
              const s = scaleFoodPer100g(item, g);
              return (
                <li key={`off-${item.code}`} className="bg-muted/20">
                  <button
                    type="button"
                    onClick={() => pickOnlineFood(item)}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-muted/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {item.name}
                        {item.brand ? <span className="text-muted-foreground"> · {item.brand}</span> : null}
                      </p>
                      <p className="meta truncate">
                        Online · {item.servingLabel ?? "100g"} ({g}g)
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums shrink-0">
                      <p className="font-semibold">{s.calories} kcal</p>
                      <p className="text-emerald-700 dark:text-emerald-400">{s.protein}g P</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Online Search Trigger (Open Food Facts) */}
          <div className="border-t border-border p-3 bg-background flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">
                Packaged brand or barcode? Search Open Food Facts:
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={handleOnlineSearch}
                disabled={onlineLoading || query.trim().length < 2}
              >
                {onlineLoading ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Searching...
                  </>
                ) : (
                  <>
                    <Globe className="mr-1.5 h-3.5 w-3.5" /> Search Online
                  </>
                )}
              </Button>
            </div>
            {onlineError && <p className="text-xs text-signal">{onlineError}</p>}
          </div>
        </div>
      )}

      {/* Portion Scaler Card (after selecting a food) */}
      {selected && (
        <div className="rounded-[var(--radius)] border-2 border-primary bg-card p-4 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="meta uppercase">{selected.sourceLabel}</span>
              <h3 className="font-heading text-base font-semibold leading-snug">{selected.name}</h3>
              <p className="meta mt-0.5">Default: {selected.servingLabel}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-muted-foreground hover:text-foreground p-1"
              aria-label="Cancel selected food"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Portion Multiplier + Exact Grams */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[0.5, 1, 1.5, 2].map((mult) => {
                  const targetG = Math.round(selected.servingGrams * mult);
                  return (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => setGrams(targetG)}
                      className={`h-9 rounded-[var(--radius)] border px-2.5 font-mono text-xs font-medium ${
                        grams === targetG
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background"
                      }`}
                    >
                      {mult}×
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={2500}
                  value={grams}
                  onChange={(e) => setGrams(Math.max(1, Number(e.target.value) || 0))}
                  className="h-9 w-20 text-right font-mono text-sm tabular-nums"
                  aria-label="Portion in grams"
                />
                <span className="meta">g / ml</span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 rounded-[var(--radius)] bg-muted/50 p-2.5 text-center font-mono text-xs tabular-nums">
              <div>
                <span className="text-[10px] text-muted-foreground block">Calories</span>
                <strong className="text-sm">{scaled.calories}</strong>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">Protein</span>
                <strong className="text-sm text-emerald-700 dark:text-emerald-400">{scaled.protein}g</strong>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">Carbs</span>
                <strong className="text-sm">{scaled.carbs}g</strong>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">Fat</span>
                <strong className="text-sm">{scaled.fat}g</strong>
              </div>
            </div>
          </div>

          {/* Meal Slot */}
          <div className="grid grid-cols-4 gap-1.5">
            {MEAL_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMeal(m.id)}
                className={`h-9 rounded-[var(--radius)] border text-xs font-medium ${
                  meal === m.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={pinToStaples}
                onChange={(e) => setPinToStaples(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Save to 1-tap staples
            </label>
            <Button type="button" className="h-11 flex-1 sm:flex-none px-5" onClick={handleConfirmSelected}>
              <Check className="mr-1.5 h-4 w-4" /> Add +{scaled.calories} kcal
            </Button>
          </div>
        </div>
      )}

      {/* Compact Custom Manual Entry */}
      {customOpen && (
        <form
          onSubmit={handleLogCustom}
          className="rounded-[var(--radius)] border border-border bg-card p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-sm font-semibold flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-signal" /> Quick Custom Entry
            </h3>
            <button
              type="button"
              onClick={() => setCustomOpen(false)}
              className="text-muted-foreground hover:text-foreground p-1"
              aria-label="Close custom entry"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {MEAL_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMeal(m.id)}
                className={`h-8 rounded-[var(--radius)] border text-xs font-medium ${
                  meal === m.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-12 sm:col-span-6 space-y-1">
              <Label htmlFor="cf-name" className="text-[11px] text-muted-foreground">
                Meal / Food Name
              </Label>
              <Input
                id="cf-name"
                placeholder="e.g., Home Thali, Shake"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="h-10 text-sm"
              />
            </div>
            <div className="col-span-6 sm:col-span-3 space-y-1">
              <Label htmlFor="cf-kcal" className="text-[11px] text-muted-foreground">
                Calories *
              </Label>
              <Input
                id="cf-kcal"
                type="number"
                inputMode="numeric"
                min={1}
                placeholder="450"
                value={customKcal}
                onChange={(e) => setCustomKcal(e.target.value)}
                className="h-10 font-mono text-sm tabular-nums"
                required
              />
            </div>
            <div className="col-span-6 sm:col-span-3 space-y-1">
              <Label htmlFor="cf-prot" className="text-[11px] text-muted-foreground">
                Protein (g)
              </Label>
              <Input
                id="cf-prot"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.5"
                placeholder="25"
                value={customProt}
                onChange={(e) => setCustomProt(e.target.value)}
                className="h-10 font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="Carbs g (opt.)"
              value={customCarbs}
              onChange={(e) => setCustomCarbs(e.target.value)}
              className="h-9 font-mono text-xs"
            />
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="Fat g (opt.)"
              value={customFat}
              onChange={(e) => setCustomFat(e.target.value)}
              className="h-9 font-mono text-xs"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={customPin}
                onChange={(e) => setCustomPin(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Save to 1-tap staples
            </label>
            <Button type="submit" className="h-10 px-5">
              Log Entry
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
