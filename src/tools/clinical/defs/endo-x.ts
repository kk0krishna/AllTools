import { banded, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc } from "../types";

// SCORE2-Diabetes (SCORE2-Diabetes Working Group 2023). Index 0 is men, 1 is women.
const S2D = {
  age: [0.5368, 0.6624],
  smoking: [0.4774, 0.6139],
  sbp: [0.1322, 0.1421],
  diabetes: [0.6457, 0.8096],
  totalCholesterol: [0.1102, 0.1127],
  hdl: [-0.1087, -0.1568],
  smokingByAge: [-0.0672, -0.1122],
  sbpByAge: [-0.0268, -0.0167],
  diabetesByAge: [-0.0983, -0.1272],
  totalCholesterolByAge: [-0.0181, -0.02],
  hdlByAge: [0.0095, 0.0186],
  ageAtDiagnosis: [-0.0998, -0.118],
  hba1c: [0.0955, 0.1173],
  egfr: [-0.0591, -0.064],
  egfrSquared: [0.0058, 0.0062],
  hba1cByAge: [-0.0134, -0.0196],
  egfrByAge: [0.0115, 0.0169],
  baselineSurvival: [0.9605, 0.9776],
} as const;

/** Calibration scales by risk region (low, moderate, high, very high): [men scale 1, men scale 2, women scale 1, women scale 2]. */
const S2D_SCALES: readonly (readonly [number, number, number, number])[] = [
  [-0.5699, 0.7476, -0.738, 0.7019],
  [-0.1565, 0.8009, -0.3143, 0.7701],
  [0.3207, 0.936, 0.571, 0.9369],
  [0.5836, 0.8294, 0.9412, 0.8329],
];

const MGDL_PER_MMOL_CHOLESTEROL = 38.67;
const IFCC_SLOPE = 10.929;
const IFCC_OFFSET = 2.15;
const MGDL_PER_MMOL_GLUCOSE = 18.016;
const HOMA_DIVISOR = 405;
const HOMA_CUTOFF = 2.5;

const BWPS_BANDS: Band[] = [
  { upTo: 24, tone: "ok", verdict: "Thyroid storm unlikely" },
  { upTo: 44, tone: "caution", verdict: "Suggests impending thyroid storm", detail: "Treat as a possible storm and look for the trigger." },
  { upTo: Infinity, tone: "alarm", verdict: "Highly suggestive of thyroid storm", detail: "Treat urgently in a monitored setting. Thyroid storm is a clinical diagnosis." },
];

const FINDRISC_BANDS: (Band & { men: string; women: string })[] = [
  { upTo: 3, tone: "ok", verdict: "Very low risk", men: "0.3%", women: "0.1%" },
  { upTo: 8, tone: "ok", verdict: "Low risk", men: "0.8%", women: "0.4%" },
  { upTo: 12, tone: "caution", verdict: "Moderate risk", men: "2.6%", women: "2.2%" },
  { upTo: 20, tone: "elevated", verdict: "High risk", men: "23.1%", women: "14.1%" },
  { upTo: Infinity, tone: "alarm", verdict: "Very high risk", men: "about 50%", women: "about 50%" },
];

function score2Diabetes(v: Record<string, number>): { risk: number; uncalibrated: number } {
  const i = v.sex; // 0 men, 1 women
  const cage = (v.age - 60) / 5;
  const csbp = (v.sbp - 120) / 20;
  const ctchol = v.tc / MGDL_PER_MMOL_CHOLESTEROL - 6;
  const chdl = (v.hdl / MGDL_PER_MMOL_CHOLESTEROL - 1.3) / 0.5;
  const cagediab = (v.age_diab - 50) / 5;
  const hba1cMmolMol = IFCC_SLOPE * (v.a1c - IFCC_OFFSET);
  const ca1c = (hba1cMmolMol - 31) / 9.34;
  const cegfr = (Math.log(v.egfr) - 4.5) / 0.15;
  const x =
    S2D.age[i] * cage + S2D.smoking[i] * v.smoking + S2D.sbp[i] * csbp + S2D.diabetes[i] + S2D.totalCholesterol[i] * ctchol + S2D.hdl[i] * chdl +
    S2D.smokingByAge[i] * v.smoking * cage + S2D.sbpByAge[i] * csbp * cage + S2D.diabetesByAge[i] * cage + S2D.totalCholesterolByAge[i] * ctchol * cage +
    S2D.hdlByAge[i] * chdl * cage + S2D.ageAtDiagnosis[i] * cagediab + S2D.hba1c[i] * ca1c + S2D.egfr[i] * cegfr + S2D.egfrSquared[i] * cegfr ** 2 +
    S2D.hba1cByAge[i] * ca1c * cage + S2D.egfrByAge[i] * cegfr * cage;
  const uncalibrated = 1 - S2D.baselineSurvival[i] ** Math.exp(x);
  const [scale1, scale2] = [S2D_SCALES[v.region - 1][2 * i], S2D_SCALES[v.region - 1][2 * i + 1]];
  const risk = 1 - Math.exp(-Math.exp(scale1 + scale2 * Math.log(-Math.log(1 - uncalibrated))));
  return { risk: risk * 100, uncalibrated: uncalibrated * 100 };
}

const calcs: Calc[] = [
  {
    slug: "score2-diabetes",
    name: "SCORE2-Diabetes: 10-Year Cardiovascular Risk",
    description: "Ten-year risk of heart attack or stroke in Europeans aged 40 to 69 with type 2 diabetes and no known cardiovascular disease.",
    category: "endocrinology",
    alsoIn: ["cardiology", "community-medicine", "medicine"],
    keywords: ["score2-diabetes", "type 2 diabetes", "cardiovascular risk", "primary prevention", "esc", "hba1c"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      num("age", "Age", "years", 40, 69),
      pick("smoking", "Smoking", [["Other", 0], ["Current smoker", 1]]),
      num("sbp", "Systolic blood pressure", "mmHg", 80, 250),
      pick("diabetes", "Diabetes", [["No", 0], ["Yes", 1]]),
      num("tc", "Total cholesterol", "cholesterol", 80, 500),
      num("hdl", "HDL cholesterol", "cholesterol", 10, 150),
      num("age_diab", "Age when diabetes was diagnosed", "years", 5, 69, { when: (v) => v.diabetes === 1 }),
      num("a1c", "HbA1c", "hba1c", 4, 18),
      num("egfr", "eGFR", "gfr", 5, 150),
      pick("region", "ESC risk region of the country", [["Low", 1], ["Moderate", 2], ["High", 3], ["Very high", 4]], { hint: "Regions are defined in the ESC 2021 prevention guideline" }),
    ],
    compute: (v) => {
      if (v.diabetes === 0) return { value: "Not applicable", tone: "info", verdict: "This model is for people with diabetes. Use SCORE2 or SCORE2-OP instead." };
      if (v.age_diab > v.age) return { value: "Check age", tone: "caution", verdict: "Age at diagnosis cannot be higher than the current age" };
      const { risk, uncalibrated } = score2Diabetes(v);
      return {
        value: round(risk, 1),
        unit: "% over 10 years",
        tone: "info",
        verdict: "Estimated 10-year risk of fatal or non-fatal heart attack or stroke",
        detail: "Use this with guideline targets for cholesterol and blood pressure. Risk categories depend on age and your national guidance.",
        rows: [["Before regional calibration", `${round(uncalibrated, 1)}%`]],
      };
    },
    guide: {
      use: "Use it for primary prevention in adults aged 40 to 69 with type 2 diabetes who live in Europe, to guide how intensively to treat lipids and blood pressure.",
      method: [
        "Each factor is centred, for example (age - 60) ÷ 5 and (systolic - 120) ÷ 20, then multiplied by a coefficient that differs for men and women.",
        "Age interactions, age at diagnosis, HbA1c (in mmol/mol) and a curved eGFR term are added to give x.",
        "Risk = 1 - baseline survival ^ e^x, with baseline survival 0.9605 for men and 0.9776 for women.",
        "A region and sex specific calibration converts this to the final 10-year risk.",
      ],
      cautions: [
        "Not for known atherosclerotic disease, type 1 diabetes, or age 70 and over (use SCORE2-OP). Without diabetes, use SCORE2.",
        "Calibrated for European regions. Risk may be underestimated in lower socioeconomic groups and non-European populations.",
        "It leaves out some risk enhancers, such as family history and inflammatory disease. Use your judgement as well.",
        "HbA1c is typed in % here and converted to mmol/mol. Cholesterol is converted to mmol/L.",
      ],
    },
    references: [
      { text: "SCORE2-Diabetes Working Group and the ESC Cardiovascular Risk Collaboration. SCORE2-Diabetes: 10-year cardiovascular risk estimation in type 2 diabetes in Europe. Eur Heart J. 2023;44(28):2544-2556.", url: "https://pubmed.ncbi.nlm.nih.gov/37247330/" },
      { text: "Visseren FLJ, Mach F, Smulders YM, et al. 2021 ESC Guidelines on cardiovascular disease prevention in clinical practice. Eur Heart J. 2021;42(34):3227-3337.", url: "https://pubmed.ncbi.nlm.nih.gov/34458905/" },
    ],
  },
  {
    slug: "estimated-average-glucose",
    name: "Estimated Average Glucose (eAG) from HbA1c",
    description: "Converts an HbA1c percentage into the average blood glucose it represents over about 3 months, in mg/dL and mmol/L.",
    category: "endocrinology",
    alsoIn: ["biochemistry", "medicine", "community-medicine"],
    keywords: ["eag", "hba1c", "a1c", "average glucose", "diabetes", "glycated haemoglobin"],
    kind: "equation",
    fields: [num("hemoglobin_a1c", "HbA1c", "hba1c", 4, 20)],
    compute: ({ hemoglobin_a1c }) => {
      const mgdl = 28.7 * hemoglobin_a1c - 46.7;
      return {
        value: round(mgdl),
        unit: "mg/dL",
        tone: "info",
        verdict: "Estimated average glucose over the past 2 to 3 months",
        rows: [["In mmol/L", `${round(mgdl / MGDL_PER_MMOL_GLUCOSE, 1)} mmol/L`]],
      };
    },
    guide: {
      use: "Use it to explain an HbA1c result to a patient in the units of their glucose meter.",
      method: ["eAG (mg/dL) = 28.7 × HbA1c (%) - 46.7", "eAG (mmol/L) = eAG (mg/dL) ÷ 18.016"],
      cautions: [
        "HbA1c misleads when red cell turnover is changed: haemoglobin variants, anaemia, recent blood loss or transfusion, haemolysis, kidney or liver disease, and pregnancy.",
        "It averages over months and hides swings and hypoglycaemia. Compare it with meter or sensor readings.",
        "The relation was fitted to a research population, and individual glucose can differ from the estimate.",
      ],
    },
    references: [
      { text: "Nathan DM, Kuenen J, Borg R, et al. Translating the A1C assay into estimated average glucose values. Diabetes Care. 2008;31(8):1473-1478.", url: "https://pubmed.ncbi.nlm.nih.gov/18540046/" },
      { text: "American Diabetes Association Professional Practice Committee. 6. Glycemic goals and hypoglycemia: Standards of Care in Diabetes-2024. Diabetes Care. 2024;47(Suppl 1):S111-S125.", url: "https://pubmed.ncbi.nlm.nih.gov/38078586/" },
    ],
  },
  {
    slug: "homa-ir",
    name: "HOMA-IR (Insulin Resistance Index)",
    description: "Estimates insulin resistance from fasting glucose and fasting insulin, mainly for research and metabolic risk screening.",
    category: "endocrinology",
    alsoIn: ["biochemistry", "physiology", "medicine", "gastroenterology"],
    keywords: ["homa-ir", "insulin resistance", "homeostatic model", "metabolic syndrome", "fasting insulin", "prediabetes"],
    kind: "equation",
    fields: [num("insulin", "Fasting insulin", "insulin", 0.5, 500), num("glucose", "Fasting glucose", "glucose", 30, 600)],
    compute: ({ insulin, glucose }) => {
      const homa = round((insulin * glucose) / HOMA_DIVISOR, 2);
      return homa >= HOMA_CUTOFF
        ? { value: homa, tone: "elevated", verdict: "At or above the usual cut-off for insulin resistance", detail: "The best cut-off varies by population and assay. Interpret with the clinical picture." }
        : { value: homa, tone: "ok", verdict: "Below the usual cut-off for insulin resistance", detail: "The best cut-off varies by population and assay." };
    },
    guide: {
      use: "Use it after an overnight fast in people at risk of metabolic syndrome or type 2 diabetes, when a clamp study is not practical.",
      method: ["HOMA-IR = fasting insulin (µU/mL) × fasting glucose (mg/dL) ÷ 405", "With glucose in mmol/L the divisor is 22.5.", "A value of 2.5 or more is generally taken as insulin resistance."],
      cautions: [
        "Fasting only: it mostly reflects liver insulin resistance, not muscle.",
        "Unreliable with established diabetes, insulin treatment, acute illness, in lean people and in older adults.",
        "Insulin assays differ, so use cut-offs from your own laboratory or population where available.",
      ],
    },
    references: [
      { text: "Matthews DR, Hosker JP, Rudenski AS, et al. Homeostasis model assessment: insulin resistance and beta-cell function from fasting plasma glucose and insulin concentrations in man. Diabetologia. 1985;28(7):412-419.", url: "https://pubmed.ncbi.nlm.nih.gov/3899825/" },
    ],
  },
  {
    slug: "burch-wartofsky-score",
    name: "Burch-Wartofsky Point Scale (BWPS) for Thyroid Storm",
    description: "Scores how likely thyroid storm is in an adult who already has biochemical thyrotoxicosis and signs of decompensation.",
    category: "endocrinology",
    alsoIn: ["critical-care", "medicine", "pathology"],
    keywords: ["bwps", "burch wartofsky", "thyroid storm", "thyrotoxicosis", "hyperthyroidism", "thyrotoxic crisis"],
    kind: "score",
    fields: [
      pick("temp", "Temperature", [
        ["Below 99 °F (below 37.2 °C)", 0], ["99 to 99.9 °F (37.2 to 37.7 °C)", 5], ["100 to 100.9 °F (37.8 to 38.2 °C)", 10], ["101 to 101.9 °F (38.3 to 38.8 °C)", 15],
        ["102 to 102.9 °F (38.9 to 39.2 °C)", 20], ["103 to 103.9 °F (39.3 to 39.9 °C)", 25], ["104 °F or above (40 °C or above)", 30],
      ]),
      pick("cns", "Central nervous system effects", [["None", 0], ["Mild: agitation", 10], ["Moderate: delirium, psychosis, deep lethargy", 20], ["Severe: seizures or coma", 30]]),
      pick("gihep", "Gut or liver dysfunction", [["None", 0], ["Moderate: diarrhoea, vomiting or abdominal pain", 10], ["Severe: jaundice with no other cause", 20]]),
      pick("tachy", "Heart rate", [["Below 90 beats/min", 0], ["90 to 109", 5], ["110 to 119", 10], ["120 to 129", 15], ["130 to 139", 20], ["140 or more", 25]]),
      pick("chf", "Heart failure", [["None", 0], ["Mild: ankle swelling", 5], ["Moderate: basal crackles", 10], ["Severe: pulmonary oedema", 15]]),
      yes("afib", "Atrial fibrillation", 10, { initial: undefined }),
      yes("precip", "A precipitating event is present", 10, { initial: undefined }),
    ],
    bands: BWPS_BANDS,
    guide: {
      use: "Use it in adults with biochemical thyrotoxicosis who look unwell, to decide how likely thyroid storm is and how urgently to treat.",
      method: ["Add the points for temperature, central nervous system, gut or liver, heart rate, heart failure, atrial fibrillation and a precipitant.", "Under 25 unlikely, 25 to 44 impending, 45 or more highly suggestive."],
      cautions: [
        "The scale is deliberately generous, so false alarms occur.",
        "Older patients may present with apathetic thyrotoxicosis, with weakness or confusion instead of fever and agitation.",
        "Thyroid hormone levels do not match severity. The diagnosis is clinical.",
      ],
    },
    references: [
      { text: "Burch HB, Wartofsky L. Life-threatening thyrotoxicosis: thyroid storm. Endocrinol Metab Clin North Am. 1993;22(2):263-277.", url: "https://pubmed.ncbi.nlm.nih.gov/8325286/" },
      { text: "Bahn RS, Burch HB, Cooper DS, et al. Hyperthyroidism and other causes of thyrotoxicosis: ATA and AACE management guidelines. Thyroid. 2011;21(6):593-646.", url: "https://pubmed.ncbi.nlm.nih.gov/21510801/" },
    ],
  },
  {
    slug: "findrisc",
    name: "FINDRISC (Finnish Diabetes Risk Score)",
    description: "Questionnaire that screens adults for risk of developing type 2 diabetes over the next 10 years.",
    category: "endocrinology",
    alsoIn: ["community-medicine", "medicine"],
    keywords: ["findrisc", "diabetes risk", "type 2 diabetes", "screening", "prediabetes", "finnish diabetes risk score"],
    kind: "score",
    fields: [
      pick("gender", "Sex", [["Female", 0], ["Male", 1]]),
      pick("age", "Age", [["Under 45", 0], ["45 to 54", 2], ["55 to 64", 3], ["Over 64", 4]]),
      pick("bmi", "Body mass index", [["Under 25 kg/m²", 0], ["25 to 29.9 kg/m²", 1], ["30 kg/m² or more", 3]], { initial: 0 }),
      pick("waistM", "Waist circumference", [["Under 94 cm (37 in)", 0], ["94 to under 102 cm (37 to under 40 in)", 3], ["102 cm (40 in) or more", 4]], { initial: 0, when: (v) => v.gender === 1 }),
      pick("waistW", "Waist circumference", [["Under 80 cm (31 in)", 0], ["80 to under 88 cm (31 to under 35 in)", 3], ["88 cm (35 in) or more", 4]], { initial: 0, when: (v) => v.gender === 0 }),
      yes("bpmed", "Takes blood pressure medicine", 2),
      yes("glucose", "Has had high blood glucose before", 5, { hint: "For example at a check-up, during illness or in pregnancy" }),
      pick("physical", "Physical activity", [["4 hours a week or more", 0], ["Under 4 hours a week", 2]], { initial: 0 }),
      pick("daily", "Eats vegetables, fruit or berries every day", [["Yes", 0], ["No", 1]], { initial: 0 }),
      pick("famhx", "Relatives with diabetes", [["None", 0], ["Second-degree relative", 3], ["First-degree relative", 5]], { initial: 0 }),
    ],
    compute: (values) => {
      const score = sum(values, Object.keys(values).filter((id) => id !== "gender"));
      const band = FINDRISC_BANDS.find((b) => score <= b.upTo) ?? FINDRISC_BANDS[FINDRISC_BANDS.length - 1];
      const risk = values.gender === 1 ? band.men : band.women;
      return banded(score, FINDRISC_BANDS, {
        detail: `About ${risk} of ${values.gender === 1 ? "men" : "women"} at this level developed type 2 diabetes within 10 years.${score >= 15 ? " Screening with HbA1c is advised, every 3 to 5 years from 15 points and yearly from 21." : ""}`,
      });
    },
    guide: {
      use: "Use it at routine health visits to decide who should have a blood test for diabetes.",
      method: [
        "Add the points for age, BMI, waist (the question depends on sex), blood pressure medicine, past high glucose, activity, diet and family history.",
        "The range is 0 to 26. Sex only chooses the waist question and the risk figure.",
        "0 to 3 very low, 4 to 8 low, 9 to 12 moderate, 13 to 20 high, 21 or more very high.",
      ],
      cautions: [
        "The 10-year percentages come from the source used for this tool and are group averages. The first 2003 paper grouped scores differently (under 7, 7 to 11, 12 to 14, 15 to 20, over 20).",
        "It is a screening questionnaire, not a diagnosis. Confirm with HbA1c or glucose testing.",
        "Waist limits are for European populations. Lower limits are often used in South Asian and East Asian people.",
      ],
    },
    references: [
      { text: "Lindstrom J, Tuomilehto J. The diabetes risk score: a practical tool to predict type 2 diabetes risk. Diabetes Care. 2003;26(3):725-731.", url: "https://pubmed.ncbi.nlm.nih.gov/12610029/" },
      { text: "Makrilakis K, Liatis S, Grammatikou S, et al. Validation of the Finnish diabetes risk score (FINDRISC) questionnaire for screening for undiagnosed type 2 diabetes, dysglycaemia and the metabolic syndrome in Greece. Diabetes Metab. 2011;37(2):144-151.", url: "https://pubmed.ncbi.nlm.nih.gov/21144787/" },
      { text: "Pottie K, Jaramillo A, Lewin G, et al. Recommendations on screening for type 2 diabetes in adults. CMAJ. 2012;184(15):1687-1696." },
    ],
  },
  {
    slug: "hypoglycemia-risk-score",
    name: "Hypoglycemia Risk Score for Type 2 Diabetes",
    description: "Sorts adults with type 2 diabetes by their risk of an emergency visit or admission for low blood sugar in the next 12 months.",
    category: "endocrinology",
    alsoIn: ["pharmacology", "medicine", "community-medicine"],
    keywords: ["hypoglycaemia", "hypoglycemia", "type 2 diabetes", "insulin", "sulfonylurea", "emergency admission"],
    kind: "criteria",
    fields: [
      pick("hypoglycemia", "Past emergency visits or admissions mainly for hypoglycaemia", [["None", 0], ["1 or 2", 1], ["3 or more", 2]], { hint: "Hypoglycaemia as the main diagnosis, at any time" }),
      yes("emergencydept", "2 or more emergency visits in the last 12 months", 1, { initial: undefined, hint: "For any reason", when: (v) => v.hypoglycemia === 0 || v.hypoglycemia === 1 }),
      yes("insulin", "Uses insulin", 1, { initial: undefined, when: (v) => v.hypoglycemia === 0 || v.hypoglycemia === 1 }),
      yes("sulfonylurea", "Uses a sulfonylurea", 1, { initial: undefined, when: (v) => v.hypoglycemia === 0 || v.hypoglycemia === 1 }),
      yes("kidney", "Severe or end-stage kidney disease", 1, { initial: undefined, hint: "eGFR 29 or lower (CKD-EPI creatinine)", when: (v) => v.hypoglycemia === 0 || v.hypoglycemia === 1 }),
      yes("age", "Aged 77 or over", 1, { initial: undefined, when: (v) => v.hypoglycemia === 0 || v.hypoglycemia === 1 }),
    ],
    compute: ({ hypoglycemia, emergencydept, insulin, sulfonylurea, kidney, age }) => {
      const high = { value: "High risk", tone: "alarm", verdict: "Over 5% risk of a hypoglycaemia emergency visit or admission in 12 months" } as const;
      if (hypoglycemia === 2 || (hypoglycemia === 1 && insulin === 1)) return high;
      const low = hypoglycemia === 0 && (
        (insulin === 0 && sulfonylurea === 0) ||
        (insulin === 0 && sulfonylurea === 1 && age === 0 && kidney === 0) ||
        (insulin === 1 && age === 0 && emergencydept === 0)
      );
      return low
        ? { value: "Low risk", tone: "ok", verdict: "Under 1% risk of a hypoglycaemia emergency visit or admission in 12 months" }
        : { value: "Intermediate risk", tone: "caution", verdict: "About 1 to 5% risk of a hypoglycaemia emergency visit or admission in 12 months" };
    },
    guide: {
      use: "Use it in population review of adults with type 2 diabetes to pick out who may gain from a simpler regimen or closer monitoring.",
      method: [
        "High: 3 or more past hypoglycaemia visits, or 1 or 2 plus insulin.",
        "Low: no past visits and either no insulin or sulfonylurea, or a sulfonylurea with age under 77 and no severe kidney disease, or insulin with age under 77 and fewer than 2 emergency visits.",
        "Everything else is intermediate.",
      ],
      cautions: [
        "Built from health record data for population management, so it may be less precise for one person.",
        "Validated in other cohorts but not tested prospectively.",
      ],
    },
    references: [
      { text: "Karter AJ, Warton EM, Lipska KJ, et al. Development and validation of a tool to identify patients with type 2 diabetes at high risk of hypoglycemia-related emergency department or hospital use. JAMA Intern Med. 2017;177(10):1461-1470." },
    ],
  },
];

export default calcs;
