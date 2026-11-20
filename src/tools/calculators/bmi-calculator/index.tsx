"use client";

import { useMemo, useState } from "react";
import { ToolComponentProps } from "@/tools/registry";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Activity, Info, Ruler, Scale } from "lucide-react";

type UnitSystem = "metric" | "imperial";

interface BmiTone {
  text: string;
  ring: string;
}

interface BMIResult {
  bmi: number;
  category: string;
  tone: BmiTone;
  progressPercent: number;
  ibw: number | null;
  healthyRange: string;
}

interface BmiInputs {
  weight: string;
  height: string;
  weightUnit: "kg" | "lbs";
  heightUnit: "cm" | "in";
  gender: "male" | "female";
}

// WHO classes. Underweight keeps blue; the rest use the clinical status tokens.
const UNDERWEIGHT: BmiTone = { text: "text-blue-700 dark:text-blue-400", ring: "border-blue-700 dark:border-blue-400" };
const NORMAL: BmiTone = { text: "text-ok", ring: "border-ok" };
const OVERWEIGHT: BmiTone = { text: "text-caution", ring: "border-caution" };
const OBESE: BmiTone = { text: "text-elevated", ring: "border-elevated" };
const OBESE_III: BmiTone = { text: "text-alarm", ring: "border-alarm" };

// The visual scale runs from BMI 15 to 45; segments sit at the WHO cut-offs.
const SCALE_MIN = 15;
const SCALE_MAX = 45;
const scalePercent = (value: number) => ((value - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100;
const SCALE_SEGMENTS = [
  { from: 15, to: 18.5, className: "bg-blue-700 dark:bg-blue-400" },
  { from: 18.5, to: 25, className: "bg-ok" },
  { from: 25, to: 30, className: "bg-caution" },
  { from: 30, to: 40, className: "bg-elevated" },
  { from: 40, to: 45, className: "bg-alarm" },
];
const SCALE_TICKS = [15, 18.5, 25, 30, 40];

function computeBmi({ weight, height, weightUnit, heightUnit, gender }: BmiInputs): BMIResult | null {
    let weightKgCalc = 0; // in kg
    let heightCmCalc = 0; // in cm
    let heightInchesTotal = 0;

    if (weightUnit === "kg") {
      weightKgCalc = parseFloat(weight);
    } else {
      weightKgCalc = parseFloat(weight) * 0.453592;
    }

    if (heightUnit === "cm") {
      heightCmCalc = parseFloat(height);
      heightInchesTotal = heightCmCalc / 2.54;
    } else {
      heightInchesTotal = parseFloat(height);
      heightCmCalc = heightInchesTotal * 2.54;
    }

    if (!weightKgCalc || !heightCmCalc || heightCmCalc <= 0 || weightKgCalc <= 0) {
      return null;
    }

    const heightM = heightCmCalc / 100;
    const bmi = weightKgCalc / (heightM * heightM);
    
    // Determine category (WHO Guidelines)
    let category = "";
    let tone: BmiTone;
    if (bmi < 18.5) {
      category = "Underweight";
      tone = UNDERWEIGHT;
    } else if (bmi < 25) {
      category = "Normal Weight";
      tone = NORMAL;
    } else if (bmi < 30) {
      category = "Overweight";
      tone = OVERWEIGHT;
    } else if (bmi < 35) {
      category = "Obese (Class I)";
      tone = OBESE;
    } else if (bmi < 40) {
      category = "Obese (Class II)";
      tone = OBESE;
    } else {
      category = "Obese (Class III)";
      tone = OBESE_III;
    }

    // Clamp BMI for the visual progress bar (between 15 and 45)
    const clampedBmi = Math.max(15, Math.min(bmi, 45));
    const progressPercent = ((clampedBmi - 15) / (45 - 15)) * 100;

    // Devine Formula for Ideal Body Weight (IBW)
    let ibw = null;
    if (heightInchesTotal > 60) {
      const inchesOver5Ft = heightInchesTotal - 60;
      ibw = gender === "male" 
        ? 50.0 + (2.3 * inchesOver5Ft)
        : 45.5 + (2.3 * inchesOver5Ft);
    } else {
      ibw = gender === "male" ? 50.0 : 45.5; 
    }

    // Healthy Range (18.5 - 24.9 BMI)
    const minHealthyWeight = 18.5 * (heightM * heightM);
    const maxHealthyWeight = 24.9 * (heightM * heightM);
    
    const healthyRangeStr = weightUnit === "kg" 
      ? `${minHealthyWeight.toFixed(1)} - ${maxHealthyWeight.toFixed(1)} kg`
      : `${(minHealthyWeight * 2.20462).toFixed(1)} - ${(maxHealthyWeight * 2.20462).toFixed(1)} lbs`;

    return {
      bmi: Number(bmi.toFixed(1)),
      category,
      tone,
      progressPercent,
      ibw: ibw ? Number(ibw.toFixed(1)) : null,
      healthyRange: healthyRangeStr
    };
}

export function BmiCalculator({ metadata }: ToolComponentProps) {
  const [heightUnit, setHeightUnit] = useState<"cm" | "in">("cm");
  const [weightUnit, setWeightUnit] = useState<"kg" | "lbs">("kg");
  const [gender, setGender] = useState<"male" | "female">("male");

  // State
  const [weight, setWeight] = useState("70");
  const [height, setHeight] = useState("170");

  // Derived from the inputs on every render; nothing to synchronise.
  const result = useMemo(
    () => computeBmi({ weight, height, weightUnit, heightUnit, gender }),
    [weight, height, weightUnit, heightUnit, gender]
  );

  const formatWeight = (kg: number) => {
    if (weightUnit === "kg") return `${kg} kg`;
    return `${(kg * 2.20462).toFixed(1)} lbs`;
  };

  // Convert total inches back to ft/in for display
  const getFtInDisplay = () => {
    const totalInches = parseFloat(height) || 0;
    const ft = Math.floor(totalInches / 12);
    const inches = Math.round(totalInches % 12);
    return `${ft}' ${inches}"`;
  };

  return (
    <div className="grid md:grid-cols-12 gap-8 items-start">
      <Card className="md:col-span-5 h-fit border-border">
        <CardHeader className="pb-4 border-b bg-muted/20">
          <CardTitle className="flex items-center gap-2 text-xl">
            <Activity className="w-5 h-5 text-primary" />
            Measurements
          </CardTitle>
          <CardDescription>Adjust sliders or type exactly.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          
          {/* Biological Sex Control */}
          <div className="w-full sm:w-1/2 md:w-1/3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 block">Biological Sex</Label>
            <div className="flex p-1 bg-muted rounded-lg border border-border/50">
              <button
                onClick={() => setGender("male")}
                className={`flex-1 py-1.5 text-sm font-medium rounded-lg transition-all ${
                  gender === "male" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Male ♂
              </button>
              <button
                onClick={() => setGender("female")}
                className={`flex-1 py-1.5 text-sm font-medium rounded-lg transition-all ${
                  gender === "female" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Female ♀
              </button>
            </div>
          </div>

          <div className="space-y-8 pt-4">
            {/* Height Slider */}
            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <Label className="flex items-center gap-2 text-base">
                  <Ruler className="w-4 h-4 text-primary" />
                  Height
                </Label>
                <div className="flex items-center gap-2">
                  <Input 
                    type="number" 
                    value={height} 
                    onChange={(e) => setHeight(e.target.value)} 
                    className="w-20 h-9 text-right font-semibold rounded-r-none border-r-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                  />
                  <select
                    value={heightUnit}
                    onChange={(e) => {
                      const newUnit = e.target.value as "cm" | "in";
                      if (newUnit !== heightUnit) {
                        setHeightUnit(newUnit);
                        const val = newUnit === "cm" 
                          ? Math.round(parseFloat(height) * 2.54)
                          : Math.round(parseFloat(height) / 2.54);
                        if (!isNaN(val)) setHeight(val.toString());
                      }
                    }}
                    className="h-9 px-2 bg-muted border border-input rounded-r-md text-sm font-medium text-foreground outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="cm">cm</option>
                    <option value="in">in</option>
                  </select>
                </div>
              </div>
              <input 
                type="range" 
                min={heightUnit === "cm" ? "100" : "40"} 
                max={heightUnit === "cm" ? "230" : "90"} 
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="w-full accent-primary"
              />
              {heightUnit === "in" && (
                <div className="text-right text-xs text-muted-foreground font-medium">
                  Equals: {getFtInDisplay()}
                </div>
              )}
            </div>

            {/* Weight Slider */}
            <div className="space-y-4 border-t pt-6">
              <div className="flex justify-between items-end">
                <Label className="flex items-center gap-2 text-base">
                  <Scale className="w-4 h-4 text-primary" />
                  Weight
                </Label>
                <div className="flex items-center gap-2">
                  <Input 
                    type="number" 
                    value={weight} 
                    onChange={(e) => setWeight(e.target.value)} 
                    className="w-20 h-9 text-right font-semibold rounded-r-none border-r-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                  />
                  <select
                    value={weightUnit}
                    onChange={(e) => {
                      const newUnit = e.target.value as "kg" | "lbs";
                      if (newUnit !== weightUnit) {
                        setWeightUnit(newUnit);
                        const val = newUnit === "kg"
                          ? Math.round(parseFloat(weight) / 2.20462)
                          : Math.round(parseFloat(weight) * 2.20462);
                        if (!isNaN(val)) setWeight(val.toString());
                      }
                    }}
                    className="h-9 px-2 bg-muted border border-input rounded-r-md text-sm font-medium text-foreground outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="kg">kg</option>
                    <option value="lbs">lbs</option>
                  </select>
                </div>
              </div>
              <input 
                type="range" 
                min={weightUnit === "kg" ? "30" : "65"} 
                max={weightUnit === "kg" ? "200" : "450"} 
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full accent-primary"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="md:col-span-7 h-full">
        {result ? (
          <Card className="h-full border-border bg-card">
            {/* Visual background element */}
            
            <CardHeader className="pb-2">
              <CardTitle className="text-xl">Your Results</CardTitle>
            </CardHeader>
            <CardContent className="space-y-8 pt-2">
              
              <div className="flex flex-col md:flex-row items-center gap-6 p-6 rounded-lg bg-card border">
                <div className={`flex flex-col items-center justify-center shrink-0 w-36 h-36 rounded-full border-4 ${result.tone.ring} bg-background`}>
                  <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-1">BMI</span>
                  <span className="text-5xl font-bold font-heading tracking-tighter">{result.bmi}</span>
                </div>
                <div className="flex flex-col gap-2 text-center md:text-left w-full">
                  <h3 className={`text-2xl font-bold ${result.tone.text}`}>
                    {result.category}
                  </h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    Based on your measurements, your body mass index falls into the <strong className="text-foreground font-medium">{result.category}</strong> category.
                  </p>
                </div>
              </div>

              {/* BMI Scale Visualizer */}
              <div className="space-y-2">
                <div className="relative h-4 mb-1 text-xs font-mono tabular-nums text-muted-foreground" aria-hidden="true">
                  {SCALE_TICKS.map((tick, i) => (
                    <span
                      key={tick}
                      className={`absolute ${i === 0 ? "" : "-translate-x-1/2"}`}
                      style={{ left: `${scalePercent(tick)}%` }}
                    >
                      {tick === 40 ? "40+" : tick}
                    </span>
                  ))}
                </div>
                <div className="h-3 w-full rounded-full relative overflow-hidden flex">
                  {SCALE_SEGMENTS.map((seg) => (
                    <div
                      key={seg.from}
                      className={`h-full ${seg.className}`}
                      style={{ width: `${scalePercent(seg.to) - scalePercent(seg.from)}%` }}
                    />
                  ))}
                  {/* Indicator Pip */}
                  <div
                    className="absolute top-0 bottom-0 w-1.5 bg-foreground ring-2 ring-background rounded-full transition-all duration-500"
                    style={{ left: `max(0%, min(calc(${result.progressPercent}% - 3px), 100%))` }}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t">
                <div className="p-4 rounded-lg bg-primary/5 border border-primary/10">
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary block mb-1">
                    Ideal Body Weight
                  </span>
                  <span className="text-2xl font-bold">
                    {result.ibw ? formatWeight(result.ibw) : "--"}
                  </span>
                </div>
                <div className="p-4 rounded-lg bg-ok/5 border border-ok/20">
                  <span className="text-xs font-semibold uppercase tracking-wider text-ok block mb-1">
                    Healthy Range
                  </span>
                  <span className="text-2xl font-bold">
                    {result.healthyRange}
                  </span>
                </div>
              </div>

              <div className="bg-muted p-4 rounded-lg flex gap-3 text-sm">
                <Info className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                <p className="text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">Clinical Insight:</strong> BMI does not distinguish between muscle mass and fat mass. In muscular individuals or athletes, BMI may overestimate body fat. Always consider evaluating waist circumference or body fat percentage for a more accurate metabolic assessment.
                </p>
              </div>

            </CardContent>
          </Card>
        ) : (
          <Card className="h-full flex items-center justify-center bg-muted/30 border-dashed min-h-[400px]">
            <CardContent className="flex flex-col items-center text-center text-muted-foreground space-y-3 p-6">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-2 shadow-sm">
                <Activity className="w-8 h-8 opacity-50" />
              </div>
              <p className="max-w-xs">Adjust the sliders or enter your metrics to view your personalized BMI classification and ideal body weight.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
