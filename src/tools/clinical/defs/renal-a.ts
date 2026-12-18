/** Kidney and electrolyte calculators, part one: AKI scores, acid-base, GFR equations, urine indices, lipids, kidney prognosis. */
import { bandFor, clamp, logistic, num, pick, round, yes } from "../kit";
import type { Band, Calc, Outcome } from "../types";

const GFR_UNIT = "mL/min/1.73 m²";
const GFR_STAGES: Band[] = [
  { upTo: 14, tone: "alarm", verdict: "Stage G5: kidney failure range", detail: "Below 15. Planning for dialysis or transplant is usually under way." },
  { upTo: 29, tone: "alarm", verdict: "Stage G4: severely reduced", detail: "Specialist care is advised. Check drug doses." },
  { upTo: 44, tone: "elevated", verdict: "Stage G3b: moderately to severely reduced", detail: "Review drug doses and complications of CKD." },
  { upTo: 59, tone: "caution", verdict: "Stage G3a: mildly to moderately reduced", detail: "Check urine albumin as well, since the two together set the risk." },
  { upTo: 89, tone: "ok", verdict: "Stage G2: mildly reduced", detail: "Counts as CKD only if there are other signs of kidney damage." },
  { upTo: Infinity, tone: "ok", verdict: "Stage G1: normal or high", detail: "Counts as CKD only if there are other signs of kidney damage." },
];
/** A GFR result: whole number, staged on the figure shown. */
function gfrOutcome(egfr: number, rows?: [string, string][]): Outcome {
  const value = round(egfr, 0);
  const { tone, verdict, detail } = bandFor(value, GFR_STAGES);
  return { value, unit: GFR_UNIT, tone, verdict, detail, rows };
}

const LDL_BANDS: Band[] = [
  { upTo: 99, tone: "ok", verdict: "Optimal LDL-C", detail: "Below 100 mg/dL." },
  { upTo: 129, tone: "ok", verdict: "Near optimal or above optimal", detail: "100 to 129 mg/dL." },
  { upTo: 159, tone: "caution", verdict: "Borderline high LDL-C", detail: "130 to 159 mg/dL." },
  { upTo: 189, tone: "elevated", verdict: "High LDL-C", detail: "160 to 189 mg/dL." },
  { upTo: Infinity, tone: "alarm", verdict: "Very high LDL-C", detail: "190 mg/dL or more." },
];

// Restricted cubic spline terms of the cisplatin AKI model: linear slope, knots and cubic coefficients.
interface Spline {
  linear: number;
  knots: readonly number[];
  cubic: readonly number[];
}
const cube = (x: number, knot: number) => Math.max(0, x - knot) ** 3;
const spline = (x: number, { linear, knots, cubic }: Spline) => linear * x + knots.reduce((total, knot, i) => total + cubic[i] * cube(x, knot), 0);
const CPAKI_INTERCEPT = -3.686659;
const CPAKI_AGE: Spline = { linear: 0.04421425, knots: [30, 51, 59, 66, 76], cubic: [0.0000183485, -0.0002163227, 0.0004394909, -0.0002907307, 0.0000492141] };
const CPAKI_MG: Spline = { linear: 0.2525115, knots: [1.7, 1.9456, 2.1, 2.2, 2.432], cubic: [-5.801969, 29.89521, -43.75054, 18.23788, 1.419414] };
const CPAKI_HGB: Spline = { linear: 0.04471118, knots: [9.1, 11.6, 12.8, 13.9, 15.5], cubic: [-0.009984642, 0.07499566, -0.1355953, 0.08595369, -0.01536942] };
const CPAKI_WBC: Spline = { linear: 0.01993736, knots: [3.8, 5.8, 7.1, 8.8, 14.5], cubic: [-0.003237126, 0.02176998, -0.03178413, 0.01411246, -0.0008611787] };
const CPAKI_ALB: Spline = { linear: 0.4990617, knots: [3, 3.8, 4.1, 4.3, 4.7], cubic: [-0.02681548, 4.312953, -13.50495, 10.66724, -1.448432] };
const CPAKI_CIS: Spline = { linear: 0.04708185, knots: [38, 65, 90, 150, 220], cubic: [-0.00001028397, 0.00002391644, -0.00001521614, 0.000002039042, -0.0000004553695] };
const CPAKI_PLT: Spline = { linear: 0.00397566, knots: [137, 210, 255, 312, 488], cubic: [-0.0000005145004, 0.00000222745, -0.000002459005, 0.0000007631055, -0.00000001705063] };
const CPAKI_SCR: Spline = { linear: 4.626802, knots: [0.6, 0.7, 0.9, 1.0, 1.3], cubic: [94.00696, -187.9561, 232.7567, -153.7796, 14.97206] };

// Thakar risk by score band.
const THAKAR_BANDS: Band[] = [
  { upTo: 2, tone: "ok", verdict: "Low risk of dialysis-requiring kidney failure", detail: "About 0.4% (4 in 1000)." },
  { upTo: 5, tone: "caution", verdict: "Moderate risk of dialysis-requiring kidney failure", detail: "About 1.8% (roughly 2 in 100)." },
  { upTo: 8, tone: "elevated", verdict: "High risk of dialysis-requiring kidney failure", detail: "About 8 to 10% (7.8% in the validation group, 9.5% in the derivation group)." },
  { upTo: Infinity, tone: "alarm", verdict: "Very high risk of dialysis-requiring kidney failure", detail: "About 21% (21.3% in validation, 21.5% in derivation)." },
];

// Delta ratio meaning in a metabolic acidosis.
const DELTA_RATIO_BANDS: Band[] = [
  { upTo: 0.39, tone: "info", verdict: "Pure normal-gap acidosis" },
  { upTo: 0.79, tone: "info", verdict: "Mixed high-gap and normal-gap acidosis" },
  { upTo: 2, tone: "info", verdict: "Pure high-gap acidosis" },
  { upTo: Infinity, tone: "info", verdict: "High-gap acidosis with a pre-existing metabolic alkalosis" },
];
const NORMAL_ANION_GAP = 12;
const NORMAL_BICARBONATE = 24;

// Total body water as a fraction of weight, by group.
const WATER_FRACTION = { child: 0.6, adultMale: 0.6, adultFemale: 0.5, elderlyMale: 0.5, elderlyFemale: 0.45 } as const;

const calcs: Calc[] = [
  {
    slug: "ain-risk-calculator",
    name: "Acute Interstitial Nephritis (AIN) Risk Calculator",
    description: "Probability of biopsy-proven acute interstitial nephritis from routine labs, for adults in whom a kidney biopsy is being considered.",
    category: "nephrology",
    alsoIn: ["pathology", "medicine", "critical-care"],
    keywords: ["ain", "interstitial nephritis", "acute kidney injury", "kidney biopsy", "moledina"],
    kind: "equation",
    fields: [
      num("cr", "Serum creatinine", "creatinine", 0.1, 30),
      num("bun", "Blood urea nitrogen", "bun", 1, 300),
      num("urgrav", "Urine specific gravity", "none", 1.001, 1.06, { hint: "For example 1.010" }),
      pick("urprot", "Urine dipstick protein", [["1+ or less", 0], ["2+ or more", 1]]),
      num("prev", "Share of local biopsies that show AIN", "none", 0.01, 1, { initial: 0.23, hint: "As a fraction. Use 0.23 if you do not know." }),
    ],
    compute: ({ cr, bun, urgrav, urprot, prev }) => {
      const ratio = bun / cr;
      const linear =
        0.8367518 * Math.log(cr) -
        0.9181938 * Math.log(ratio) -
        0.0501203 * 1000 * (urgrav - 1) +
        (urprot === 0 ? 0.9360127 : 0) +
        0.770398 +
        Math.log(prev / 0.23);
      return {
        value: round(logistic(linear), 1),
        unit: "%",
        tone: "info",
        verdict: "Estimated probability of acute interstitial nephritis",
        detail: "The authors set no cut-offs. A low figure makes AIN unlikely and points to other causes. A higher figure supports considering a biopsy, alongside clinical judgement.",
        rows: [["BUN to creatinine ratio", String(round(ratio, 1))]],
      };
    },
    guide: {
      use: "Use it when a kidney biopsy is being considered in acute kidney injury, to help judge how likely AIN is.",
      method: [
        "Sum = 0.8367518 × ln(creatinine) − 0.9181938 × ln(BUN ÷ creatinine) − 0.0501203 × 1000 × (specific gravity − 1)",
        "Add 0.9360127 if dipstick protein is 1+ or less, otherwise 0",
        "Add 0.770398 and ln(local AIN share ÷ 0.23)",
        "Probability = 100 × e^sum ÷ (1 + e^sum)",
      ],
      cautions: [
        "It supports the decision to biopsy. It does not diagnose AIN.",
        "Only for patients in whom a biopsy is already being considered.",
        "Log terms are natural logarithms, with creatinine and BUN in mg/dL.",
      ],
    },
    references: [{ text: "Moledina DG, Eadon MT, Calderon F, et al. Nephrol Dial Transplant. 2022;37(11):2214-2222.", url: "https://pubmed.ncbi.nlm.nih.gov/34865148/" }],
  },
  {
    slug: "thakar-score",
    name: "Thakar Score for Acute Kidney Failure After Cardiac Surgery",
    description: "Preoperative risk of kidney failure needing dialysis after cardiac surgery, from a 17-point score.",
    category: "nephrology",
    alsoIn: ["cardiology", "surgery", "critical-care"],
    keywords: ["thakar", "cardiac surgery", "acute renal failure", "dialysis", "aki", "cabg"],
    kind: "score",
    fields: [
      pick("gender", "Sex", [["Male", 0], ["Female", 1]]),
      yes("chf", "Heart failure"),
      yes("left", "Left ventricular ejection fraction below 35%"),
      yes("iabp", "Intra-aortic balloon pump before surgery", 2),
      yes("copd", "Chronic obstructive pulmonary disease"),
      yes("insulin", "Diabetes treated with insulin"),
      yes("cardiac", "Earlier cardiac surgery"),
      yes("surgery", "Emergency operation", 2),
      pick("type", "Type of surgery", [["CABG alone", 0], ["Valve surgery only", 1], ["CABG with valve", 2], ["Other cardiac surgery", 2]], { initial: 0 }),
      pick("cr", "Preoperative serum creatinine", [["Below 1.2 mg/dL", 0], ["1.2 to below 2.1 mg/dL", 2], ["2.1 mg/dL or more", 5]], { initial: 0 }),
    ],
    bands: THAKAR_BANDS,
    guide: {
      use: "Use it before cardiac surgery to pick out patients who need extra kidney protection and closer monitoring.",
      method: ["Add the points: female 1, heart failure 1, ejection fraction below 35% 1, balloon pump 2, COPD 1, insulin-treated diabetes 1.", "Earlier cardiac surgery 1, emergency surgery 2, valve only 1, CABG with valve 2, other 2.", "Creatinine 1.2 to below 2.1 mg/dL 2 points, 2.1 or more 5 points. Maximum 17."],
      cautions: [
        "Built for adults having open cardiac surgery. Do not extend it to other operations.",
        "It predicts only kidney failure that needs dialysis, not milder injury.",
        "The percentages come from two cohorts, so the two figures for higher bands are a range.",
      ],
    },
    references: [
      { text: "Thakar CV, Arrigain S, Worley S, Yared JP, Paganini EP. J Am Soc Nephrol. 2005;16(1):162-168.", url: "https://pubmed.ncbi.nlm.nih.gov/15563569/" },
      { text: "Wong B, St Onge J, Korkola S, Prasad B. Can J Kidney Health Dis. 2015;2:3.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4349478/" },
    ],
  },
  {
    slug: "akin-classification",
    name: "AKIN Classification of Acute Kidney Injury",
    description: "Stages acute kidney injury 1 to 3 from the creatinine rise and urine output, using the Acute Kidney Injury Network definition.",
    category: "nephrology",
    alsoIn: ["critical-care", "medicine", "physiology"],
    keywords: ["akin", "acute kidney injury", "aki", "staging", "oliguria", "creatinine rise"],
    kind: "criteria",
    fields: [
      yes("entry1", "Creatinine up by at least 0.3 mg/dL within 48 hours (26 µmol/L)", 1, { hint: "Counted over the last 48 hours" }),
      yes("entry2", "Creatinine rose to 1.5 times baseline or more", 1, { hint: "Counted over the last 48 hours" }),
      yes("entry3", "Urine output below 0.5 mL/kg/h for more than 6 hours"),
      pick(
        "creat",
        "Creatinine finding",
        [
          ["Normal, or under 1.5 times baseline", 0],
          ["Up by at least 0.3 mg/dL, or 1.5 to 2 times baseline", 1],
          ["Rise to more than 2 and up to 3 times baseline", 2],
          ["More than triple the baseline, or a level of 4.0 mg/dL (354 µmol/L) reached through a sudden rise of 0.5 mg/dL or more", 3],
        ],
        { when: (v) => v.entry1 + v.entry2 + v.entry3 > 0 },
      ),
      pick(
        "oliguria",
        "Urine output finding",
        [
          ["Not low: 0.5 mL/kg/h or more", 0],
          ["Below 0.5 mL/kg/h for more than 6 hours", 1],
          ["Below 0.5 mL/kg/h for more than 12 hours", 2],
          ["Below 0.3 mL/kg/h for 24 hours or more, or no urine for 12 hours", 3],
        ],
        { when: (v) => v.entry1 + v.entry2 + v.entry3 > 0 },
      ),
    ],
    compute: ({ entry1, entry2, entry3, creat, oliguria }) => {
      if (entry1 + entry2 + entry3 === 0) return { value: "No AKI", tone: "ok", verdict: "No entry criterion for AKI is present", detail: "At least one of the three entry findings, within 48 hours, is needed." };
      const stage = Math.max(creat, oliguria);
      if (stage === 0) return { value: "No stage", tone: "caution", verdict: "An entry criterion is present but no stage finding was chosen", detail: "Recheck the creatinine and urine output answers." };
      const tones = ["ok", "caution", "elevated", "alarm"] as const;
      const detail = ["", "Look for the cause and reversible factors. Review nephrotoxic drugs.", "Closer monitoring is needed. Involve nephrology early.", "Highest stage. Consider dialysis if there are complications."][stage];
      return { value: `Stage ${stage}`, tone: tones[stage], verdict: `AKIN stage ${stage} acute kidney injury`, detail };
    },
    guide: {
      use: "Use it to grade acute kidney injury once it is suspected from a creatinine rise or low urine output.",
      method: [
        "AKI needs one entry finding within 48 hours: creatinine up by 0.3 mg/dL, up to 1.5 times baseline, or urine output below 0.5 mL/kg/h for over 6 hours.",
        "Choose the creatinine finding and the urine output finding.",
        "The stage is the higher of the two.",
      ],
      cautions: [
        "A patient on renal replacement therapy counts as stage 3 whatever the other answers.",
        "Creatinine lags behind injury by 24 to 48 hours.",
        "Creatinine reflects muscle turnover as well as kidney function, and the same rise means different things at different baselines.",
      ],
    },
    references: [
      { text: "Mehta RL, Kellum JA, Shah SV, et al. Crit Care. 2007;11(2):R31.", url: "https://ccforum.biomedcentral.com/articles/10.1186/cc5713" },
      { text: "Lopes JA, Jorge S. Clin Kidney J. 2013;6(1):8-14.", url: "https://www.ncbi.nlm.nih.gov/pubmed/27818745" },
    ],
  },
  {
    slug: "serum-anion-gap",
    name: "Serum Anion Gap with Delta Ratio",
    description: "Anion gap from sodium, chloride and bicarbonate, with albumin correction and delta ratio to sort out metabolic acidosis.",
    category: "nephrology",
    alsoIn: ["biochemistry", "physiology", "critical-care", "medicine"],
    keywords: ["anion gap", "delta ratio", "metabolic acidosis", "albumin corrected", "mudpiles"],
    kind: "equation",
    fields: [
      num("sodium", "Sodium", "electrolyte", 80, 200),
      num("chloride", "Chloride", "electrolyte", 50, 150),
      num("bicarbonate", "Bicarbonate", "electrolyte", 1, 60),
      num("albumin", "Albumin", "albumin", 0.5, 7, { optional: true, hint: "Adds an albumin-corrected gap" }),
    ],
    compute: ({ sodium, chloride, bicarbonate, albumin }) => {
      const gap = sodium - (chloride + bicarbonate);
      const corrected = albumin === undefined ? gap : gap + 2.5 * (4 - albumin);
      const rows: [string, string][] = [];
      if (albumin !== undefined) rows.push(["Gap before albumin correction", `${round(gap, 1)} mEq/L`]);
      const deltaGap = corrected - NORMAL_ANION_GAP;
      rows.push(["Delta gap (gap minus 12)", `${round(deltaGap, 1)} mEq/L`]);
      const denominator = NORMAL_BICARBONATE - bicarbonate;
      if (denominator > 0) {
        const ratio = round(deltaGap / denominator, 2);
        rows.push(["Delta ratio", `${ratio}: ${bandFor(ratio, DELTA_RATIO_BANDS).verdict}`]);
      } else rows.push(["Delta ratio", "Not applicable: bicarbonate is 24 or higher"]);
      const raised = corrected > NORMAL_ANION_GAP;
      return {
        value: round(corrected, 1),
        unit: "mEq/L",
        tone: raised ? "elevated" : "ok",
        verdict: raised ? "Raised anion gap" : "Anion gap not raised",
        detail: raised ? "Think of lactate, ketones, uraemia, toxic alcohols and salicylates." : "If acidosis is present, think of bicarbonate loss or renal tubular acidosis.",
        rows,
      };
    },
    guide: {
      use: "Use it in metabolic acidosis to tell a high-gap from a normal-gap cause, and to spot a second acid-base problem.",
      method: [
        "Anion gap = Na − (Cl + HCO₃)",
        "Corrected gap = gap + 2.5 × (4 − albumin in g/dL)",
        "Delta gap = gap − 12, using the corrected gap when albumin is given",
        "Delta ratio = delta gap ÷ (24 − HCO₃)",
        "Delta ratio below 0.4 normal-gap, 0.4 to below 0.8 mixed, 0.8 to 2 high-gap, above 2 high-gap plus metabolic alkalosis",
      ],
      cautions: [
        "Normal gap values differ between laboratories. This tool treats a gap above 12 as raised.",
        "Low albumin hides a raised gap, so enter albumin when you know it.",
        "The delta ratio is a guide and fails when the anion is poorly distributed or excretion changes.",
      ],
    },
    references: [{ text: "Oh MS, Carroll HJ. N Engl J Med. 1977;297(15):814-817.", url: "https://www.ncbi.nlm.nih.gov/pubmed/895822" }],
  },
  {
    slug: "bicarbonate-deficit",
    name: "Bicarbonate Deficit",
    description: "Total body bicarbonate deficit in metabolic acidosis, to size the replacement under consideration.",
    category: "nephrology",
    alsoIn: ["biochemistry", "critical-care", "pharmacology"],
    keywords: ["bicarbonate deficit", "metabolic acidosis", "sodium bicarbonate", "base deficit"],
    kind: "equation",
    fields: [num("weight", "Body weight", "weight", 0.3, 400), num("bicarbonate", "Serum bicarbonate", "electrolyte", 1, 40)],
    compute: ({ weight, bicarbonate }) => {
      if (bicarbonate >= NORMAL_BICARBONATE) return { value: 0, unit: "mEq", tone: "ok", verdict: "No deficit: bicarbonate is 24 or higher" };
      return {
        value: round(0.4 * weight * (NORMAL_BICARBONATE - bicarbonate), 0),
        unit: "mEq",
        tone: "info",
        verdict: "Estimated total body bicarbonate deficit",
        detail: "Bicarbonate is often given only in part, and acidosis usually improves as the cause is treated.",
      };
    },
    guide: {
      use: "Use it to estimate how much bicarbonate the body is short of, when replacement is being considered.",
      method: ["Deficit (mEq) = 0.4 × weight in kg × (24 − serum bicarbonate)"],
      cautions: ["It is a rough estimate, since the space bicarbonate spreads into grows as the acidosis worsens.", "Treating the cause matters more than correcting the number."],
    },
    references: [
      { text: "Kurtz I. Acid-Base Case Studies. 2nd ed. Trafford; 2004.", url: "https://books.google.com/books/about/Acid_Base_Case_Studies.html?id=7yoeWTBUfN0C" },
      { text: "Sabatini S, Kurtzman NA. J Am Soc Nephrol. 2009;20(4):692-695.", url: "https://pubmed.ncbi.nlm.nih.gov/18322160/" },
    ],
  },
  {
    slug: "bun-creatinine-ratio",
    name: "BUN to Creatinine Ratio",
    description: "Ratio of blood urea nitrogen to creatinine, used to help sort out the cause of a raised urea.",
    category: "nephrology",
    alsoIn: ["biochemistry", "physiology", "medicine"],
    keywords: ["bun creatinine ratio", "prerenal azotemia", "urea", "kidney function"],
    kind: "equation",
    fields: [num("bun", "Blood urea nitrogen", "bun", 1, 300), num("cr", "Serum creatinine", "creatinine", 0.1, 30)],
    compute: ({ bun, cr }) => {
      const ratio = round(bun / cr, 1);
      if (ratio < 10) return { value: ratio, tone: "caution", verdict: "Below the usual range of 10 to 20", detail: "Seen with low protein intake, liver disease or overhydration." };
      if (ratio <= 20) return { value: ratio, tone: "ok", verdict: "Within the usual range of 10 to 20" };
      return { value: ratio, tone: "caution", verdict: "Above 20: may point to prerenal azotemia", detail: "Consider causes of low kidney perfusion. Urea also rises with bleeding into the gut and a high protein load." };
    },
    guide: {
      use: "Use it as one part of the work-up of a raised urea or creatinine.",
      method: ["Ratio = BUN (mg/dL) ÷ creatinine (mg/dL)", "Usual range 10 to 20"],
      cautions: ["BUN is affected by things outside the kidney, so never judge kidney health on it alone.", "If urea is reported in mmol/L, the tool converts it to BUN."],
    },
    references: [{ text: "KDIGO 2012 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease. Kidney Int Suppl. 2013;3(1):1-150.", url: "https://kdigo.org/wp-content/uploads/2017/02/KDIGO_2012_CKD_GL.pdf" }],
  },
  {
    slug: "corrected-calcium",
    name: "Corrected Calcium for Albumin",
    description: "Adjusts total serum calcium for a low or high albumin, to estimate the calcium level when albumin is normal.",
    category: "endocrinology",
    alsoIn: ["biochemistry", "nephrology", "medicine", "critical-care"],
    keywords: ["corrected calcium", "albumin", "hypocalcemia", "hypercalcemia", "payne"],
    kind: "equation",
    fields: [
      num("calcium", "Total serum calcium", "calcium", 3, 20),
      num("albumin", "Serum albumin", "albumin", 0.5, 7),
      num("normal_albumin", "Reference albumin", "albumin", 3, 5.5, { initial: 4, hint: "4 g/dL (40 g/L) unless your laboratory differs" }),
    ],
    compute: ({ calcium, albumin, normal_albumin }) => {
      const corrected = round(0.8 * (normal_albumin - albumin) + calcium, 1);
      const rows: [string, string][] = [["In mmol/L", `${round(corrected * 0.2495, 2)} mmol/L`]];
      if (corrected < 8.5) return { value: corrected, unit: "mg/dL", tone: "caution", verdict: "Below the usual adult range", detail: "The usual range is about 8.5 to 10.5 mg/dL. Use your laboratory's range.", rows };
      if (corrected > 10.5) return { value: corrected, unit: "mg/dL", tone: "caution", verdict: "Above the usual adult range", detail: "The usual range is about 8.5 to 10.5 mg/dL. Use your laboratory's range.", rows };
      return { value: corrected, unit: "mg/dL", tone: "ok", verdict: "Within the usual adult range", detail: "The usual range is about 8.5 to 10.5 mg/dL. Use your laboratory's range.", rows };
    },
    guide: {
      use: "Use it when albumin is clearly low or high, so that total calcium is not misread.",
      method: ["Corrected calcium (mg/dL) = 0.8 × (reference albumin − albumin in g/dL) + measured calcium"],
      cautions: [
        "Ionised calcium is the better test when the result matters. Albumin changes do not alter it.",
        "Acid-base shifts change ionised calcium without changing total calcium.",
        "Paraproteins in myeloma can make calcium look high.",
      ],
    },
    references: [
      { text: "Payne RB, Little AJ, Williams RB, Milner JR. Br Med J. 1973;4(5893):643-646.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC1587636/" },
      { text: "Parent X, Spielmann C, Hanser AM. Ann Biol Clin (Paris). 2009;67(4):411-418.", url: "https://www.ncbi.nlm.nih.gov/pubmed/19654080/" },
    ],
  },
  {
    slug: "ckid-u25-egfr",
    name: "CKiD U25 eGFR for Children and Young Adults",
    description: "Estimated GFR from creatinine, cystatin C or both for people aged 1 to 25 years.",
    category: "nephrology",
    alsoIn: ["pediatrics", "physiology"],
    keywords: ["ckid u25", "egfr", "pediatric gfr", "cystatin c", "children", "young adults"],
    kind: "equation",
    fields: [
      pick("eq", "Equation", [["Creatinine", 0], ["Cystatin C", 1], ["Creatinine and cystatin C", 2]]),
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      num("age", "Age", "years", 1, 25.99, { hint: "1 to 25 years" }),
      num("ht", "Height", "height", 40, 220, { when: (v) => v.eq !== 1 }),
      num("cr", "Serum creatinine", "creatinine", 0.1, 30, { when: (v) => v.eq !== 1 }),
      num("cys", "Serum cystatin C", "ugPerMl", 0.2, 12, { when: (v) => v.eq !== 0, hint: "mg/L" }),
    ],
    compute: ({ eq, sex, age, ht, cr, cys }) => {
      const female = sex === 1;
      const creatinineK = female
        ? age < 12 ? 36.1 * 1.008 ** (age - 12) : age < 18 ? 36.1 * 1.023 ** (age - 12) : 41.4
        : age < 12 ? 39.0 * 1.008 ** (age - 12) : age < 18 ? 39.0 * 1.045 ** (age - 12) : 50.8;
      const cystatinK = female
        ? age < 12 ? 79.9 * 1.004 ** (age - 12) : age < 18 ? 79.9 * 0.974 ** (age - 12) : 68.3
        : age < 15 ? 87.2 * 1.011 ** (age - 15) : age < 18 ? 87.2 * 0.96 ** (age - 15) : 77.1;
      const fromCreatinine = () => (creatinineK * (ht / 100)) / cr;
      const fromCystatin = () => cystatinK / cys;
      if (eq === 0) return gfrOutcome(fromCreatinine(), [["Equation", "CKiD U25 creatinine"]]);
      if (eq === 1) return gfrOutcome(fromCystatin(), [["Equation", "CKiD U25 cystatin C"]]);
      return gfrOutcome((fromCreatinine() + fromCystatin()) / 2, [["Equation", "CKiD U25 creatinine and cystatin C, averaged"]]);
    },
    guide: {
      use: "Use it to follow kidney function in children and young adults with chronic kidney disease.",
      method: [
        "Creatinine: eGFR = k × height in m ÷ creatinine in mg/dL",
        "Cystatin C: eGFR = k ÷ cystatin C in mg/L",
        "Both: the average of the two",
        "k depends on sex and age. Each is a fixed number from age 18, and changes smoothly with age before that.",
      ],
      cautions: [
        "Built in children with chronic kidney disease. It may underestimate GFR when kidney function is normal.",
        "Creatinine is affected by low muscle mass and malnutrition. Cystatin C may suit those patients better.",
        "Not for acute kidney injury, because creatinine is not in a steady state.",
      ],
    },
    references: [
      { text: "Pierce CB, Muñoz A, Ng DK, Warady BA, Furth SL, Schwartz GJ. Kidney Int. 2021;99(4):948-956.", url: "https://pubmed.ncbi.nlm.nih.gov/33301749/" },
      { text: "Ng DK, Furth SL, Warady BA, et al. Am J Kidney Dis. 2022;80(2):174-185.", url: "https://pubmed.ncbi.nlm.nih.gov/34974031/" },
    ],
  },
  {
    slug: "cp-aki-risk",
    name: "Cisplatin-Associated AKI (CP-AKI) Risk Model",
    description: "Risk of moderate to severe kidney injury within 14 days of a first dose of intravenous cisplatin.",
    category: "nephrology",
    alsoIn: ["oncology", "pharmacology", "medicine"],
    keywords: ["cisplatin", "cp-aki", "acute kidney injury", "chemotherapy", "nephrotoxicity"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 100),
      yes("htn", "History of hypertension"),
      yes("db", "History of diabetes"),
      num("cis", "Cisplatin dose", "mg", 10, 1000, { hint: "Total dose of the cycle" }),
      num("scr", "Serum creatinine", "creatinine", 0.2, 10, { hint: "Latest value before cisplatin" }),
      num("alb", "Serum albumin", "albumin", 1, 6),
      num("mg", "Serum magnesium", "magnesium", 0.5, 5),
      num("hgb", "Haemoglobin", "haemoglobin", 3, 20),
      num("wbc", "White cell count", "cells", 0.1, 200),
      num("plt", "Platelet count", "cells", 5, 2000),
    ],
    compute: ({ age, htn, db, cis, scr, alb, mg, hgb, wbc, plt }) => {
      const linear =
        CPAKI_INTERCEPT +
        spline(age, CPAKI_AGE) -
        spline(mg, CPAKI_MG) -
        spline(hgb, CPAKI_HGB) +
        spline(wbc, CPAKI_WBC) -
        spline(alb, CPAKI_ALB) +
        spline(cis, CPAKI_CIS) +
        spline(plt, CPAKI_PLT) -
        spline(scr, CPAKI_SCR) +
        0.2739952 * htn +
        0.2528551 * db;
      return {
        value: round(logistic(linear), 1),
        unit: "%",
        tone: "info",
        verdict: "Estimated risk of cisplatin-associated AKI",
        detail: "Injury here means creatinine at least doubling, or kidney replacement therapy, within 14 days. As the risk rises, consider closer monitoring and whether another drug would do.",
      };
    },
    guide: {
      use: "Use it before the first dose of intravenous cisplatin, to plan monitoring and weigh alternatives.",
      method: [
        "Risk % = 100 ÷ (1 + e^−x)",
        "x starts at −3.686659, adds smooth curves for age, cisplatin dose, white cells and platelets, subtracts them for magnesium, haemoglobin, albumin and creatinine, and adds 0.274 for hypertension and 0.253 for diabetes.",
        "Each curve is a restricted cubic spline with five knots, in the units shown.",
      ],
      cautions: [
        "Built and checked on United States centres. The model's discrimination was modest (AUC about 0.75).",
        "It covers first-dose intravenous cisplatin and the primary model only.",
        "Use the latest laboratory values from before the dose.",
      ],
    },
    references: [{ text: "Gupta S, Glezerman IG, Hirsch JS, et al. BMJ. 2024;384:e077169.", url: "https://pubmed.ncbi.nlm.nih.gov/38538012/" }],
  },
  {
    slug: "ckd-epi-egfr",
    name: "CKD-EPI eGFR (2021, 2012, 2009)",
    description: "Estimated GFR from creatinine, cystatin C or both, with the 2021 race-free equations and the earlier ones for comparison.",
    category: "nephrology",
    alsoIn: ["physiology", "medicine", "pharmacology", "community-medicine"],
    keywords: ["ckd-epi", "egfr", "glomerular filtration rate", "cystatin c", "ckd staging", "creatinine"],
    kind: "equation",
    fields: [
      pick("calc", "Equation", [
        ["2021 CKD-EPI creatinine", 3],
        ["2021 CKD-EPI creatinine and cystatin C", 4],
        ["2009 CKD-EPI creatinine", 0],
        ["2012 CKD-EPI cystatin C", 1],
        ["2012 CKD-EPI creatinine and cystatin C", 2],
      ], { initial: 0 }),
      pick("gender", "Sex", [["Female", 0], ["Male", 1]]),
      num("age", "Age", "years", 18, 120),
      num("scr", "Serum creatinine", "creatinine", 0.1, 30, { when: (v) => v.calc !== 1 }),
      num("scys", "Serum cystatin C", "ugPerMl", 0.2, 12, { when: (v) => v.calc === 1 || v.calc === 2 || v.calc === 4, hint: "mg/L" }),
      pick("race", "Race", [["Black", 1], ["Non-black", 2]], { optional: true, when: (v) => v.calc === 0 || v.calc === 2, hint: "Optional. Used only by the older equations." }),
    ],
    compute: ({ calc, gender, age, scr, scys, race }) => {
      const female = gender === 0;
      const black = race === 1;
      const below = (x: number, k: number) => Math.min(x / k, 1);
      const above = (x: number, k: number) => Math.max(x / k, 1);
      const sexFactor = (factorFemale: number) => (female ? factorFemale : 1);
      const kappa = female ? 0.7 : 0.9;
      const cysBelow = scys === undefined ? 1 : below(scys, 0.8);
      const cysAbove = scys === undefined ? 1 : above(scys, 0.8);
      const crBelow = scr === undefined ? 1 : below(scr, kappa);
      const crAbove = scr === undefined ? 1 : above(scr, kappa);
      let egfr: number;
      let name: string;
      if (calc === 3) {
        egfr = 142 * crBelow ** (female ? -0.241 : -0.302) * crAbove ** -1.2 * 0.9938 ** age * sexFactor(1.012);
        name = "2021 creatinine";
      } else if (calc === 4) {
        egfr = 135 * crBelow ** (female ? -0.219 : -0.144) * crAbove ** -0.544 * cysBelow ** -0.323 * cysAbove ** -0.778 * 0.9961 ** age * sexFactor(0.963);
        name = "2021 creatinine and cystatin C";
      } else if (calc === 0) {
        egfr = (female ? 144 : 141) * crBelow ** (female ? -0.329 : -0.411) * crAbove ** -1.209 * 0.993 ** age * (black ? 1.159 : 1);
        name = "2009 creatinine";
      } else if (calc === 1) {
        egfr = 133 * cysBelow ** -0.499 * cysAbove ** -1.328 * 0.996 ** age * sexFactor(0.932);
        name = "2012 cystatin C";
      } else {
        egfr = (female ? 130 : 135) * crBelow ** (female ? -0.248 : -0.207) * crAbove ** -0.601 * cysBelow ** -0.375 * cysAbove ** -0.711 * 0.995 ** age * (black ? 1.08 : 1);
        name = "2012 creatinine and cystatin C";
      }
      return gfrOutcome(egfr, [["Equation", name]]);
    },
    guide: {
      use: "Use it to estimate kidney function in adults with stable chronic kidney disease. The 2021 creatinine equation is the usual choice, and the combined one confirms it.",
      method: [
        "2021 creatinine: 142 × (Scr/κ or 1, whichever is lower)^α × (Scr/κ or 1, whichever is higher)^−1.200 × 0.9938^age × 1.012 if female",
        "κ is 0.7 for women and 0.9 for men. α is −0.241 for women and −0.302 for men.",
        "Cystatin C and the 2009 and 2012 equations follow the same pattern with their own constants.",
        "Creatinine in mg/dL, cystatin C in mg/L.",
      ],
      cautions: [
        "Less accurate with unusual body size or muscle mass, pregnancy, and diabetes before kidney damage appears.",
        "Not for dialysis patients or for acute kidney injury.",
        "Stage CKD by eGFR and urine albumin together. Race is optional and only used by the older equations.",
      ],
    },
    references: [
      { text: "Inker LA, Eneanya ND, Coresh J, et al. N Engl J Med. 2021;385(19):1737-1749.", url: "https://pubmed.ncbi.nlm.nih.gov/34554658/" },
      { text: "Levey AS, Stevens LA, Schmid CH, et al. Ann Intern Med. 2009;150(9):604-612.", url: "https://www.ncbi.nlm.nih.gov/pubmed/19414839" },
      { text: "Inker LA, Schmid CH, Tighiouart H, et al. N Engl J Med. 2012;367(1):20-29.", url: "https://www.ncbi.nlm.nih.gov/pubmed/22762315" },
    ],
  },
  {
    slug: "cockcroft-gault",
    name: "Cockcroft-Gault Creatinine Clearance",
    description: "Creatinine clearance in mL/min for drug dosing, with ideal and adjusted body weight options when height is known.",
    category: "nephrology",
    alsoIn: ["pharmacology", "physiology", "medicine", "critical-care"],
    keywords: ["cockcroft-gault", "creatinine clearance", "crcl", "drug dosing", "ideal body weight", "renal dosing"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Female", 1], ["Male", 0]]),
      num("age", "Age", "years", 18, 120),
      num("weight", "Actual body weight", "weight", 20, 400),
      num("creatinine", "Serum creatinine", "creatinine", 0.1, 30),
      num("height", "Height", "height", 120, 230, { optional: true, hint: "Optional. Lets the tool pick the weight to use." }),
    ],
    compute: ({ sex, age, weight, creatinine, height }) => {
      const female = sex === 1;
      const clearance = (kg: number) => ((140 - age) * kg * (female ? 0.85 : 1)) / (72 * creatinine);
      const rows: [string, string][] = [["Using actual weight", `${round(clearance(weight), 0)} mL/min`]];
      if (height === undefined) return { value: round(clearance(weight), 0), unit: "mL/min", tone: "info", verdict: "Creatinine clearance by actual body weight", detail: "Add height to get a result adjusted for body size.", rows };
      const bmi = weight / (height / 100) ** 2;
      const ideal = (female ? 45.5 : 50) + 2.3 * (height / 2.54 - 60);
      const adjusted = ideal + 0.4 * (weight - ideal);
      rows.push(["Using ideal weight", `${round(clearance(ideal), 0)} mL/min`], ["Using adjusted weight", `${round(clearance(adjusted), 0)} mL/min`], ["Body mass index", `${round(bmi, 1)} kg/m²`]);
      const [kg, label] = bmi < 18.5 ? [weight, "actual"] : bmi < 25 ? [ideal, "ideal"] : [adjusted, "adjusted"];
      return { value: round(clearance(kg), 0), unit: "mL/min", tone: "info", verdict: `Creatinine clearance using ${label} body weight`, detail: "It tends to overestimate GFR. Follow the drug label or local policy for which figure to use.", rows };
    },
    guide: {
      use: "Use it where a drug label or protocol is written in terms of creatinine clearance.",
      method: [
        "CrCl = (140 − age) × weight in kg × 0.85 if female ÷ (72 × creatinine in mg/dL)",
        "Ideal weight (Devine) = 50 kg for men or 45.5 kg for women, plus 2.3 kg per inch over 60 inches",
        "Adjusted weight = ideal + 0.4 × (actual − ideal)",
        "With height: BMI under 18.5 uses actual weight, 18.5 to under 25 uses ideal, 25 or more uses adjusted.",
      ],
      cautions: [
        "Made in 1976 from mostly male hospital patients with non-standardised creatinine assays.",
        "Only for stable kidney function, and less reliable at extremes of weight.",
        "It gives mL/min, not mL/min/1.73 m², so it does not line up with eGFR staging.",
      ],
    },
    references: [
      { text: "Cockcroft DW, Gault MH. Nephron. 1976;16(1):31-41.", url: "https://www.ncbi.nlm.nih.gov/pubmed/1244564" },
      { text: "KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease. Kidney Int. 2024;105(4S):S117-S314.", url: "https://pubmed.ncbi.nlm.nih.gov/38490803/" },
    ],
  },
  {
    slug: "fena",
    name: "Fractional Excretion of Sodium (FENa)",
    description: "Separates prerenal from intrinsic kidney injury in oliguric acute kidney injury from paired blood and urine sodium and creatinine.",
    category: "nephrology",
    alsoIn: ["physiology", "medicine", "critical-care", "biochemistry"],
    keywords: ["fena", "fractional excretion of sodium", "prerenal", "acute tubular necrosis", "aki"],
    kind: "equation",
    fields: [
      num("sodium", "Serum sodium", "electrolyte", 90, 200),
      num("creatinine", "Serum creatinine", "creatinine", 0.1, 30),
      num("urine_sodium", "Urine sodium", "electrolyte", 1, 300),
      num("urine_creatinine", "Urine creatinine", "urineCreatinine", 1, 500),
    ],
    compute: ({ sodium, creatinine, urine_sodium, urine_creatinine }) => {
      const fena = (100 * creatinine * urine_sodium) / (sodium * urine_creatinine);
      const urineHint = urine_sodium < 20 ? "below 20: prerenal range" : urine_sodium <= 40 ? "20 to 40: in between" : "above 40: intrinsic range";
      const rows: [string, string][] = [["Urine sodium alone", `${urine_sodium} mmol/L, ${urineHint}`]];
      const value = round(fena, 2);
      if (fena < 1) return { value, unit: "%", tone: "caution", verdict: "Below 1%: favours a prerenal cause", detail: "Low effective kidney perfusion, such as low volume, heart failure or sepsis. Liver disease can also give a low value.", rows };
      if (fena <= 2) return { value, unit: "%", tone: "info", verdict: "1 to 2%: indeterminate", rows };
      return { value, unit: "%", tone: "elevated", verdict: "Above 2%: favours an intrinsic cause", detail: "Such as acute tubular necrosis, interstitial nephritis or glomerular disease.", rows };
    },
    guide: {
      use: "Use it in oliguria or acute kidney injury of unclear cause, to separate low perfusion from tubular injury.",
      method: ["FENa % = 100 × (serum creatinine × urine sodium) ÷ (serum sodium × urine creatinine)", "Below 1% prerenal, 1 to 2% indeterminate, above 2% intrinsic"],
      cautions: [
        "Validated only for oliguric AKI without diuretics, chronic kidney disease, obstruction or acute glomerular disease. Use FEUrea when a diuretic has been given.",
        "A value below 1% does not separate hepatorenal syndrome from other causes.",
        "Contrast injury often looks prerenal.",
      ],
    },
    references: [
      { text: "Espinel CH. JAMA. 1976;236(6):579-581.", url: "https://www.ncbi.nlm.nih.gov/pubmed/947239" },
      { text: "Miller TR, Anderson RJ, Linas SL, et al. Ann Intern Med. 1978;89(1):47-50.", url: "https://www.ncbi.nlm.nih.gov/pubmed/666184" },
    ],
  },
  {
    slug: "feurea",
    name: "Fractional Excretion of Urea (FEUrea)",
    description: "Helps tell prerenal azotemia from acute tubular necrosis, and works in patients who have taken diuretics.",
    category: "nephrology",
    alsoIn: ["physiology", "medicine", "critical-care", "biochemistry"],
    keywords: ["feurea", "fractional excretion of urea", "diuretics", "prerenal", "atn"],
    kind: "equation",
    fields: [
      num("bun", "Serum urea nitrogen", "bun", 1, 300, { hint: "Or serum urea in mmol/L" }),
      num("creatinine", "Serum creatinine", "creatinine", 0.1, 30),
      num("urine_urea", "Urine urea nitrogen", "bun", 10, 3000, { hint: "Same kind of unit as the serum value, or urea in mmol/L" }),
      num("urine_creatinine", "Urine creatinine", "urineCreatinine", 1, 500),
    ],
    compute: ({ bun, creatinine, urine_urea, urine_creatinine }) => {
      const value = round((100 * creatinine * urine_urea) / (bun * urine_creatinine), 1);
      if (value <= 35) return { value, unit: "%", tone: "caution", verdict: "35% or less: favours prerenal azotemia", detail: "Consider restoring effective circulating volume if it fits the picture." };
      if (value <= 50) return { value, unit: "%", tone: "info", verdict: "Between 35% and 50%: indeterminate" };
      return { value, unit: "%", tone: "elevated", verdict: "Above 50%: favours intrinsic kidney disease", detail: "Such as acute tubular necrosis. Look for the cause and stop nephrotoxic drugs." };
    },
    guide: {
      use: "Use it in acute kidney injury when a diuretic makes FENa unusable.",
      method: ["FEUrea % = 100 × (serum creatinine × urine urea) ÷ (serum urea × urine creatinine)", "35% or less prerenal, above 50% intrinsic, in between indeterminate"],
      cautions: [
        "Accuracy is only fair in studies, and lower than FENa when no diuretic was given. Treat it as an extra clue.",
        "Cardiorenal and hepatorenal states look prerenal even though the body is overloaded.",
        "Serum and urine urea must be in the same kind of unit. Rule out obstruction with imaging.",
      ],
    },
    references: [
      { text: "Kaplan AA, Kohn OF. Am J Nephrol. 1992;12(1-2):49-54.", url: "https://www.ncbi.nlm.nih.gov/pubmed/1415365" },
      { text: "Carvounis CP, Nisar S, Guro-Razuman S. Kidney Int. 2002;62(6):2223-2229.", url: "https://www.ncbi.nlm.nih.gov/pubmed/12427149" },
    ],
  },
  {
    slug: "free-water-deficit",
    name: "Free Water Deficit in Hypernatraemia",
    description: "Estimated litres of free water needed to bring a raised serum sodium down to a chosen target.",
    category: "nephrology",
    alsoIn: ["physiology", "biochemistry", "critical-care", "endocrinology"],
    keywords: ["free water deficit", "hypernatremia", "hypernatraemia", "total body water", "dehydration"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Female", 1], ["Male", 0]]),
      pick("age", "Age group", [["Child", 0], ["Adult", 1], ["Elderly", 2]]),
      num("weight", "Body weight", "weight", 1, 400),
      num("sodium", "Serum sodium", "electrolyte", 100, 200),
      num("sodium_desired", "Target sodium", "electrolyte", 120, 160, { initial: 140 }),
    ],
    compute: ({ sex, age, weight, sodium, sodium_desired }) => {
      const female = sex === 1;
      const fraction = age === 0 ? WATER_FRACTION.child : age === 1 ? (female ? WATER_FRACTION.adultFemale : WATER_FRACTION.adultMale) : female ? WATER_FRACTION.elderlyFemale : WATER_FRACTION.elderlyMale;
      if (sodium <= sodium_desired) return { value: 0, unit: "L", tone: "ok", verdict: "No free water deficit: sodium is at or below the target" };
      const deficit = fraction * weight * (sodium / sodium_desired - 1);
      return {
        value: round(deficit, 1),
        unit: "L",
        tone: "info",
        verdict: "Estimated free water deficit",
        detail: "Replace it orally or with a hypotonic fluid such as 5% dextrose, aiming to lower sodium by no more than about 10 mmol/L in the first 24 hours.",
        rows: [["Total body water", `${round(fraction * weight, 1)} L`]],
      };
    },
    guide: {
      use: "Use it for a patient with a high sodium who is not short of volume, to size the water needed.",
      method: ["Deficit (L) = total body water × (current sodium ÷ target sodium − 1)", "Total body water = fraction × weight. Fractions: child 0.6, adult man 0.6, adult woman 0.5, elderly man 0.5, elderly woman 0.45."],
      cautions: [
        "It ignores ongoing water losses, so recheck the sodium often.",
        "It can be off in patients whose weight has changed a lot through fluid.",
        "Lowering sodium too fast risks brain swelling.",
      ],
    },
    references: [{ text: "Adrogué HJ, Madias NE. N Engl J Med. 2000;342(20):1493-1499.", url: "https://www.ncbi.nlm.nih.gov/pubmed/10816188" }],
  },
  {
    slug: "friedewald-ldl",
    name: "Friedewald LDL Cholesterol Estimate",
    description: "Estimates LDL cholesterol from total cholesterol, HDL cholesterol and triglycerides on a fasting lipid profile.",
    category: "cardiology",
    alsoIn: ["biochemistry", "endocrinology", "medicine"],
    keywords: ["friedewald", "ldl", "ldl-c", "lipid profile", "cholesterol", "triglycerides"],
    kind: "equation",
    fields: [
      num("total_cholesterol", "Total cholesterol", "cholesterol", 50, 1000),
      num("hdl_cholesterol", "HDL cholesterol", "cholesterol", 5, 200),
      num("triglycerides", "Triglycerides", "triglycerides", 10, 5000),
    ],
    compute: ({ total_cholesterol, hdl_cholesterol, triglycerides }) => {
      if (hdl_cholesterol >= total_cholesterol) return { value: "Check values", tone: "caution", verdict: "HDL cholesterol cannot be as high as total cholesterol", detail: "Recheck what was typed." };
      if (triglycerides > 400) return { value: "Not reliable", tone: "caution", verdict: "Triglycerides above 400 mg/dL: the Friedewald estimate is not valid", detail: "Measure LDL directly, or use the Sampson equation." };
      const ldl = total_cholesterol - hdl_cholesterol - triglycerides / 5;
      if (ldl < 0) return { value: "Check values", tone: "caution", verdict: "The result would be negative", detail: "Recheck the values, or measure LDL directly." };
      const value = round(ldl, 0);
      const { tone, verdict, detail } = bandFor(value, LDL_BANDS);
      return { value, unit: "mg/dL", tone, verdict, detail };
    },
    guide: {
      use: "Use it when a direct LDL measurement is not available and the sample was taken fasting.",
      method: ["LDL-C = total cholesterol − HDL-C − triglycerides ÷ 5", "All in mg/dL", "Categories: below 100 optimal, 100 to 129 near optimal, 130 to 159 borderline high, 160 to 189 high, 190 or more very high"],
      cautions: [
        "Not valid above triglycerides of 400 mg/dL and unreliable at very high or very low cholesterol.",
        "It underestimates LDL when LDL is low. A direct measurement is better when the figure drives treatment.",
        "Category cut-offs are from ATP III. Treatment targets depend on overall cardiovascular risk.",
      ],
    },
    references: [
      { text: "Friedewald WT, Levy RI, Fredrickson DS. Clin Chem. 1972;18(6):499-502.", url: "https://pubmed.ncbi.nlm.nih.gov/4337382/" },
      { text: "NCEP ATP III. Third report of the expert panel on detection, evaluation and treatment of high blood cholesterol in adults. Circulation. 2002;106(25):3143-3421.", url: "https://pubmed.ncbi.nlm.nih.gov/12485966/" },
    ],
  },
  {
    slug: "igan-prediction-tool",
    name: "International IgA Nephropathy Prediction Tool",
    description: "Risk of a 50% fall in eGFR or kidney failure in adults with IgA nephropathy, at a chosen time after biopsy.",
    category: "nephrology",
    alsoIn: ["pathology", "medicine"],
    keywords: ["iga nephropathy", "igan", "mest", "oxford classification", "kidney failure", "prognosis"],
    kind: "equation",
    fields: [
      num("age", "Age at biopsy", "years", 18, 100),
      num("egfr", "eGFR at biopsy", "gfr", 5, 200),
      num("map", "Mean arterial pressure", "mmHg", 40, 200),
      num("protein", "Urine protein excretion (g/day)", "none", 0.01, 30),
      yes("m", "Mesangial hypercellularity (M1)"),
      yes("e", "Endocapillary hypercellularity (E1)"),
      yes("s", "Segmental glomerulosclerosis (S1)"),
      pick("t", "Tubular atrophy and interstitial fibrosis (T score)", [["T0", 0], ["T1", 1], ["T2", 2]]),
      yes("rasb", "On renin-angiotensin system blocker"),
      yes("immuno", "On immunosuppressive treatment"),
      num("months", "Months after biopsy", "months", 6, 180, { initial: 60, hint: "5 years (60 months) is the usual choice" }),
      pick("race", "Ethnicity", [["White", 1], ["Chinese", 2], ["Japanese", 3], ["Other", 4]], { optional: true, hint: "Optional. Leave blank for the model without ethnicity." }),
    ],
    compute: ({ age, egfr, map, protein, m, e, s, t, rasb, immuno, months, race }) => {
      const lnP = Math.log(protein);
      const t1 = t === 1 ? 1 : 0;
      const t2 = t === 2 ? 1 : 0;
      const u = (months + 0.1) / 100;
      const withRace = race !== undefined;
      let linear: number;
      let baseline: number;
      if (withRace) {
        const chinese = race === 2 ? (months <= 36 ? -0.396 : 0.818) : 0;
        const ethnicity = chinese + (race === 3 ? 0.408 : 0) + (race === 4 ? -0.431 : 0);
        linear =
          -0.351 * (Math.sqrt(egfr) - 8.8) - 0.0002 * (map - 97) - 0.093 * (lnP - 0.09) + 0.155 * m - 0.131 * e + 0.097 * s + 0.607 * t1 + 1.189 * t2 - 0.016 * (age - 38) +
          ethnicity + 0.246 * rasb - 0.225 * immuno + 0.006 * (map * lnP - 8.73) + 0.109 * t1 * lnP - 0.339 * t2 * lnP;
        baseline = 0.9964303 + 0.04392517 * u ** 0.5 - 0.1257002 * u;
      } else {
        linear =
          -0.32 * (Math.sqrt(egfr) - 8.8) + 0.002 * (map - 97) - 0.035 * (lnP - 0.09) + 0.201 * m - 0.035 * e + 0.084 * s + 0.7 * t1 + 1.237 * t2 - 0.017 * (age - 38) +
          0.118 * rasb - 0.266 * immuno + 0.004 * (map * lnP - 8.73) + 0.101 * t1 * lnP - 0.321 * t2 * lnP + 0.166 * rasb * lnP;
        baseline = 1.0003754 - 0.1131641 * u ** 2 + 0.0964763 * u ** 2 * Math.log(u);
      }
      const risk = clamp(100 * (1 - baseline ** Math.exp(linear)), 0, 100);
      return {
        value: round(risk, 1),
        unit: "%",
        tone: "info",
        verdict: `Risk of a 50% fall in eGFR or kidney failure by ${months} months`,
        detail: "Use it to guide talks about prognosis and treatment. All patients still need optimised supportive care.",
        rows: [["Model used", withRace ? "With ethnicity" : "Without ethnicity"]],
      };
    },
    guide: {
      use: "Use it around the time of biopsy in an adult with IgA nephropathy, before treatment starts.",
      method: [
        "x = sum of coefficient × transformed value. Examples: −0.32 × (√eGFR − 8.8), −0.017 × (age − 38), and interaction terms with ln(protein).",
        "Risk % = 100 × (1 − S₀(t)^e^x), where S₀(t) is a baseline curve of time in months.",
        "The model without ethnicity is used unless an ethnicity is chosen.",
      ],
      cautions: [
        "Adults only. Built for use at the time of biopsy, and less reliable later in the disease.",
        "The model without ethnicity has performed at least as well, and many studies prefer it.",
        "The Chinese ethnicity term changes at 36 months, as the published tool does.",
      ],
    },
    references: [
      { text: "Barbour SJ, Coppo R, Zhang H, et al. JAMA Intern Med. 2019;179(7):942-952.", url: "https://pubmed.ncbi.nlm.nih.gov/30980653/" },
      { text: "Zhang J, Huang B, Liu Z, et al. Clin J Am Soc Nephrol. 2020;15(8):1112-1120.", url: "https://pubmed.ncbi.nlm.nih.gov/32616496/" },
    ],
  },
  {
    slug: "kidney-failure-risk-equation",
    name: "Kidney Failure Risk Equation (8-variable, 5-year)",
    description: "Five-year probability of kidney failure in chronic kidney disease, from eGFR, urine albumin and routine blood tests.",
    category: "nephrology",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["kfre", "kidney failure risk", "ckd progression", "tangri", "dialysis", "eight variable"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      pick("sex", "Sex", [["Female", 0], ["Male", 1]]),
      pick("region", "Region", [["North America", 0], ["Outside North America", 1]]),
      num("egfr", "eGFR", "gfr", 1, 120),
      num("acr", "Urine albumin to creatinine ratio", "acr", 1, 50000),
      num("alb", "Serum albumin", "albumin", 1, 6),
      num("p", "Serum phosphate", "phosphate", 1, 15),
      num("bc", "Serum bicarbonate", "electrolyte", 5, 45),
      num("ca", "Serum calcium", "calcium", 5, 15),
    ],
    compute: ({ age, sex, region, egfr, acr, alb, p, bc, ca }) => {
      const linear =
        -0.1992 * (age / 10 - 7.036) + 0.1602 * (sex - 0.5642) - 0.4919 * (egfr / 5 - 7.222) + 0.3364 * (Math.log(acr) - 5.137) - 0.3441 * (alb - 3.997) +
        0.2604 * (p - 3.916) - 0.07354 * (bc - 25.57) - 0.2228 * (ca - 9.355);
      const baseline = region === 0 ? 0.9096 : 0.9245;
      return {
        value: round(100 * (1 - baseline ** Math.exp(linear)), 1),
        unit: "%",
        tone: "info",
        verdict: "Estimated 5-year risk of kidney failure",
        detail: "Lower-risk patients may do well in primary care, and higher-risk patients tend to benefit from nephrology care.",
      };
    },
    guide: {
      use: "Use it in adults with CKD to judge how likely they are to need dialysis or a transplant within five years.",
      method: [
        "Linear predictor: −0.1992 per 10 years of age above 70.4, +0.1602 for male sex (centred at 0.5642), −0.4919 per 5 units of eGFR above 36.1, +0.3364 per unit of ln(ACR) above 5.137.",
        "Continue with −0.3441 per g/dL of albumin above 3.997, +0.2604 per mg/dL of phosphate above 3.916, −0.07354 per mmol/L of bicarbonate above 25.57, and −0.2228 per mg/dL of calcium above 9.355.",
        "Let x be e raised to that sum.",
        "Risk = 1 − S^x, with S = 0.9096 for North America and 0.9245 elsewhere.",
        "Units: albumin g/dL, phosphate and calcium mg/dL, bicarbonate mmol/L, ACR mg/g.",
      ],
      cautions: [
        "Built in nephrology clinic patients, so it may not hold in people who are acutely unwell.",
        "The baseline survival figures were taken from a published online tool and could not be re-checked against the paper in this build.",
        "Treat the number as a guide for referral and planning, not a prediction for the individual.",
      ],
    },
    references: [
      { text: "Tangri N, Stevens LA, Griffith J, et al. JAMA. 2011;305(15):1553-1559.", url: "https://pubmed.ncbi.nlm.nih.gov/21482743/" },
      { text: "Tangri N, Grams ME, Levey AS, et al. JAMA. 2016;315(2):164-174.", url: "https://www.ncbi.nlm.nih.gov/pubmed/26757465" },
    ],
  },
];

export default calcs;
