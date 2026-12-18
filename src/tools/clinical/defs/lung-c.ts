/** Lung calculators, part C: postoperative respiratory failure, lung nodules, peak flow, PASS. */
import { heading, logistic, num, pick, round, sum, yes } from "../kit";
import type { Calc, Outcome } from "../types";

// Gupta 2011 model: intercept, and the log-odds contribution of each answer.
const GUPTA_INTERCEPT = -1.7397;

// Mayo model (Swensen 1997) and its PET extension (Herder 2005).
const MAYO = { age: 0.0391, diameter: 0.1274, smoker: 0.7917, cancer: 1.3388, upperLobe: 0.7838, spiculation: 1.0407, constant: -6.8272 };
const MAYO_PET = { constant: -4.739, mayo: 3.691, faint: 2.322, moderate: 4.617, intense: 4.771 };
const PET_UPTAKE_TERMS = [0, 0, MAYO_PET.faint, MAYO_PET.moderate, MAYO_PET.intense] as const;

// Hankinson 1999, NHANES III: PEF (L/s) = intercept + a × age + b × age² + c × height(cm)². The young set applies to ages 8 to 17 in females and 8 to 19 in males; the adult set starts at 18 and 20.
type PefRow = readonly [intercept: number, age: number, ageSquared: number, heightSquared: number];
type PefSet = { under20: PefRow; adult: PefRow };
// Index: sex (0 female, 1 male), then race (0 Caucasian, 1 African-American, 2 Mexican-American).
const PEF_TABLE: readonly (readonly PefSet[])[] = [
  [
    { under20: [-3.6181, 0.60644, -0.016846, 1.8623e-4], adult: [0.9267, 0.06929, -0.001031, 1.8623e-4] },
    { under20: [-1.2398, 0.16375, 0, 1.9746e-4], adult: [1.3597, 0.03458, -8.47e-4, 1.9746e-4] },
    { under20: [-3.2549, 0.47495, -0.013193, 2.2203e-4], adult: [0.2401, 0.06174, -0.001023, 2.2203e-4] },
  ],
  [
    { under20: [-0.5962, -0.12357, 0.013135, 2.4962e-4], adult: [1.0523, 0.08272, -0.001301, 2.4962e-4] },
    { under20: [-0.2684, -0.28016, 0.018202, 2.7333e-4], adult: [2.2257, -0.04082, 0, 2.7333e-4] },
    { under20: [-0.9537, -0.19602, 0.014497, 3.0243e-4], adult: [0.087, 0.0658, -0.001195, 3.0243e-4] },
  ],
];
const LITRES_PER_SECOND_TO_PER_MINUTE = 60;
const pefChildFormula = (heightCm: number) => (heightCm - 100) * 5 + 100;

function expectedPeakFlow(age: number, heightCm: number, sex: number | undefined, race: number | undefined): number {
  if (age < 8 || sex === undefined || race === undefined) return pefChildFormula(heightCm);
  if (race <= 2) {
    const [intercept, byAge, byAgeSquared, byHeightSquared] = PEF_TABLE[sex][race][age < (sex === 0 ? 18 : 20) ? "under20" : "adult"];
    return (intercept + byAge * age + byAgeSquared * age ** 2 + byHeightSquared * heightCm ** 2) * LITRES_PER_SECOND_TO_PER_MINUTE;
  }
  if (age < 18) return pefChildFormula(heightCm);
  const metres = heightCm / 100;
  // Knudson 1983, adults of other ethnicity
  const litresPerSecond = sex === 1 ? metres * 5.48 + 1.58 - age * 0.041 : metres * 3.72 + 2.24 - age * 0.03;
  return litresPerSecond * LITRES_PER_SECOND_TO_PER_MINUTE;
}

type NoduleAdvice = { value: string; tone: Outcome["tone"]; verdict: string };
const NO_FOLLOW_UP: NoduleAdvice = { value: "No follow-up", tone: "ok", verdict: "No routine follow-up" };
const OPTIONAL_CT: NoduleAdvice = { value: "Optional CT", tone: "caution", verdict: "Optional CT at 12 months" };
const advice = (verdict: string, tone: Outcome["tone"] = "elevated"): NoduleAdvice => ({ value: "CT follow-up", tone, verdict });
const WORK_UP: NoduleAdvice = { value: "Work-up", tone: "alarm", verdict: "Consider CT at 3 months, PET/CT or tissue sampling" };

// Fleischner 2017. Solid nodules by [risk][size]; multiple solid by [risk][size]; subsolid by case.
const SOLID_SINGLE: readonly (readonly NoduleAdvice[])[] = [
  [NO_FOLLOW_UP, advice("CT at 6 to 12 months, then consider CT at 18 to 24 months"), WORK_UP],
  [OPTIONAL_CT, advice("CT at 6 to 12 months, then CT at 18 to 24 months"), WORK_UP],
];
const SOLID_MULTIPLE: readonly (readonly NoduleAdvice[])[] = [
  [NO_FOLLOW_UP, advice("CT at 3 to 6 months, then consider CT at 18 to 24 months"), advice("CT at 3 to 6 months, then consider CT at 18 to 24 months")],
  [OPTIONAL_CT, advice("CT at 3 to 6 months, then CT at 18 to 24 months"), advice("CT at 3 to 6 months, then CT at 18 to 24 months")],
];
const GROUND_GLASS_SINGLE = [NO_FOLLOW_UP, advice("CT at 6 to 12 months to confirm it persists, then CT every 2 years until 5 years", "caution")] as const;
const PART_SOLID_SINGLE = [NO_FOLLOW_UP, advice("CT at 3 to 6 months to confirm it persists. If unchanged and the solid part stays under 6 mm, yearly CT for 5 years")] as const;
const SUBSOLID_MULTIPLE = [
  advice("CT at 3 to 6 months. If stable, consider CT at 2 and 4 years", "caution"),
  advice("CT at 3 to 6 months, then manage by the most suspicious nodule"),
] as const;

const calcs: Calc[] = [
  {
    slug: "gupta-postoperative-respiratory-failure",
    name: "Gupta Postoperative Respiratory Failure Risk",
    description: "Risk of ventilation beyond 48 hours or unplanned reintubation within 30 days of surgery, from five preoperative factors.",
    category: "anesthesia",
    alsoIn: ["surgery", "pulmonology", "critical-care"],
    keywords: ["gupta", "postoperative respiratory failure", "preoperative risk", "mechanical ventilation", "reintubation", "asa class"],
    kind: "equation",
    fields: [
      pick("status", "Functional status", [["Independent", 0], ["Partly dependent", 0.7678], ["Fully dependent", 1.4046]], { initial: 0 }),
      pick(
        "class1",
        "ASA physical status",
        [
          ["1: healthy", -3.5265],
          ["2: mild systemic disease", -2.0008],
          ["3: severe systemic disease", -0.6201],
          ["4: severe disease that threatens life", 0.2441],
          ["5: moribund, not expected to live without surgery", 0],
        ],
        { initial: 0 },
      ),
      pick(
        "sepsis",
        "Sepsis before surgery",
        [["None", -0.784], ["Systemic inflammatory response (SIRS)", 0], ["Sepsis", 0.2752], ["Septic shock", 0.9035]],
        { initial: 0 },
      ),
      yes("emergency", "Emergency operation", 0, { no: -0.5739 }),
      pick(
        "procedure",
        "Type of procedure",
        [
          ["Anorectal", -1.353],
          ["Aortic", 1.0781],
          ["Bariatric", -1.0112],
          ["Brain", 0.7336],
          ["Breast", -2.6462],
          ["Cardiac", 0.2744],
          ["Ear, nose and throat (not thyroid or parathyroid)", 0.106],
          ["Oesophagus, stomach, liver, pancreas or bile ducts", 0.9694],
          ["Gallbladder, appendix, adrenal or spleen", -0.5668],
          ["Hernia (ventral, inguinal, femoral)", 0],
          ["Intestinal", 0.5737],
          ["Neck (thyroid or parathyroid)", -0.5271],
          ["Obstetric or gynaecological", -1.2431],
          ["Orthopaedic and non-vascular limb", -0.8577],
          ["Other abdominal", 0.2416],
          ["Peripheral vascular", -0.2389],
          ["Skin", -0.3206],
          ["Spine", -0.522],
          ["Thoracic, not oesophageal (lung, mediastinum)", 0.6715],
          ["Vein", -2.008],
          ["Urological", 0.3093],
        ],
      ),
    ],
    compute: ({ status, class1, sepsis, emergency, procedure }) => {
      const logOdds = GUPTA_INTERCEPT + sum({ status, class1, sepsis, emergency, procedure });
      return {
        value: round(logistic(logOdds), 2),
        unit: "%",
        tone: "info",
        verdict: "Estimated risk of postoperative respiratory failure",
        detail: "Respiratory failure means ventilation for more than 48 hours after surgery, or unplanned intubation within 30 days.",
      };
    },
    guide: {
      use: "Use it before surgery to estimate respiratory failure risk, and to plan monitoring, optimisation and the level of postoperative care.",
      method: ["Add the log-odds values of the chosen answers to the intercept of −1.7397.", "Risk (%) = 100 × e^x ÷ (1 + e^x), where x is that sum."],
      cautions: [
        "The published model has no risk bands. Judge the figure against the patient and the operation.",
        "Built from a US surgical quality database. It may not fit every setting.",
        "Coefficients are those of the published model, kept to four decimals.",
      ],
    },
    references: [{ text: "Gupta H, Gupta PK, Fang X, et al. Chest. 2011;140(5):1207-1215.", url: "https://pubmed.ncbi.nlm.nih.gov/21757571/" }],
  },
  {
    slug: "mayo-clinic-spn-malignancy-risk",
    name: "Solitary Pulmonary Nodule Malignancy Risk (Mayo Clinic Model)",
    description: "Chance that a solitary lung nodule seen on imaging is malignant, from six clinical and imaging features, with optional PET.",
    category: "pulmonology",
    alsoIn: ["oncology", "radiology", "surgery"],
    keywords: ["spn", "solitary pulmonary nodule", "mayo clinic model", "lung nodule", "malignancy risk", "swensen", "fdg-pet"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 100),
      num("diameter", "Nodule diameter", "mm", 4, 30, { hint: "The model covers 4 to 30 mm" }),
      yes("smoker", "Current or former smoker"),
      yes("cancer", "Extrathoracic cancer 5 or more years ago"),
      yes("lobe", "Nodule in an upper lobe"),
      yes("spiculation", "Spiculated edge"),
      pick("pet1", "FDG-PET result", [["PET not done", 0], ["No uptake", 1], ["Faint uptake", 2], ["Moderate uptake", 3], ["Intense uptake", 4]], { initial: 0 }),
    ],
    compute: ({ age, diameter, smoker, cancer, lobe, spiculation, pet1 }) => {
      const x = MAYO.age * age + MAYO.diameter * diameter + MAYO.smoker * smoker + MAYO.cancer * cancer + MAYO.upperLobe * lobe + MAYO.spiculation * spiculation + MAYO.constant;
      const clinical = logistic(x) / 100;
      const probability = pet1 === 0 ? clinical * 100 : logistic(MAYO_PET.constant + MAYO_PET.mayo * clinical + PET_UPTAKE_TERMS[pet1]);
      const rows: [string, string][] = pet1 === 0 ? [] : [["Without PET", `${round(clinical * 100, 1)}%`]];
      const [tone, detail]: [Outcome["tone"], string] =
        probability < 2
          ? ["ok", "In one decision study, watchful waiting suited probabilities below 2%."]
          : probability <= 20
            ? ["caution", "In that study, biopsy was favoured at 2 to 20%."]
            : probability <= 70
              ? ["elevated", "The study set no single approach between 20 and 70%."]
              : ["alarm", "In that study, surgery was favoured above 70%."];
      return { value: round(probability, 1), unit: "%", tone, verdict: pet1 === 0 ? "Estimated chance the nodule is malignant" : "Estimated chance of malignancy, adjusted for PET", detail, rows };
    },
    guide: {
      use: "Use it for a solitary lung nodule of 4 to 30 mm to put a number on malignancy risk before choosing follow-up, biopsy or resection.",
      method: [
        "x = −6.8272 + 0.0391 per year of age + 0.1274 per mm of diameter. Add 0.7917 (smoker), 1.3388 (past cancer), 0.7838 (upper lobe), 1.0407 (spiculated).",
        "Risk = 1 ÷ (1 + e^−x).",
        "With PET: y = −4.739 + 3.691 × risk (as a decimal) + 2.322 (faint), 4.617 (moderate) or 4.771 (intense); no uptake adds nothing. PET risk = 1 ÷ (1 + e^−y).",
      ],
      cautions: [
        "Not for people with past lung cancer, or an extrathoracic cancer found within 5 years of the nodule.",
        "Built on chest x-ray findings. CT features and newer models may do better.",
        "The decision thresholds come from one study and are not universal rules.",
      ],
    },
    references: [
      { text: "Swensen SJ, Silverstein MD, Ilstrup DM, Schleck CD, Edell ES. Arch Intern Med. 1997;157(8):849-855.", url: "https://pubmed.ncbi.nlm.nih.gov/9129544/" },
      { text: "Herder GJ, van Tinteren H, Golding RP, et al. Chest. 2005;128(4):2490-2496.", url: "https://pubmed.ncbi.nlm.nih.gov/16236914/" },
      { text: "Gould MK, Sanders GD, Barnett PG, et al. Ann Intern Med. 2003;138(9):724-735." },
    ],
  },
  {
    slug: "expected-peak-expiratory-flow",
    name: "Expected Peak Expiratory Flow (Peak Flow)",
    description: "Expected peak flow for age, height, sex and ethnicity, and the zone of a measured value, for ages 5 to 80.",
    category: "pulmonology",
    alsoIn: ["physiology", "pediatrics", "medicine"],
    keywords: ["peak flow", "pefr", "peak expiratory flow", "asthma zones", "nhanes iii", "predicted"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 5, 80),
      num("height", "Height", "height", 90, 220),
      pick("race", "Race or ethnicity", [["Caucasian", 0], ["African-American", 1], ["Mexican-American", 2], ["Other", 3]], {
        when: (v) => v.age >= 8,
        hint: "The reference equations are defined by these groups",
      }),
      pick("sex", "Sex", [["Female", 0], ["Male", 1]], { when: (v) => v.age >= 8 }),
      num("apfr", "Measured peak flow", "none", 30, 900, { optional: true, hint: "In L/min. Optional: gives the zone" }),
    ],
    compute: ({ age, height, race, sex, apfr }) => {
      const expected = expectedPeakFlow(age, height, sex, race);
      if (apfr === undefined) return { value: round(expected), unit: "L/min", tone: "info", verdict: "Expected peak flow for these details" };
      const percent = (100 * apfr) / expected;
      const rows: [string, string][] = [["Percent of expected", `${round(percent)}%`]];
      if (percent > 80) return { value: round(expected), unit: "L/min", tone: "ok", verdict: "Green zone", detail: "Above 80% of expected.", rows };
      if (percent >= 50) return { value: round(expected), unit: "L/min", tone: "caution", verdict: "Yellow zone", detail: "50 to 80% of expected. Needs a closer look and often more treatment.", rows };
      return { value: round(expected), unit: "L/min", tone: "alarm", verdict: "Red zone", detail: "Below 50% of expected. Needs urgent treatment.", rows };
    },
    guide: {
      use: "Use it when the patient's own best peak flow is unknown, to judge a measured peak flow in asthma.",
      method: [
        "Age 5 to 7 (or 8 to 17 of other ethnicity): (height in cm − 100) × 5 + 100.",
        "Age 8 to 80, Caucasian, African-American or Mexican-American: the NHANES III regression on age, age² and height².",
        "Adults of other ethnicity: men (5.48 × height in m + 1.58 − 0.041 × age) × 60, women (3.72 × height in m + 2.24 − 0.03 × age) × 60.",
        "Zones: above 80% green, 50 to 80% yellow, below 50% red.",
      ],
      cautions: [
        "The equations need an ethnic group because of how they were built. Treat the result as an estimate.",
        "Compare with the patient's personal best whenever it is known.",
        "Peak flow is one part of the picture. Also look at rate, breath sounds, alertness and use of accessory muscles.",
      ],
    },
    references: [
      { text: "Hankinson JL, Odencrantz JR, Fedan KB. Am J Respir Crit Care Med. 1999;159(1):179-187.", url: "https://pubmed.ncbi.nlm.nih.gov/9872837/" },
      { text: "Knudson RJ, Lebowitz MD, Holberg CJ, Burrows B. Am Rev Respir Dis. 1983;127(6):725-734.", url: "https://pubmed.ncbi.nlm.nih.gov/6859656/" },
    ],
  },
  {
    slug: "fleischner-pulmonary-nodule-guidelines",
    name: "Fleischner Society Guidelines for Incidental Pulmonary Nodules",
    description: "Follow-up advice for a solid or subsolid lung nodule found by chance on CT in an adult aged 35 or over.",
    category: "radiology",
    alsoIn: ["pulmonology", "oncology", "medicine"],
    keywords: ["fleischner", "incidental pulmonary nodule", "lung nodule", "ground glass", "part solid", "ct follow-up"],
    kind: "criteria",
    fields: [
      pick("nodule", "Nodule type", [["Solid", 0], ["Subsolid", 1]]),
      pick("type", "Number of nodules", [["Single", 0], ["Multiple", 1]]),
      pick("level", "Risk of cancer", [["Low", 0], ["High", 1]], {
        when: (v) => v.nodule === 0,
        hint: "Clinical judgement: size, shape, location, growth, emphysema or fibrosis, age, sex, family history, smoking and other exposures",
      }),
      pick("features", "Subsolid type", [["Ground glass", 0], ["Part solid", 1]], { when: (v) => v.nodule === 1 && v.type === 0 }),
      pick("size1", "Size", [["Under 6 mm (under 100 mm³)", 0], ["6 to 8 mm (100 to 250 mm³)", 1], ["Over 8 mm (over 250 mm³)", 2]], {
        when: (v) => v.nodule === 0,
        hint: "Mean of long and short axes, to the nearest millimetre",
      }),
      pick("size2", "Size", [["Under 6 mm (under 100 mm³)", 0], ["6 mm or more (100 mm³ or more)", 1]], { when: (v) => v.nodule === 1 }),
    ],
    compute: ({ nodule, type, level, features, size1, size2 }): Outcome => {
      const table = nodule === 0 ? (type === 0 ? SOLID_SINGLE : SOLID_MULTIPLE)[level][size1] : type === 1 ? SUBSOLID_MULTIPLE[size2] : (features === 0 ? GROUND_GLASS_SINGLE : PART_SOLID_SINGLE)[size2];
      return { ...table, detail: "For incidental nodules in adults aged 35 or over. If several nodules are present, use the most suspicious one." };
    },
    guide: {
      use: "Use it for a nodule found by chance on CT in an adult aged 35 or over, to choose the follow-up interval.",
      method: ["Choose solid or subsolid, and single or multiple.", "For solid nodules add the risk level and the size. For single subsolid nodules add ground glass or part solid, and the size.", "Read the advice from the matching row of the 2017 table."],
      cautions: [
        "Not for lung cancer screening, known cancer or weakened immunity.",
        "Under 35, manage case by case: infection is likelier than cancer, so limit repeat CT.",
        "A part-solid nodule with a solid part of 6 mm or more is suspicious and needs more than routine follow-up.",
      ],
    },
    references: [{ text: "MacMahon H, Naidich DP, Goo JM, et al. Radiology. 2017;284(1):228-243.", url: "https://doi.org/10.1148/radiol.2017161659" }],
  },
  {
    slug: "pediatric-asthma-severity-score",
    name: "Pediatric Asthma Severity Score (PASS)",
    description: "Three-item bedside score of asthma exacerbation severity in children aged 1 to 18, from wheeze, work of breathing and expiration.",
    category: "pediatrics",
    alsoIn: ["pulmonology", "critical-care", "medicine"],
    keywords: ["pass", "pediatric asthma severity score", "asthma exacerbation", "children", "emergency department"],
    kind: "score",
    fields: [
      pick("wheezing", "Wheeze", [["None or mild", 0], ["Moderate", 1], ["Severe, or silent from poor air movement", 2]], { initial: 0 }),
      pick("amu", "Work of breathing", [["Normal or mildly increased", 0], ["Moderate", 1], ["Severe", 2]], { initial: 0, hint: "Accessory muscle use and retractions" }),
      pick("exp", "Length of expiration", [["Normal or mildly prolonged", 0], ["Moderately prolonged", 1], ["Severely prolonged", 2]], { initial: 0, hint: "Expiration compared with inspiration" }),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Below the cut-off of 2" },
      { upTo: Infinity, tone: "caution", verdict: "At or above the cut-off of 2", detail: "Flags a child who may need admission or a higher level of care. Rescore after treatment." },
    ],
    guide: {
      use: "Use it in children aged 1 to 18 with an asthma exacerbation, at arrival and again after treatment, to follow the trend.",
      method: ["Score wheeze, work of breathing and length of expiration from 0 to 2 each.", "The total runs from 0 to 6. A total of 2 or more is the cut-off used to flag possible higher-level care."],
      cautions: [
        "Work of breathing is part of the score and also drives the decision to admit, so the score may overstate its own value.",
        "The cut-off was taken from a secondary summary of the original study. Confirm it against local pathways.",
      ],
    },
    references: [
      { text: "Gorelick MH, Stevens MW, Schultz T, Scribano PV. Acad Emerg Med. 2004;11(1):10-18.", url: "https://pubmed.ncbi.nlm.nih.gov/14709423/" },
      { text: "Gouin S, Robidas I, Gravel J, et al. Acad Emerg Med. 2010;17(6):598-603.", url: "https://pubmed.ncbi.nlm.nih.gov/20624139/" },
    ],
  },
];

export default calcs;
