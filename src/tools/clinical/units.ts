/**
 * Units a number field can be typed in. The first unit of each quantity is the
 * one `compute` receives; the others convert as `canonical = typed / perCanonical`.
 */
export interface Unit {
  label: string;
  /** How many of this unit make one canonical unit. */
  per: number;
  /** Added after dividing. Only temperature needs it. */
  offset?: number;
}

const unit = (label: string, per = 1, offset?: number): Unit => ({ label, per, offset });

export const QUANTITIES = {
  // Body
  years: [unit("years")],
  months: [unit("months"), unit("years", 1 / 12)],
  weeks: [unit("weeks")],
  days: [unit("days")],
  hours: [unit("hours")],
  minutes: [unit("min")],
  seconds: [unit("s")],
  weight: [unit("kg"), unit("lb", 2.2046226)],
  weightG: [unit("g"), unit("kg", 0.001)],
  height: [unit("cm"), unit("in", 1 / 2.54), unit("m", 0.01)],
  bmi: [unit("kg/m²")],
  bsa: [unit("m²")],
  temperature: [unit("°C"), unit("°F", 1.8, -32 / 1.8)],
  // Lengths and volumes
  mm: [unit("mm"), unit("cm", 0.1)],
  cm: [unit("cm"), unit("mm", 10)],
  metres: [unit("m"), unit("ft", 3.2808399)],
  mL: [unit("mL"), unit("L", 0.001)],
  litres: [unit("L"), unit("mL", 1000)],
  mLPerKg: [unit("mL/kg")],
  mLPerHour: [unit("mL/h")],
  lPerMin: [unit("L/min"), unit("mL/min", 1000)],
  // Haemodynamics and gases
  mmHg: [unit("mmHg")],
  gasPressure: [unit("mmHg"), unit("kPa", 0.133322)],
  bpm: [unit("beats/min")],
  breaths: [unit("breaths/min")],
  percent: [unit("%")],
  cmH2O: [unit("cmH₂O")],
  ms: [unit("ms")],
  // Blood chemistry
  creatinine: [unit("mg/dL"), unit("µmol/L", 88.4)],
  urineCreatinine: [unit("mg/dL"), unit("mmol/L", 0.0884)],
  bun: [unit("mg/dL"), unit("mmol/L urea", 0.357)],
  glucose: [unit("mg/dL"), unit("mmol/L", 1 / 18.016)],
  cholesterol: [unit("mg/dL"), unit("mmol/L", 1 / 38.67)],
  triglycerides: [unit("mg/dL"), unit("mmol/L", 1 / 88.57)],
  bilirubin: [unit("mg/dL"), unit("µmol/L", 17.1)],
  calcium: [unit("mg/dL"), unit("mmol/L", 0.2495)],
  phosphate: [unit("mg/dL"), unit("mmol/L", 0.3229)],
  magnesium: [unit("mg/dL"), unit("mmol/L", 0.4114)],
  uricAcid: [unit("mg/dL"), unit("µmol/L", 59.48)],
  albumin: [unit("g/dL"), unit("g/L", 10)],
  protein: [unit("g/dL"), unit("g/L", 10)],
  haemoglobin: [unit("g/dL"), unit("g/L", 10), unit("mmol/L", 0.6206)],
  electrolyte: [unit("mmol/L"), unit("mEq/L")],
  lactate: [unit("mmol/L"), unit("mg/dL", 9.008)],
  enzyme: [unit("U/L")],
  crp: [unit("mg/L"), unit("mg/dL", 0.1)],
  esr: [unit("mm/h")],
  insulin: [unit("µU/mL"), unit("pmol/L", 6)],
  ngPerMl: [unit("ng/mL"), unit("µg/L")],
  pgPerMl: [unit("pg/mL"), unit("ng/L")],
  ugPerMl: [unit("µg/mL"), unit("mg/L")],
  osmolality: [unit("mOsm/kg")],
  acr: [unit("mg/g"), unit("mg/mmol", 0.11312)],
  gfr: [unit("mL/min/1.73 m²")],
  mLPerMin: [unit("mL/min")],
  hba1c: [unit("%")],
  // Cells
  cells: [unit("×10⁹/L"), unit("×10³/µL"), unit("cells/µL", 1000)],
  cellsPerUl: [unit("cells/µL"), unit("×10⁹/L", 0.001)],
  // Doses
  mg: [unit("mg"), unit("g", 0.001)],
  mcg: [unit("µg"), unit("mg", 0.001)],
  mgPerDay: [unit("mg/day")],
  /** A plain number: counts, ratios, scores, INR, pH. */
  none: [unit("")],
} as const satisfies Record<string, readonly Unit[]>;

export type Quantity = keyof typeof QUANTITIES;

export function toCanonical(quantity: Quantity, unitIndex: number, typed: number): number {
  const { per, offset = 0 } = (QUANTITIES[quantity] as readonly Unit[])[unitIndex];
  return typed / per + offset;
}

export function fromCanonical(quantity: Quantity, unitIndex: number, value: number): number {
  const { per, offset = 0 } = (QUANTITIES[quantity] as readonly Unit[])[unitIndex];
  return (value - offset) * per;
}
