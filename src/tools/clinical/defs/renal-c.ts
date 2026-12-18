/** Kidney and electrolyte calculators, part three: sodium therapy, urine tests, reflux, contrast risk, kinetic GFR, drug level and Kawasaki criteria. */
import { bandFor, clamp, num, pick, round, yes } from "../kit";
import type { Band, Calc } from "../types";

// Total body water as a fraction of weight, by group.
const WATER_FRACTION = { child: 0.6, adultMale: 0.6, adultFemale: 0.5, elderlyMale: 0.5, elderlyFemale: 0.45 } as const;

// Sodium content (mmol/L) of each fluid, keyed by the option value shown in the form.
const FLUID_SODIUM_HIGH_OR_NORMAL: Record<number, number> = { 3: 130, 4: 77, 5: 34, 6: 0 };
const FLUID_SODIUM_LOW: Record<number, number> = { 4: 856, 1: 513, 0: 341, 2: 154 };
const MAX_DAILY_SODIUM_RISE = 8;
const LOW_SODIUM_LIMIT = 135;

const PROTEINURIA_BANDS: Band[] = [
  { upTo: 0.19, tone: "ok", verdict: "Within normal limits", detail: "Under 0.2 g a day." },
  { upTo: 3.5, tone: "caution", verdict: "Proteinuria: investigate further", detail: "Between 0.2 and 3.5 g a day. Look for the cause, and check kidney function and urine albumin." },
  { upTo: Infinity, tone: "alarm", verdict: "Nephrotic range", detail: "Above 3.5 g a day. Look for a glomerular cause and nephrotic complications." },
];

const VURX_BANDS: Band[] = [
  { upTo: 1, tone: "ok", verdict: "Reflux very likely to resolve", detail: "About 89% resolve, with about a 2% risk of febrile UTI." },
  { upTo: 2, tone: "ok", verdict: "Reflux likely to resolve", detail: "About 69% resolve, with about a 3% risk of febrile UTI." },
  { upTo: 3, tone: "caution", verdict: "Reflux resolves about half the time", detail: "About 53% resolve, with about a 5% risk of febrile UTI." },
  { upTo: 4, tone: "elevated", verdict: "Reflux unlikely to resolve", detail: "About 16% resolve, with about a 15% risk of febrile UTI." },
  { upTo: 5, tone: "elevated", verdict: "Reflux very unlikely to resolve", detail: "About 11% resolve, with about a 30% risk of febrile UTI." },
  { upTo: Infinity, tone: "alarm", verdict: "Reflux very unlikely to resolve, highest UTI risk", detail: "About 11% resolve, with about a 58% risk of febrile UTI." },
];

const MEHRAN_BANDS: Band[] = [
  { upTo: 5, tone: "ok", verdict: "Low risk of contrast nephropathy", detail: "About 7.5% develop it, and 0.04% need dialysis." },
  { upTo: 10, tone: "caution", verdict: "Moderate risk of contrast nephropathy", detail: "About 14.0% develop it, and 0.12% need dialysis." },
  { upTo: 15, tone: "elevated", verdict: "High risk of contrast nephropathy", detail: "About 26.1% develop it, and 1.09% need dialysis." },
  { upTo: Infinity, tone: "alarm", verdict: "Very high risk of contrast nephropathy", detail: "About 57.3% develop it, and 12.6% need dialysis." },
];
const CONTRAST_PER_POINT_ML = 100;

const MAX_CREATININE_RISE_PER_DAY = 1.5;
const KEGFR_ALARM_LEVEL = 30;

const PHENYTOIN_MOLAR_MASS = 252.27;
const PHENYTOIN_NO_CORRECTION_ALBUMIN = 3.2;

/** Martin-Hopkins factors (JAMA 2013): a row per triglyceride range, a column per non-HDL-C range, mg/dL. */
const MARTIN_TG_LIMIT = 400;
const MARTIN_TG_STARTS = [7, 50, 57, 62, 67, 72, 76, 80, 84, 88, 93, 97, 101, 106, 111, 116, 121, 127, 133, 139, 147, 155, 164, 174, 186, 202, 221, 248, 293];
const MARTIN_NON_HDL_STARTS = [0, 100, 130, 160, 190, 220];
const MARTIN_FACTORS = [
  [3.5, 3.4, 3.3, 3.3, 3.2, 3.1],
  [4.0, 3.9, 3.7, 3.6, 3.6, 3.4],
  [4.3, 4.1, 4.0, 3.9, 3.8, 3.6],
  [4.5, 4.3, 4.1, 4.0, 3.9, 3.9],
  [4.7, 4.4, 4.3, 4.2, 4.1, 3.9],
  [4.8, 4.6, 4.4, 4.2, 4.2, 4.1],
  [4.9, 4.6, 4.5, 4.3, 4.3, 4.2],
  [5.0, 4.8, 4.6, 4.4, 4.3, 4.2],
  [5.1, 4.8, 4.6, 4.5, 4.4, 4.3],
  [5.2, 4.9, 4.7, 4.6, 4.4, 4.3],
  [5.3, 5.0, 4.8, 4.7, 4.5, 4.4],
  [5.4, 5.1, 4.8, 4.7, 4.5, 4.3],
  [5.5, 5.2, 5.0, 4.7, 4.6, 4.5],
  [5.6, 5.3, 5.0, 4.8, 4.6, 4.5],
  [5.7, 5.4, 5.1, 4.9, 4.7, 4.5],
  [5.8, 5.5, 5.2, 5.0, 4.8, 4.6],
  [6.0, 5.5, 5.3, 5.0, 4.8, 4.6],
  [6.1, 5.7, 5.3, 5.1, 4.9, 4.7],
  [6.2, 5.8, 5.4, 5.2, 5.0, 4.7],
  [6.3, 5.9, 5.6, 5.3, 5.0, 4.8],
  [6.5, 6.0, 5.7, 5.4, 5.1, 4.8],
  [6.7, 6.2, 5.8, 5.4, 5.2, 4.9],
  [6.8, 6.3, 5.9, 5.5, 5.3, 5.0],
  [7.0, 6.5, 6.0, 5.7, 5.4, 5.1],
  [7.3, 6.7, 6.2, 5.8, 5.5, 5.2],
  [7.6, 6.9, 6.4, 6.0, 5.6, 5.3],
  [8.0, 7.2, 6.6, 6.2, 5.9, 5.4],
  [8.5, 7.6, 7.0, 6.5, 6.1, 5.6],
  [9.5, 8.3, 7.5, 7.0, 6.5, 5.9],
];

const calcs: Calc[] = [
  {
    slug: "sodium-correction-rate",
    name: "Sodium Correction Rate and IV Fluid Rate",
    description: "Infusion rate of a chosen IV fluid that moves serum sodium at a set pace, in hyponatraemia or hypernatraemia.",
    category: "nephrology",
    alsoIn: ["critical-care", "neurology", "pharmacology", "physiology"],
    keywords: ["sodium correction rate", "hyponatremia", "hypernatremia", "adrogue madias", "hypertonic saline", "osmotic demyelination"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Female", 1], ["Male", 0]]),
      pick("age", "Age group", [["Child", 1], ["Adult", 2], ["Elderly", 3]]),
      num("weight", "Body weight", "weight", 20, 400, { when: (v) => v.age !== 1 }),
      num("weight_nonadult", "Child's body weight", "weight", 1, 100, { when: (v) => v.age === 1 }),
      num("sodium", "Serum sodium", "electrolyte", 90, 200),
      pick("fluid_type_hyper", "Fluid", [["Lactated Ringer's (130 mmol/L)", 3], ["0.45% saline (77 mmol/L)", 4], ["0.2% saline (34 mmol/L)", 5], ["5% dextrose in water (0 mmol/L)", 6]], { when: (v) => v.sodium > LOW_SODIUM_LIMIT }),
      pick("fluid_type_hypo", "Fluid", [["5% saline (856 mmol/L)", 4], ["3% saline (513 mmol/L)", 1], ["2% saline (341 mmol/L)", 0], ["Normal saline (154 mmol/L)", 2]], { when: (v) => v.sodium <= LOW_SODIUM_LIMIT }),
      num("origrate", "Target sodium change per hour", "none", 0.01, 2, { initial: 0.33, hint: "mmol/L per hour. 0.33 is about 8 mmol/L a day." }),
    ],
    compute: ({ sex, age, weight, weight_nonadult, sodium, fluid_type_hyper, fluid_type_hypo, origrate }) => {
      const female = sex === 1;
      const fraction = age === 1 ? WATER_FRACTION.child : age === 2 ? (female ? WATER_FRACTION.adultFemale : WATER_FRACTION.adultMale) : female ? WATER_FRACTION.elderlyFemale : WATER_FRACTION.elderlyMale;
      const kilograms = age === 1 ? weight_nonadult : weight;
      const low = sodium <= LOW_SODIUM_LIMIT;
      const fluidSodium = low ? FLUID_SODIUM_LOW[fluid_type_hypo] : FLUID_SODIUM_HIGH_OR_NORMAL[fluid_type_hyper];
      const water = fraction * kilograms;
      const change = (fluidSodium - sodium) / (water + 1);
      if (change === 0) return { value: "No effect", tone: "caution", verdict: "This fluid has the same sodium as the patient, so it will not change it" };
      if ((low && change < 0) || (sodium >= 146 && change > 0)) {
        return { value: "Wrong fluid", tone: "caution", verdict: low ? "This fluid would lower the sodium. Choose one with more sodium." : "This fluid would raise the sodium. Choose one with less sodium." };
      }
      const rate = (1000 * origrate) / Math.abs(change);
      const perDay = origrate * 24;
      const rows: [string, string][] = [
        ["Total body water", `${round(water, 1)} L`],
        ["Sodium change per litre infused", `${round(change, 2)} mmol/L`],
        ["Change over 24 hours at this pace", `${round(perDay, 1)} mmol/L`],
      ];
      const tooFast = perDay > MAX_DAILY_SODIUM_RISE;
      return {
        value: round(rate, 0),
        unit: "mL/h",
        tone: tooFast ? "caution" : "info",
        verdict: tooFast ? "Target pace is above 8 mmol/L in 24 hours: check it is intended" : "Infusion rate for the chosen pace",
        detail: "Recheck sodium often and adjust to the result. The formula ignores other fluid intake and losses.",
        rows,
      };
    },
    guide: {
      use: "Use it to turn a chosen correction pace and fluid into an infusion rate, with a specialist's guidance for severe cases.",
      method: [
        "Total body water = weight × fraction (child 0.6, adult man 0.6, adult woman 0.5, elderly man 0.5, elderly woman 0.45)",
        "Change in sodium per litre = (fluid sodium − serum sodium) ÷ (total body water + 1)",
        "Rate in mL/h = 1000 × target change per hour ÷ change per litre",
      ],
      cautions: [
        "Too fast a rise in chronic hyponatraemia risks osmotic demyelination. Keep to no more than 8 mmol/L in 24 hours unless seriously symptomatic.",
        "Severe hyponatraemia (below 120) and hypertonic fluids need inpatient or intensive-care monitoring.",
        "Accurate for about one litre of fluid. Larger volumes are less exact.",
      ],
    },
    references: [
      { text: "Adrogué HJ, Madias NE. N Engl J Med. 2000;342(21):1581-1589.", url: "https://pubmed.ncbi.nlm.nih.gov/10824078/" },
      { text: "Chen S, Shieh M, Chiaramonte R, Shey J. Kidney360. 2021;2(2):365-370.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8740981/" },
      { text: "Spasovski G, Vanholder R, Allolio B, et al. Nephrol Dial Transplant. 2014;29(Suppl 2):i1-i39.", url: "https://pubmed.ncbi.nlm.nih.gov/24569496/" },
    ],
  },
  {
    slug: "sodium-deficit",
    name: "Sodium Deficit in Hyponatraemia",
    description: "Total sodium needed to bring a low serum sodium up to a chosen level, using the Watson formula for adults.",
    category: "nephrology",
    alsoIn: ["biochemistry", "physiology", "critical-care", "medicine"],
    keywords: ["sodium deficit", "hyponatremia", "hyponatraemia", "total body water", "watson"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Female", 0], ["Male", 1]]),
      pick("age", "Age group", [["Child", 0], ["Adult", 1]]),
      num("age_no", "Age", "years", 18, 120, { when: (v) => v.age === 1 }),
      num("height", "Height", "height", 120, 230, { when: (v) => v.age === 1 }),
      num("weight", "Body weight", "weight", 1, 400),
      num("sodium", "Serum sodium", "electrolyte", 90, 200),
      num("desired_sodium", "Target sodium", "electrolyte", 100, 160, { initial: 140 }),
    ],
    compute: ({ sex, age, age_no, height, weight, sodium, desired_sodium }) => {
      if (sodium >= desired_sodium) return { value: 0, unit: "mmol", tone: "ok", verdict: "No deficit: sodium is at or above the target" };
      const water = age === 0 ? 0.6 * weight : sex === 1 ? 2.447 - 0.09516 * age_no + 0.1074 * height + 0.3362 * weight : -2.097 + 0.1069 * height + 0.2466 * weight;
      return {
        value: round(water * (desired_sodium - sodium), 0),
        unit: "mmol",
        tone: "info",
        verdict: "Estimated sodium deficit",
        detail: "Correct slowly to avoid osmotic demyelination. Correct glucose-related effects first, and use a correction-rate calculator to choose the fluid and pace.",
        rows: [["Total body water", `${round(water, 1)} L`]],
      };
    },
    guide: {
      use: "Use it to estimate how much sodium the body is short of when hyponatraemia is being corrected.",
      method: [
        "Deficit (mmol) = total body water × (target sodium − serum sodium)",
        "Adult man: water (L) = 2.447 − 0.09516 × age + 0.1074 × height in cm + 0.3362 × weight in kg",
        "Adult woman: water (L) = −2.097 + 0.1069 × height + 0.2466 × weight",
        "Child: water = 0.6 × weight",
      ],
      cautions: [
        "Hypertonic solutions are for seriously symptomatic patients, such as those with seizures or severe neurological signs.",
        "If glucose is high, correct the sodium for it first.",
        "Rate of rise matters more than the deficit itself.",
      ],
    },
    references: [{ text: "Adrogué HJ, Madias NE. N Engl J Med. 2000;342(21):1581-1589.", url: "https://www.ncbi.nlm.nih.gov/pubmed/10824078" }],
  },
  {
    slug: "urine-protein-creatinine-ratio",
    name: "Urine Protein to Creatinine Ratio (24-hour estimate)",
    description: "Estimates daily protein loss from a single spot urine protein and creatinine, to screen for and follow proteinuria.",
    category: "nephrology",
    alsoIn: ["biochemistry", "medicine", "pathology"],
    keywords: ["upcr", "protein creatinine ratio", "proteinuria", "nephrotic range", "spot urine"],
    kind: "equation",
    fields: [
      num("pro", "Urine protein (mg/dL)", "none", 1, 10000),
      num("cre", "Urine creatinine", "urineCreatinine", 1, 500),
    ],
    compute: ({ pro, cre }) => {
      const ratio = round(pro / cre, 2);
      const { tone, verdict, detail } = bandFor(ratio, PROTEINURIA_BANDS);
      return { value: ratio, unit: "g/day (estimated)", tone, verdict, detail, rows: [["In mg per g", `${round(ratio * 1000, 0)} mg/g`]] };
    },
    guide: {
      use: "Use it to quantify proteinuria when a 24-hour collection is not practical, or to follow known kidney disease.",
      method: ["Ratio = urine protein ÷ urine creatinine, both in mg/dL", "The ratio in g per g approximates grams of protein lost in 24 hours.", "Under 0.2 normal, 0.2 to 3.5 needs investigation, over 3.5 nephrotic range."],
      cautions: [
        "Avoid the overnight or first-morning sample, which correlates least well with 24-hour excretion.",
        "It assumes steady kidney function and typical creatinine excretion.",
        "Persistent low-grade proteinuria still needs a yearly check.",
      ],
    },
    references: [
      { text: "Ginsberg JM, Chang BS, Matarese RA, Garella S. N Engl J Med. 1983;309(25):1543-1546.", url: "https://www.ncbi.nlm.nih.gov/pubmed/6656849" },
      { text: "Price CP, Newall RG, Boyd JC. Clin Chem. 2005;51(9):1577-1586.", url: "https://pubmed.ncbi.nlm.nih.gov/16020501/" },
    ],
  },
  {
    slug: "urine-anion-gap",
    name: "Urine Anion Gap",
    description: "Urine sodium plus potassium minus chloride, a stand-in for ammonium excretion in non-gap metabolic acidosis.",
    category: "nephrology",
    alsoIn: ["biochemistry", "physiology", "medicine"],
    keywords: ["urine anion gap", "renal tubular acidosis", "non-gap acidosis", "ammonium", "rta"],
    kind: "equation",
    fields: [num("na", "Urine sodium", "electrolyte", 1, 300), num("k", "Urine potassium", "electrolyte", 1, 200), num("cl", "Urine chloride", "electrolyte", 1, 300)],
    compute: ({ na, k, cl }) => {
      const gap = round(na + k - cl, 1);
      return gap < 0
        ? { value: gap, unit: "mEq/L", tone: "info", verdict: "Negative: ammonium excretion looks intact", detail: "Fits bicarbonate loss outside the kidney, such as diarrhoea." }
        : { value: gap, unit: "mEq/L", tone: "elevated", verdict: "Zero or positive: ammonium excretion looks low", detail: "Suggests a kidney acidification defect such as distal renal tubular acidosis." };
    },
    guide: {
      use: "Use it in an unexplained normal-gap metabolic acidosis, or when renal tubular acidosis is suspected.",
      method: ["Urine anion gap = urine Na + urine K − urine Cl, in mEq/L", "Negative: ammonium is being excreted. Positive: it is not."],
      cautions: [
        "Unreliable when urine sodium is low, or when unmeasured anions such as ketones are in the urine.",
        "Chloride-rich fluids can worsen a normal-gap acidosis. Lower-chloride fluids may be considered.",
        "Read it with urine pH and the clinical picture.",
      ],
    },
    references: [
      { text: "Goldstein MB, Bear R, Richardson RM, Marsden PA, Halperin ML. Am J Med Sci. 1986;292(4):198-202.", url: "https://www.ncbi.nlm.nih.gov/pubmed/3752165" },
      { text: "Kim GH, Han JS, Kim YS, et al. Am J Kidney Dis. 1996;27(1):42-47.", url: "https://www.ncbi.nlm.nih.gov/pubmed/8546137" },
    ],
  },
  {
    slug: "vurx-score",
    name: "VURx Score for Vesicoureteral Reflux",
    description: "Chance that reflux resolves and the risk of febrile urinary infection in a child under 2 with vesicoureteral reflux.",
    category: "pediatrics",
    alsoIn: ["nephrology", "surgery", "radiology"],
    keywords: ["vurx", "vesicoureteral reflux", "vur", "voiding cystourethrogram", "febrile uti", "children"],
    kind: "score",
    fields: [
      pick("gender", "Sex", [["Male", 0], ["Female", 1]]),
      pick("time", "When reflux appears on the cystogram", [["During voiding", 1], ["Late in filling", 2], ["Early to mid filling", 3]], { initial: 0 }),
      pick("anomaly", "Ureteral anomaly", [["Absent", 0], ["Present", 1]], { initial: 0, hint: "Complete duplication or a diverticulum beside the ureter" }),
      pick("grade", "Reflux grade", [["Grade 1 to 3", 0], ["Grade 4 to 5", 1]], { initial: 0 }),
    ],
    bands: VURX_BANDS,
    guide: {
      use: "Use it for a young child with newly found reflux, to discuss the likely course and the risk of future infection with parents.",
      method: ["Female sex 1 point.", "Reflux seen only while voiding scores 1, late in filling 2, and early or mid filling 3.", "A ureteral anomaly adds 1, and grade 4 or 5 reflux adds 1.", "Totals run from 1 to 6."],
      cautions: [
        "Built in children under 2 years. Cystogram protocols and reporting differ between hospitals.",
        "Resolution becomes less likely as time since diagnosis grows.",
        "One part of an individual plan, ideally with a paediatric urologist.",
      ],
    },
    references: [
      { text: "Kirsch AJ, Arlen AM, Leong T, et al. J Pediatr Urol. 2014;10(6):1249-1254.", url: "https://pubmed.ncbi.nlm.nih.gov/25511573/" },
      { text: "Arlen AM, Garcia-Roig M, Weiss AD, Leong T, Cooper CS, Kirsch AJ. J Urol. 2016;195(4 Pt 2):1294-1299.", url: "https://pubmed.ncbi.nlm.nih.gov/25813448/" },
    ],
  },
  {
    slug: "winters-formula",
    name: "Winters' Formula for Metabolic Acidosis",
    description: "Expected PaCO₂ when the lungs compensate fully for a metabolic acidosis, to spot a second acid-base disorder.",
    category: "nephrology",
    alsoIn: ["biochemistry", "physiology", "critical-care", "medicine"],
    keywords: ["winters formula", "metabolic acidosis", "respiratory compensation", "expected pco2", "abg"],
    kind: "equation",
    fields: [num("bicarbonate", "Serum bicarbonate", "electrolyte", 1, 45)],
    compute: ({ bicarbonate }) => {
      const expected = 1.5 * bicarbonate + 8;
      return {
        value: round(expected, 1),
        unit: "mmHg",
        tone: "info",
        verdict: `Expected PaCO₂ is ${round(expected - 2, 1)} to ${round(expected + 2, 1)} mmHg`,
        detail: "A measured PaCO₂ above the range suggests an added respiratory acidosis, and one below it an added respiratory alkalosis.",
        rows: [["Wider range (±5)", `${round(expected - 5, 1)} to ${round(expected + 5, 1)} mmHg`]],
      };
    },
    guide: {
      use: "Use it in a metabolic acidosis to check whether the breathing response is what you would expect.",
      method: ["Expected PaCO₂ = 1.5 × bicarbonate + 8, give or take 2 mmHg"],
      cautions: [
        "Newer data suggest PaCO₂ may vary by up to 5 mmHg, so the wider range is shown too.",
        "Meant for a pure metabolic acidosis, and compensation takes hours to complete.",
        "Pair it with the anion gap to classify the acidosis.",
      ],
    },
    references: [
      { text: "Albert MS, Dell RB, Winters RW. Ann Intern Med. 1967;66(2):312-322.", url: "https://annals.org/article.aspx?articleid=681186" },
      { text: "Asch MJ, Dell RB, Williams GS, Cohen M, Winters RW. J Lab Clin Med. 1969;73(4):610-615.", url: "https://www.ncbi.nlm.nih.gov/pubmed/5775132" },
    ],
  },
  {
    slug: "mehran-score",
    name: "Mehran Score for Contrast Nephropathy After PCI",
    description: "Risk of contrast-induced nephropathy, and of dialysis, after percutaneous coronary intervention.",
    category: "cardiology",
    alsoIn: ["nephrology", "radiology", "medicine"],
    keywords: ["mehran", "contrast nephropathy", "contrast induced nephropathy", "pci", "cin"],
    kind: "score",
    fields: [
      yes("hypo", "Low blood pressure needing support", 5, { hint: "Systolic under 80 mmHg for an hour or more, needing inotropes or a balloon pump within 24 hours" }),
      yes("pump", "Intra-aortic balloon pump", 5),
      yes("chf", "Heart failure", 5, { hint: "NYHA class III or IV, or a history of pulmonary oedema" }),
      yes("age", "Age over 75 years", 4),
      yes("anemia", "Anaemia", 3, { hint: "Haematocrit under 39% in men or under 36% in women" }),
      yes("diab", "Diabetes", 3),
      num("cmv", "Contrast volume", "mL", 0, 1000),
      pick("gfr", "eGFR (mL/min/1.73 m²)", [["60 or more", 0], ["40 to under 60", 2], ["20 to under 40", 4], ["Under 20", 6]], { initial: 0 }),
    ],
    compute: ({ hypo, pump, chf, age, anemia, diab, cmv, gfr }) => {
      const contrastPoints = Math.floor(cmv / CONTRAST_PER_POINT_ML);
      const score = hypo + pump + chf + age + anemia + diab + gfr + contrastPoints;
      const { tone, verdict, detail } = bandFor(score, MEHRAN_BANDS);
      return { value: score, unit: "points", tone, verdict, detail, rows: [["Points from contrast volume", String(contrastPoints)]] };
    },
    guide: {
      use: "Use it at the time of PCI to judge the risk of kidney injury from contrast, and to decide on protective steps.",
      method: [
        "Low blood pressure 5, balloon pump 5, heart failure 5, age over 75 4, anaemia 3, diabetes 3.",
        "eGFR 40 to under 60 gives 2, 20 to under 40 gives 4, under 20 gives 6.",
        "Contrast: 1 point for each full 100 mL.",
        "Total: up to 5, 6 to 10, 11 to 15, 16 or more.",
      ],
      cautions: [
        "Not for dialysis patients or those who had contrast within the previous week.",
        "The original paper used creatinine over 1.5 mg/dL (4 points) in place of eGFR. This tool uses eGFR bands.",
        "The study defined nephropathy as a creatinine rise of 0.5 mg/dL or 25% at 48 hours.",
      ],
    },
    references: [
      { text: "Mehran R, Aymong ED, Nikolsky E, et al. J Am Coll Cardiol. 2004;44(7):1393-1399.", url: "https://www.sciencedirect.com/science/article/pii/S0735109704014457" },
      { text: "Wi J, Ko YG, Shin DH, et al. Clin Cardiol. 2013;36(1):46-53.", url: "https://www.ncbi.nlm.nih.gov/pubmed/23027701" },
    ],
  },
  {
    slug: "kinetic-egfr",
    name: "Kinetic eGFR (keGFR) for Changing Creatinine",
    description: "Estimates GFR when serum creatinine is rising or falling quickly, from two measurements and a baseline value.",
    category: "nephrology",
    alsoIn: ["physiology", "critical-care", "medicine"],
    keywords: ["kinetic gfr", "kegfr", "acute kidney injury", "non-steady state", "creatinine kinetics"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Female", 1], ["Male", 0]]),
      num("age", "Age", "years", 18, 120),
      num("Cr", "Baseline creatinine", "creatinine", 0.1, 30),
      num("Cr1", "First creatinine", "creatinine", 0.1, 30),
      num("Cr2", "Second creatinine", "creatinine", 0.1, 30),
      num("t", "Hours between the two creatinines", "hours", 0.5, 168),
      pick("race", "Black race", [["No", 2], ["Yes", 1]], { optional: true, hint: "Optional" }),
    ],
    compute: ({ sex, age, Cr, Cr1, Cr2, t, race }) => {
      const baselineGfr = 175 * Cr ** -1.154 * age ** -0.203 * (race === 1 ? 1.212 : 1) * (sex === 1 ? 0.742 : 1);
      const meanCreatinine = (Cr1 + Cr2) / 2;
      const multiplier = clamp(1 - (24 * (Cr2 - Cr1)) / (t * MAX_CREATININE_RISE_PER_DAY), 0, 1);
      const value = round(((Cr * baselineGfr) / meanCreatinine) * multiplier, 0);
      const rows: [string, string][] = [["Baseline GFR by MDRD", `${round(baselineGfr, 0)} mL/min/1.73 m²`]];
      return value <= KEGFR_ALARM_LEVEL
        ? { value, unit: "mL/min", tone: "alarm", verdict: "At or below 30 mL/min: suggests AKI", detail: "In one small study a level of 30 was about 90% specific and 71% sensitive for AKI.", rows }
        : { value, unit: "mL/min", tone: "info", verdict: "Above 30 mL/min", detail: "Measured GFR remains the gold standard, and eGFR is not part of the definition of AKI.", rows };
    },
    guide: {
      use: "Use it when creatinine is changing fast, so that a single-value eGFR would mislead.",
      method: [
        "Baseline GFR comes from the MDRD equation using the baseline creatinine.",
        "keGFR = baseline creatinine × baseline GFR ÷ mean of the two creatinines × [1 − 24 × (Cr2 − Cr1) ÷ (hours × 1.5)]",
        "The bracket is held between 0 and 1. 1.5 mg/dL per day is the assumed maximum creatinine rise.",
      ],
      cautions: [
        "Based on small retrospective studies. Use it as a trend aid, not a replacement for measured GFR.",
        "The cap at 1 means a falling creatinine does not raise the estimate above the steady-state figure.",
        "Uses US units (mg/dL) throughout, and the MDRD equation is not validated in AKI.",
      ],
    },
    references: [
      { text: "Chen S. J Am Soc Nephrol. 2013;24(6):877-888.", url: "https://www.ncbi.nlm.nih.gov/pubmed/23704286" },
      { text: "O'Sullivan ED, Doyle A. Clin Kidney J. 2017;10(2):202-208.", url: "https://www.ncbi.nlm.nih.gov/pubmed/28396736" },
    ],
  },
  {
    slug: "martin-hopkins-ldl",
    name: "Martin-Hopkins LDL Cholesterol",
    description: "LDL cholesterol from a standard lipid profile, using a triglyceride factor that adapts to the patient instead of a fixed 5.",
    category: "cardiology",
    alsoIn: ["biochemistry", "endocrinology", "medicine"],
    keywords: ["martin hopkins", "ldl-c", "ldl", "non-hdl", "lipid profile", "friedewald alternative"],
    kind: "equation",
    fields: [num("tc", "Total cholesterol", "cholesterol", 50, 1000), num("hdl", "HDL cholesterol", "cholesterol", 5, 200), num("tg", "Triglycerides", "triglycerides", 10, 5000)],
    compute: ({ tc, hdl, tg }) => {
      const nonHdl = tc - hdl;
      if (nonHdl <= 0) return { value: "Check values", tone: "caution", verdict: "HDL cholesterol cannot be as high as total cholesterol", detail: "Recheck what was typed." };
      const rows: [string, string][] = [["Non-HDL cholesterol", `${round(nonHdl)} mg/dL`]];
      if (tg >= MARTIN_TG_LIMIT) return { value: "Measure LDL", tone: "caution", verdict: "Triglycerides are too high to estimate LDL", detail: "At 400 mg/dL or more the estimate is unreliable. Ask for a direct LDL measurement and use non-HDL cholesterol meanwhile.", rows };
      const row = MARTIN_FACTORS[MARTIN_TG_STARTS.findLastIndex((start) => Math.round(tg) >= start)] ?? MARTIN_FACTORS[0];
      const factor = row[MARTIN_NON_HDL_STARTS.findLastIndex((start) => Math.round(nonHdl) >= start)];
      const ldl = round(nonHdl - tg / factor);
      rows.push(["Factor used", String(factor)], ["Friedewald, for comparison", `${round(nonHdl - tg / 5)} mg/dL`]);
      if (ldl <= 0) return { value: "Check values", tone: "caution", verdict: "These values do not give a possible LDL", detail: "Repeat the profile or measure LDL directly.", rows };
      return { value: ldl, unit: "mg/dL", tone: "info", verdict: "Estimated LDL cholesterol", detail: "Compare it with the target for the patient's cardiovascular risk.", rows };
    },
    guide: {
      use: "Use it for a routine lipid profile, above all when LDL is low or triglycerides are raised, where the Friedewald formula reads too low.",
      method: [
        "Non-HDL-C = total cholesterol − HDL-C",
        "LDL-C = non-HDL-C − triglycerides ÷ factor, all in mg/dL",
        "The factor, 3.1 to 9.5 here, comes from the published table of 30 triglyceride by 6 non-HDL-C ranges.",
      ],
      cautions: ["Not given when triglycerides are 400 mg/dL or more.", "It is an estimate. Measure LDL directly when the figure is unexpected or drives a costly decision."],
    },
    references: [{ text: "Martin SS, Blaha MJ, Elshazly MB, et al. JAMA. 2013;310(19):2061-2068.", url: "https://pubmed.ncbi.nlm.nih.gov/24240933/" }],
  },
  {
    slug: "phenytoin-albumin-correction",
    name: "Phenytoin Level Corrected for Albumin and Renal Failure",
    description: "Adjusts a total phenytoin level for low albumin or severe renal impairment, to estimate the level at normal binding.",
    category: "neurology",
    alsoIn: ["pharmacology", "nephrology", "critical-care"],
    keywords: ["phenytoin", "sheiner-tozer", "winter-tozer", "dilantin", "albumin correction", "free phenytoin"],
    kind: "equation",
    fields: [
      pick("unit", "Unit of the phenytoin level", [["µg/mL", 0], ["µmol/L", 1]], { initial: 0 }),
      num("phenytoin_microg", "Measured phenytoin", "ugPerMl", 0.5, 100, { when: (v) => v.unit === 0 }),
      num("phenytoin_microm", "Measured phenytoin (µmol/L)", "none", 2, 400, { when: (v) => v.unit === 1 }),
      num("albumin", "Serum albumin", "albumin", 0.5, 7, { hint: "Above 3.2 g/dL (32 g/L), albumin alone does not call for a correction" }),
      yes("crcl_20", "Creatinine clearance under 20 mL/min"),
    ],
    compute: ({ unit, phenytoin_microg, phenytoin_microm, albumin, crcl_20 }) => {
      const micromolar = unit === 1;
      const measured = micromolar ? (phenytoin_microm * PHENYTOIN_MOLAR_MASS) / 1000 : phenytoin_microg;
      const toEntered = (microgramsPerMl: number) => (micromolar ? (microgramsPerMl * 1000) / PHENYTOIN_MOLAR_MASS : microgramsPerMl);
      const unitLabel = micromolar ? "µmol/L" : "µg/mL";
      if (albumin > PHENYTOIN_NO_CORRECTION_ALBUMIN && crcl_20 === 0) {
        return { value: round(toEntered(measured), 1), unit: unitLabel, tone: "info", verdict: "No correction needed: albumin is above 3.2 g/dL and kidney clearance is not very low" };
      }
      const corrected = measured / ((crcl_20 === 1 ? 0.2 : 0.275) * albumin + 0.1);
      const equivalent = round(corrected, 1);
      const detail = "A free phenytoin level is better than a corrected one when it can be obtained. Usual total range is 10 to 20 µg/mL (about 40 to 80 µmol/L).";
      const value = round(toEntered(corrected), 1);
      if (equivalent < 10) return { value, unit: unitLabel, tone: "caution", verdict: "Corrected level is below the usual range", detail };
      if (equivalent > 20) return { value, unit: unitLabel, tone: "alarm", verdict: "Corrected level is above the usual range", detail };
      return { value, unit: unitLabel, tone: "ok", verdict: "Corrected level is within the usual range", detail };
    },
    guide: {
      use: "Use it when total phenytoin is measured in a patient with low albumin or very low creatinine clearance, where more drug is unbound.",
      method: ["Corrected level = measured ÷ (factor × albumin in g/dL + 0.1)", "Factor 0.275, or 0.2 when creatinine clearance is under 20 mL/min", "Conversion: µmol/L = µg/mL × 3.96"],
      cautions: [
        "Phenytoin has a narrow window and is highly protein bound. Valproate and some other drugs displace it, giving erratic levels.",
        "The older Winter-Tozer version used 0.2 and, in renal failure, 0.1. This tool uses the updated factors.",
        "Adjust dosing to the clinical picture, not to the number alone.",
      ],
    },
    references: [
      { text: "Martin E, Tozer TN, Sheiner LB, Riegelman S. J Pharmacokinet Biopharm. 1977;5(6):579-596.", url: "https://www.ncbi.nlm.nih.gov/pubmed/599408" },
      { text: "Sheiner LB, Tozer TN. Clinical pharmacokinetics: the use of plasma concentrations of drugs. In: Melmon KL, Morelli HF, eds. Clinical Pharmacology. Macmillan; 1978:71-109." },
    ],
  },
  {
    slug: "kawasaki-disease-criteria",
    name: "Kawasaki Disease Diagnostic Criteria",
    description: "Checks the AHA clinical criteria for Kawasaki disease in a child with prolonged fever, and flags possible incomplete disease.",
    category: "pediatrics",
    alsoIn: ["cardiology", "rheumatology", "medicine"],
    keywords: ["kawasaki", "mucocutaneous lymph node syndrome", "incomplete kawasaki", "ivig", "coronary aneurysm"],
    kind: "criteria",
    fields: [
      yes("fever", "Fever for 5 days or more", 1, { initial: undefined }),
      yes("acute", "Early changes in the hands and feet", 1, { hint: "Red palms and soles, or swollen hands and feet" }),
      yes("subacute", "Later changes in the hands and feet", 1, { hint: "Peeling around the fingers and toes in weeks 2 and 3" }),
      yes("exanth", "Polymorphous rash"),
      yes("conjunct", "Both eyes red without discharge"),
      yes("lips", "Lip and mouth changes", 1, { hint: "Red or cracked lips, strawberry tongue, or red mouth and throat" }),
      yes("lad", "Cervical lymph node over 1.5 cm", 1, { hint: "Usually on one side" }),
      yes("cad", "Coronary artery disease on echocardiogram or angiogram"),
    ],
    compute: ({ fever, acute, subacute, exanth, conjunct, lips, lad, cad }) => {
      const features = (acute + subacute > 0 ? 1 : 0) + exanth + conjunct + lips + lad;
      const rows: [string, string][] = [["Principal features present", `${features} of 5`]];
      if (fever === 1 && features >= 4) return { value: "Met", tone: "alarm", verdict: "Criteria met: classic Kawasaki disease", detail: "Treat early with IVIG and aspirin, ideally within 7 days and by day 10 of illness.", rows };
      if (fever === 1 && cad === 1) return { value: "Met", tone: "alarm", verdict: "Criteria met: fever with coronary disease", detail: "Treat early with IVIG and aspirin, ideally within 7 days and by day 10 of illness.", rows };
      if (fever === 1 && features >= 2) return { value: "Incomplete", tone: "elevated", verdict: "Consider incomplete Kawasaki disease", detail: "Fever with 2 or 3 features: check inflammatory markers and echocardiography without delay.", rows };
      if (fever === 0 && features >= 4) return { value: "Not yet", tone: "caution", verdict: "Fever under 5 days: criteria not formally met", detail: "An experienced clinician can make the diagnosis on day 4 when 4 or more features are present.", rows };
      return { value: "Not met", tone: "ok", verdict: "Criteria not met", detail: "Kawasaki disease is a clinical diagnosis. Re-examine if the fever continues, since features appear at different times.", rows };
    },
    guide: {
      use: "Use it for a child with several days of unexplained fever and any of the typical mucocutaneous features.",
      method: [
        "Fever for 5 days or more, plus 4 of the 5 principal features: hand and foot changes, rash, red eyes, lip and mouth changes, neck lymph node.",
        "Or fever with fewer features when coronary disease is seen.",
        "Fever with 2 or 3 features raises the possibility of incomplete disease.",
        "Other illnesses with similar findings must be excluded.",
      ],
      cautions: [
        "No laboratory test settles the diagnosis. Raised white cells, platelets, enzymes and inflammatory markers support it.",
        "At least 10% of children with coronary changes do not meet the full criteria.",
        "Early hand and foot change and late peeling count as one feature.",
      ],
    },
    references: [{ text: "Newburger JW, Takahashi M, Gerber MA, et al. Circulation. 2004;110(17):2747-2771.", url: "https://pubmed.ncbi.nlm.nih.gov/15505111/" }],
  },
];

export default calcs;
