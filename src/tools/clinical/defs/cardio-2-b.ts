/** Cardiology batch cardio-2, part b: prevention models, ECG and echo equations, haemodynamic index, STEMI shock score, HF staging. */
import { num, pick, round, yes } from "../kit";
import type { Calc, Outcome, Tone } from "../types";

const MG_DL_PER_MMOL_CHOLESTEROL = 38.67;
const REGIONS: [label: string, value: number][] = [["Low", 1], ["Moderate", 2], ["High", 3], ["Very high", 4]];
const REGION_NAMES = ["Low", "Moderate", "High", "Very high"] as const;

interface Score2Model {
  age: number;
  smoking: number;
  sbp: number;
  tchol: number;
  hdl: number;
  smokingAge: number;
  sbpAge: number;
  tcholAge: number;
  hdlAge: number;
  baseSurvival: number;
}

// Index 0 = male, 1 = female (the order of the sex question).
const SCORE2_MODELS: readonly Score2Model[] = [
  { age: 0.3742, smoking: 0.6012, sbp: 0.2777, tchol: 0.1458, hdl: -0.2698, smokingAge: -0.0755, sbpAge: -0.0255, tcholAge: -0.0281, hdlAge: 0.0426, baseSurvival: 0.9605 },
  { age: 0.4648, smoking: 0.7744, sbp: 0.3131, tchol: 0.1002, hdl: -0.2606, smokingAge: -0.1088, sbpAge: -0.0277, tcholAge: -0.0226, hdlAge: 0.0613, baseSurvival: 0.9776 },
];

/** [scale 1, scale 2] by region (low to very high), for each sex. */
const SCORE2_SCALES: readonly (readonly [number, number][])[] = [
  [[-0.5699, 0.7476], [-0.1565, 0.8009], [0.3207, 0.936], [0.5836, 0.8294]],
  [[-0.738, 0.7019], [-0.3143, 0.7701], [0.571, 0.9369], [0.9412, 0.8329]],
];

interface Score2OpModel {
  age: number;
  diabetes: number;
  smoking: number;
  sbp: number;
  tchol: number;
  hdl: number;
  diabetesAge: number;
  smokingAge: number;
  sbpAge: number;
  tcholAge: number;
  hdlAge: number;
  baseSurvival: number;
  meanLinearPredictor: number;
}

const SCORE2_OP_MODELS: readonly Score2OpModel[] = [
  { age: 0.0634, diabetes: 0.4245, smoking: 0.3524, sbp: 0.0094, tchol: 0.085, hdl: -0.3564, diabetesAge: -0.0174, smokingAge: -0.0247, sbpAge: -0.0005, tcholAge: 0.0073, hdlAge: 0.0091, baseSurvival: 0.7576, meanLinearPredictor: 0.0929 },
  { age: 0.0789, diabetes: 0.601, smoking: 0.4921, sbp: 0.0102, tchol: 0.0605, hdl: -0.304, diabetesAge: -0.0107, smokingAge: -0.0255, sbpAge: -0.0004, tcholAge: -0.0009, hdlAge: 0.0154, baseSurvival: 0.8082, meanLinearPredictor: 0.229 },
];

const SCORE2_OP_SCALES: readonly (readonly [number, number][])[] = [
  [[-0.34, 1.19], [0.01, 1.25], [0.08, 1.15], [0.05, 0.7]],
  [[-0.52, 1.01], [-0.1, 1.1], [0.38, 1.09], [0.38, 0.69]],
];

/** Re-scales a 10-year hazard (in log form) to the chosen risk region, as the SCORE2 papers describe. */
function calibratedRisk(logHazard: number, [scale1, scale2]: readonly [number, number]): number {
  return 1 - Math.exp(-Math.exp(scale1 + scale2 * logHazard));
}

const mmolPerLitre = (mgPerDl: number): number => mgPerDl / MG_DL_PER_MMOL_CHOLESTEROL;

/** Percent risk to an outcome using the ESC 2021 cut-offs for the stated age group. */
function prevention(risk: number, low: number, high: number, region: number): Outcome {
  const value = round(risk * 100, 1);
  const rows: [string, string][] = [["Risk region", REGION_NAMES[region - 1]], ["Category limits", `under ${low}%, ${low} to under ${high}%, ${high}% or more`]];
  const detail = "Treatment intensity should follow the risk group together with risk enhancers, patient preference and treatment benefit.";
  if (risk * 100 < low) return { value, unit: "%", tone: "ok", verdict: "Low to moderate 10-year risk", detail, rows };
  if (risk * 100 < high) return { value, unit: "%", tone: "elevated", verdict: "High 10-year risk", detail, rows };
  return { value, unit: "%", tone: "alarm", verdict: "Very high 10-year risk", detail, rows };
}

const REYNOLDS_BANDS: [upTo: number, tone: Tone, verdict: string][] = [
  [5, "ok", "Low 10-year risk (under 5%)"],
  [10, "caution", "Intermediate 10-year risk (5 to under 10%)"],
  [20, "elevated", "High 10-year risk (10 to under 20%)"],
];

const calcs: Calc[] = [
  {
    slug: "reynolds-risk-score",
    name: "Reynolds Risk Score for Women",
    description: "Ten-year risk of heart attack, stroke, revascularisation or cardiovascular death for women over 45 free of heart disease, with hsCRP and family history.",
    category: "cardiology",
    alsoIn: ["medicine", "community-medicine", "endocrinology"],
    keywords: ["reynolds risk score", "cardiovascular risk", "women", "hscrp", "primary prevention", "10-year risk"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 45, 100),
      num("sbp", "Systolic blood pressure", "mmHg", 70, 260),
      yes("dm", "Diabetes"),
      num("hgba1c", "HbA1c", "hba1c", 3, 20, { when: (v) => v.dm === 1 }),
      yes("smoker", "Current smoker"),
      num("chol_hdl", "HDL cholesterol", "cholesterol", 10, 200),
      num("chol", "Total cholesterol", "cholesterol", 70, 600),
      num("hscrp", "High-sensitivity CRP", "crp", 0.1, 100),
      yes("famhx", "Parent with a heart attack before age 60"),
    ],
    compute: ({ age, sbp, hgba1c, smoker, chol_hdl, chol, hscrp, famhx }) => {
      const b =
        0.0799 * age +
        3.137 * Math.log(sbp) +
        0.18 * Math.log(hscrp) +
        1.382 * Math.log(chol) -
        1.172 * Math.log(chol_hdl) +
        0.134 * (hgba1c ?? 0) +
        0.818 * smoker +
        0.438 * famhx;
      const risk = (1 - Math.pow(0.98634, Math.exp(b - 22.325))) * 100;
      const value = round(risk, 1);
      const [, tone, verdict] = REYNOLDS_BANDS.find(([upTo]) => risk < upTo) ?? [Infinity, "alarm" as Tone, "Very high 10-year risk (20% or more)"];
      return { value, unit: "%", tone, verdict, detail: "Weigh this together with other risk enhancers and current guideline thresholds for statin or blood pressure treatment." };
    },
    guide: {
      use: "Use it for primary prevention in women aged 45 or more without known cardiovascular disease, especially when hsCRP and family history are known.",
      method: [
        "B = 0.0799 × age + 3.137 × ln(SBP) + 0.180 × ln(hsCRP) + 1.382 × ln(total cholesterol) − 1.172 × ln(HDL) + 0.134 × HbA1c (diabetes only) + 0.818 (smoker) + 0.438 (parent with early MI).",
        "Risk over 10 years, in %: 100 × (1 − 0.98634 raised to exp(B − 22.325)).",
        "Cholesterol is in mg/dL, hsCRP in mg/L.",
        "Groups from the original paper: under 5%, 5 to under 10%, 10 to under 20%, 20% or more.",
      ],
      cautions: [
        "Derived mostly in white women, so it may be less accurate in other groups.",
        "Outcome is a mix of MI, ischaemic stroke, revascularisation and cardiovascular death.",
        "Treat a CRP above 10 mg/L from acute illness with care: repeat it when well.",
      ],
    },
    references: [
      { text: "Ridker PM, Buring JE, Rifai N, Cook NR. JAMA. 2007;297(6):611-619.", url: "https://jamanetwork.com/journals/jama/fullarticle/205528" },
      { text: "Cook NR, Paynter NP, Eaton CB, et al. Circulation. 2012;125(14):1748-1756.", url: "https://pubmed.ncbi.nlm.nih.gov/22399535/" },
    ],
  },
  {
    slug: "score2-risk",
    name: "SCORE2 10-Year Cardiovascular Risk (Europe)",
    description: "Ten-year risk of fatal or non-fatal MI and stroke for adults aged 40 to 69 in four European risk regions, without prior CVD or diabetes.",
    category: "cardiology",
    alsoIn: ["medicine", "community-medicine", "biochemistry"],
    keywords: ["score2", "cardiovascular risk", "esc", "primary prevention", "europe", "10-year risk"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      num("age", "Age", "years", 40, 69),
      pick("smoke", "Smoking", [["Other", 0], ["Current", 1]], { initial: 0 }),
      num("sbp", "Systolic blood pressure", "mmHg", 80, 260),
      num("tc", "Total cholesterol", "cholesterol", 80, 500),
      num("hdl", "HDL cholesterol", "cholesterol", 15, 150),
      pick("region", "Risk region", REGIONS, { hint: "ESC risk region of the country: low, moderate, high or very high" }),
    ],
    compute: ({ sex, age, smoke, sbp, tc, hdl, region }) => {
      const model = SCORE2_MODELS[sex];
      const cage = (age - 60) / 5;
      const csbp = (sbp - 120) / 20;
      const ctchol = mmolPerLitre(tc) - 6;
      const chdl = (mmolPerLitre(hdl) - 1.3) / 0.5;
      const x =
        model.age * cage + model.smoking * smoke + model.sbp * csbp + model.tchol * ctchol + model.hdl * chdl +
        model.smokingAge * smoke * cage + model.sbpAge * csbp * cage + model.tcholAge * ctchol * cage + model.hdlAge * chdl * cage;
      const logHazard = Math.log(-Math.log(model.baseSurvival)) + x;
      const risk = calibratedRisk(logHazard, SCORE2_SCALES[sex][region - 1]);
      return age < 50 ? prevention(risk, 2.5, 7.5, region) : prevention(risk, 5, 10, region);
    },
    guide: {
      use: "Use it for apparently healthy adults aged 40 to 69 in Europe to guide how hard to treat blood pressure, lipids and smoking.",
      method: [
        "x = sum of the sex-specific terms for age (age − 60)/5, smoking, SBP (SBP − 120)/20, total cholesterol (mmol/L − 6) and HDL ((mmol/L − 1.3)/0.5), plus their interactions with age.",
        "Uncalibrated 10-year risk = 1 − S0^exp(x), with S0 0.9605 for men and 0.9776 for women.",
        "Then re-scale to the region: take c = ln(−ln(1 − r)) of that risk r, and the final risk is 1 − exp(−exp(scale1 + scale2 × c)). The scales depend on sex and region.",
        "Risk groups: under 50 years, below 2.5%, 2.5 to under 7.5%, 7.5% or more. Ages 50 to 69, below 5%, 5 to under 10%, 10% or more.",
      ],
      cautions: [
        "Not for people with established CVD, diabetes, severe kidney disease or familial hypercholesterolaemia. Use SCORE2-OP from age 70.",
        "Validated in Europe only.",
        "Risk enhancers such as Lp(a), family history and inflammatory disease are not included.",
      ],
    },
    references: [
      { text: "SCORE2 working group and ESC Cardiovascular risk collaboration. Eur Heart J. 2021;42(25):2439-2454.", url: "https://pubmed.ncbi.nlm.nih.gov/34120177/" },
      { text: "Visseren FLJ, Mach F, Smulders YM, et al. Eur Heart J. 2021;42(34):3227-3337.", url: "https://pubmed.ncbi.nlm.nih.gov/34458905/" },
    ],
  },
  {
    slug: "score2-op-risk",
    name: "SCORE2-OP 10-Year Cardiovascular Risk (Older Persons)",
    description: "Ten-year risk of fatal or non-fatal MI and stroke for adults aged 70 and over in four European risk regions, with diabetes counted.",
    category: "cardiology",
    alsoIn: ["medicine", "community-medicine", "biochemistry"],
    keywords: ["score2-op", "older persons", "cardiovascular risk", "esc", "primary prevention", "geriatric"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      num("age", "Age", "years", 70, 90),
      pick("diabetes", "Diabetes", [["No", 0], ["Yes", 1]], { initial: 0 }),
      pick("smoking", "Smoking", [["Other", 0], ["Current", 1]], { initial: 0 }),
      num("sbp", "Systolic blood pressure", "mmHg", 80, 260),
      num("tc", "Total cholesterol", "cholesterol", 80, 500),
      num("hdl", "HDL cholesterol", "cholesterol", 15, 150),
      pick("region", "Risk region", REGIONS, { hint: "ESC risk region of the country: low, moderate, high or very high" }),
    ],
    compute: ({ sex, age, diabetes, smoking, sbp, tc, hdl, region }) => {
      const model = SCORE2_OP_MODELS[sex];
      const cage = age - 73;
      const csbp = sbp - 150;
      const ctchol = mmolPerLitre(tc) - 6;
      const chdl = mmolPerLitre(hdl) - 1.4;
      const x =
        model.age * cage + model.diabetes * diabetes + model.smoking * smoking + model.sbp * csbp + model.tchol * ctchol + model.hdl * chdl +
        model.diabetesAge * diabetes * cage + model.smokingAge * smoking * cage + model.sbpAge * csbp * cage + model.tcholAge * ctchol * cage + model.hdlAge * chdl * cage;
      const logHazard = Math.log(-Math.log(model.baseSurvival)) + x - model.meanLinearPredictor;
      const risk = calibratedRisk(logHazard, SCORE2_OP_SCALES[sex][region - 1]);
      return prevention(risk, 7.5, 15, region);
    },
    guide: {
      use: "Use it for adults aged 70 and over in Europe without established CVD or severe kidney disease to support prevention decisions.",
      method: [
        "x = sum of the sex-specific terms for age (age − 73), diabetes, smoking, SBP (SBP − 150), total cholesterol (mmol/L − 6) and HDL (mmol/L − 1.4), plus their interactions with age.",
        "Uncalibrated 10-year risk = 1 − S0^exp(x − mean predictor). S0 is 0.7576 for men and 0.8082 for women, mean predictor 0.0929 and 0.2290.",
        "Then re-scale to the region: take c = ln(−ln(1 − r)) of that risk r, and the final risk is 1 − exp(−exp(scale1 + scale2 × c)). The scales depend on sex and region.",
        "Risk groups at 70 and over: below 7.5%, 7.5 to under 15%, 15% or more.",
      ],
      cautions: [
        "Validated in Europe only. Discrimination is lower than SCORE2 because competing deaths from other causes are common.",
        "Frail patients with several illnesses are poorly represented.",
        "Use it with shared decision-making: benefit from treatment in older adults is less certain.",
      ],
    },
    references: [
      { text: "SCORE2-OP working group and ESC Cardiovascular risk collaboration. Eur Heart J. 2021;42(25):2455-2467.", url: "https://pubmed.ncbi.nlm.nih.gov/34120185/" },
      { text: "van Trier TJ, Snaterse M, Boekholdt SM, et al. Eur J Prev Cardiol. 2023.", url: "https://pubmed.ncbi.nlm.nih.gov/37793098/" },
    ],
  },
  {
    slug: "subtle-anterior-stemi-4-variable",
    name: "Subtle Anterior STEMI Formula (4-Variable)",
    description: "Four ECG measurements that separate benign early repolarisation from subtle LAD occlusion in chest pain with ST elevation in V2 to V4.",
    category: "cardiology",
    alsoIn: ["medicine", "critical-care", "physiology"],
    keywords: ["subtle stemi", "early repolarization", "lad occlusion", "driver formula", "ecg", "anterior mi"],
    kind: "equation",
    fields: [
      num("bazett", "Bazett-corrected QT interval", "ms", 250, 700),
      num("qrs", "QRS amplitude in V2", "mm", 0, 60, { hint: "Total height of the QRS complex" }),
      num("rwave", "R wave amplitude in V4", "mm", 0, 50),
      num("st", "ST elevation in V3 at 60 ms after the J point", "mm", 0, 15, { hint: "Measured from the PR segment" }),
    ],
    compute: ({ bazett, qrs, rwave, st }) => {
      const value = round(0.052 * bazett - 0.151 * qrs - 0.268 * rwave + 1.062 * st, 1);
      const rows: [string, string][] = [["Cut-off", "18.2"], ["At the cut-off", "sensitivity 83.3%, specificity 87.7%"]];
      return value >= 18.2
        ? { value, tone: "alarm", verdict: "Likely anterior STEMI", detail: "Consider cath lab activation in the right clinical setting, with serial ECGs and echocardiography.", rows }
        : { value, tone: "caution", verdict: "Likely benign early repolarisation", detail: "A negative result does not exclude LAD occlusion. Repeat ECGs if suspicion remains.", rows };
    },
    guide: {
      use: "Use it only when ST elevation of 1 mm or more is present in V2 to V4 and the ECG is not obviously a STEMI.",
      method: [
        "Value = 0.052 × QTc (ms) − 0.151 × QRS amplitude V2 (mm) − 0.268 × R wave V4 (mm) + 1.062 × ST elevation V3 at 60 ms (mm).",
        "18.2 or more favours anterior STEMI. Below 18.2 favours benign early repolarisation.",
      ],
      cautions: [
        "Do not use it when the ECG shows more than 5 mm of ST elevation, non-concave elevation, reciprocal inferior change, anterior ST depression, Q waves in V2 to V4, terminal QRS distortion or T wave inversion in V2 to V6. Those patients were excluded and are likely to have an occlusion.",
        "A low value does not exclude MI.",
      ],
    },
    references: [
      { text: "Driver BE, Khalil A, Henry T, Kazmi F, Adil A, Smith SW. J Electrocardiol. 2017;50(5):561-569.", url: "https://www.sciencedirect.com/science/article/pii/S0022073617301073" },
      { text: "Bozbeyoglu E, Aslanger E, Yildirimturk O, et al. Ann Noninvasive Electrocardiol. 2018;e12568.", url: "https://onlinelibrary.wiley.com/doi/abs/10.1111/anec.12568" },
    ],
  },
  {
    slug: "h2fpef-score",
    name: "H2FPEF Score (HFpEF Probability)",
    description: "Probability that unexplained exertional breathlessness with a preserved ejection fraction is due to heart failure, from age, BMI, AF and echo findings.",
    category: "cardiology",
    alsoIn: ["medicine", "physiology"],
    keywords: ["h2fpef", "hfpef", "heart failure preserved ejection fraction", "diastolic dysfunction", "e/e'", "echo"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      num("bmi", "BMI", "bmi", 15, 50),
      num("eratio", "E/e' ratio", "none", 1, 60, { hint: "Early mitral inflow velocity over early mitral annular velocity, on echo" }),
      num("sp", "Pulmonary artery systolic pressure", "mmHg", 10, 150, { hint: "Estimated on echo" }),
      yes("af", "Atrial fibrillation", 1, { hint: "From history and ECG" }),
    ],
    compute: ({ age, bmi, eratio, sp, af }) => {
      const y = -9.1917 + 0.0451 * age + 0.1307 * bmi + 0.0859 * eratio + 0.052 * sp + 1.6997 * af;
      const value = round(100 / (1 + Math.exp(-y)), 1);
      return {
        value,
        unit: "%",
        tone: "info",
        verdict: `Estimated probability of HFpEF: ${value}%`,
        detail: "Low: look for other causes of breathlessness. High: HFpEF is likely and treatment can be considered. In between: further testing such as exercise echo or right heart catheterisation.",
      };
    },
    guide: {
      use: "Use it for euvolaemic patients with unexplained exertional breathlessness, a normal ejection fraction and an echo.",
      method: ["y = −9.1917 + 0.0451 × age + 0.1307 × BMI + 0.0859 × E/e' + 0.0520 × PA systolic pressure + 1.6997 × AF (1 if present).", "Probability = 100 × e^y / (1 + e^y)."],
      cautions: [
        "This is the continuous-variable model from the paper, not the 0 to 9 point score.",
        "BMI is capped at 50 kg/m² because severe obesity was not studied.",
        "No published cut-offs divide low, intermediate and high probability for this model.",
      ],
    },
    references: [{ text: "Reddy YNV, Carter RE, Obokata M, Redfield MM, Borlaug BA. Circulation. 2018;138(9):861-870.", url: "https://www.ahajournals.org/doi/10.1161/CIRCULATIONAHA.118.034646" }],
  },
  {
    slug: "steinhart-ahf-model",
    name: "Steinhart Model for Acute Heart Failure",
    description: "Probability that breathlessness in the emergency department is acute heart failure, from age, NT-proBNP and the clinician's pre-test estimate.",
    category: "cardiology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["steinhart", "acute heart failure", "nt-probnp", "dyspnea", "undifferentiated dyspnea", "pre-test probability"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      num("pre", "Clinician's pre-test probability of heart failure", "percent", 0, 100, { hint: "Your estimate before the NT-proBNP result" }),
      num("bnp", "NT-proBNP", "pgPerMl", 5, 70000),
    ],
    compute: ({ age, pre, bnp }) => {
      const pretest = pre / 100;
      const logBnp = Math.log10(bnp);
      const y = 8 + 0.011 * age - 5.9 * pretest - 2.3 * logBnp + 0.82 * pretest * logBnp;
      const value = round(100 / (1 + Math.exp(y)), 1);
      return { value, unit: "%", tone: "info", verdict: `Estimated probability of acute heart failure: ${value}%`, detail: "If heart failure becomes unlikely, look for other causes of breathlessness." };
    },
    guide: {
      use: "Use it for acute breathlessness of unclear cause, when your first estimate of heart failure is somewhere in the middle.",
      method: ["Pre-test probability is taken as a fraction (50% = 0.5).", "y = 8 + 0.011 × age − 5.9 × pre-test − 2.3 × log10(NT-proBNP) + 0.82 × pre-test × log10(NT-proBNP).", "Probability = 1 / (1 + e^y)."],
      cautions: ["It needs NT-proBNP, not BNP.", "Enter your pre-test estimate honestly, before seeing the result.", "It adds the most when you are genuinely unsure."],
    },
    references: [
      { text: "Steinhart B, Thorpe KE, Bayoumi AM, et al. J Am Coll Cardiol. 2009;54(16):1515-1521.", url: "https://pubmed.ncbi.nlm.nih.gov/19815122/" },
      { text: "Steinhart BD, Levy P, Vandenberghe H, et al. J Card Fail. 2017;23(2):145-152.", url: "https://pubmed.ncbi.nlm.nih.gov/27565045/" },
    ],
  },
  {
    slug: "papi-index",
    name: "Pulmonary Artery Pulsatility Index (PAPi)",
    description: "Right-heart catheter ratio of pulmonary artery pulse pressure to right atrial pressure that flags right ventricular failure.",
    category: "cardiology",
    alsoIn: ["critical-care", "physiology", "medicine"],
    keywords: ["papi", "pulmonary artery pulsatility index", "right ventricular failure", "rv function", "right heart catheterization", "lvad"],
    kind: "equation",
    fields: [
      num("a", "Pulmonary artery systolic pressure", "mmHg", 5, 200),
      num("b", "Pulmonary artery diastolic pressure", "mmHg", 0, 150),
      num("c", "Right atrial pressure", "mmHg", 1, 50, { hint: "At least 1 mmHg" }),
    ],
    compute: ({ a, b, c }) => {
      const value = round((a - b) / c, 2);
      if (a <= b) return { value, tone: "caution", verdict: "Not possible: systolic pressure must exceed diastolic", detail: "Check the pressures you typed." };
      const detail = "Cut-offs depend on the patient group and the setting, so read the value with the whole haemodynamic picture.";
      if (value <= 0.99) return { value, tone: "alarm", verdict: "Below 1.0: severe right ventricular dysfunction is likely", detail: `${detail} Consider urgent review for escalation of support.` };
      if (value <= 2) return { value, tone: "elevated", verdict: "1.0 to 2.0: right ventricular dysfunction is possible", detail };
      return { value, tone: "ok", verdict: "Above 2.0: right ventricular function is less likely to be severely impaired", detail };
    },
    guide: {
      use: "Use it at right heart catheterisation to judge right ventricular function, risk of RV failure and response to treatment.",
      method: ["PAPi = (PA systolic − PA diastolic) ÷ right atrial pressure.", "Below 1.0 points to severe RV dysfunction. 1.0 to 2.0 is intermediate."],
      cautions: [
        "Cut-offs differ by group: the inferior MI study used about 0.9 and the LVAD study about 1.85.",
        "Volume status, pulmonary hypertension and positive-pressure ventilation change the value.",
        "Little evidence on serial changes, children, or in pulmonary hypertension.",
      ],
    },
    references: [
      { text: "Korabathina R, Heffernan KS, Paruchuri V, et al. Catheter Cardiovasc Interv. 2012;80(4):593-600.", url: "https://pubmed.ncbi.nlm.nih.gov/21954053/" },
      { text: "Kang G, Ha R, Banerjee D. J Heart Lung Transplant. 2016;35(1):67-73.", url: "https://pubmed.ncbi.nlm.nih.gov/26212656/" },
    ],
  },
  {
    slug: "orbi-risk-score",
    name: "ORBI Risk Score for Cardiogenic Shock After STEMI",
    description: "Eleven-item score for the risk of in-hospital cardiogenic shock in STEMI patients treated by primary PCI who were not in shock on arrival.",
    category: "cardiology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["orbi", "cardiogenic shock", "stemi", "primary pci", "risk score", "killip"],
    kind: "score",
    fields: [
      pick("a", "Age", [["70 years or less", 0], ["Over 70 years", 2]], { initial: 0 }),
      yes("b", "Earlier stroke or TIA", 2),
      yes("c", "Cardiac arrest at presentation", 3),
      yes("d", "Anterior infarct"),
      pick("e", "Time from first medical contact to PCI", [["90 minutes or less", 0], ["Over 90 minutes", 2]], { initial: 0 }),
      pick("f", "Killip class on admission", [["I", 0], ["II", 2], ["III", 6]], { initial: 0 }),
      pick("g", "Heart rate on admission", [["90 beats/min or less", 0], ["Over 90 beats/min", 3]], { initial: 0 }),
      yes("h", "Systolic pressure under 125 mmHg and pulse pressure under 45 mmHg on admission", 4),
      pick("i", "Glucose on admission", [["10 mmol/L (180 mg/dL) or less", 0], ["Over 10 mmol/L (180 mg/dL)", 3]], { initial: 0 }),
      yes("j", "Left main artery is the culprit", 5),
      pick("k", "TIMI flow after PCI", [["3", 0], ["Below 3", 5]], { initial: 0 }),
    ],
    bands: [
      { upTo: 7, tone: "ok", verdict: "Low risk of cardiogenic shock", detail: "Routine monitoring after PCI is usually enough. Reassess if the patient changes." },
      { upTo: 10, tone: "caution", verdict: "Low to intermediate risk of cardiogenic shock", detail: "Reassess if the patient changes." },
      { upTo: 12, tone: "elevated", verdict: "Intermediate to high risk of cardiogenic shock", detail: "Plan a higher level of care and closer haemodynamic and urine output monitoring." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of cardiogenic shock", detail: "Plan intensive or step-down care, close monitoring, and caution with drugs that may lower blood pressure." },
    ],
    guide: {
      use: "Use it after primary PCI for STEMI in patients who were not in cardiogenic shock on arrival, to plan the level of monitoring.",
      method: ["Add the points of the answers given: age over 70 2, stroke or TIA 2, cardiac arrest 3, anterior infarct 1, delay over 90 min 2, Killip II 2 or III 6, heart rate over 90 3, low systolic and pulse pressure 4, glucose over 10 mmol/L 3, left main culprit 5, TIMI flow below 3 5.", "0 to 7 low, 8 to 10 low to intermediate, 11 to 12 intermediate to high, 13 or more high."],
      cautions: [
        "Not validated for NSTEMI or for reperfusion by thrombolysis.",
        "Percentage risks per score come from a logistic model in the paper and are not shown here.",
        "Not the same tool as ORBIT, which estimates bleeding risk in atrial fibrillation.",
      ],
    },
    references: [{ text: "Auffret V, Cottin Y, Leurent G, et al. Eur Heart J. 2018;39(22):2090-2102.", url: "https://pubmed.ncbi.nlm.nih.gov/29554243/" }],
  },
  {
    slug: "acc-aha-heart-failure-staging",
    name: "ACC/AHA Heart Failure Stages (A to D)",
    description: "Places a patient in stage A, B, C or D of heart failure from risk factors, structural change and symptoms, with the main treatments for that stage.",
    category: "cardiology",
    alsoIn: ["medicine", "pathology"],
    keywords: ["heart failure stages", "acc aha staging", "stage a", "pre-heart failure", "advanced heart failure", "2022 guideline"],
    kind: "scale",
    fields: [
      yes("ahx", "Hypertension, cardiovascular disease, diabetes or obesity", 1, { initial: undefined }),
      yes("ctox", "Exposure to cardiotoxic agents", 1, { initial: undefined }),
      yes("cm", "Cardiomyopathy gene variant or family history of cardiomyopathy", 1, { initial: undefined }),
      yes("bhx1", "Structural heart disease", 1, { initial: undefined }),
      yes("bhx2", "Evidence of raised filling pressures", 1, { initial: undefined }),
      yes("bhx3", "Raised natriuretic peptide, or troponin that stays raised, with no other explanation", 1, { initial: undefined, when: (v) => v.ahx === 1 || v.ctox === 1 || v.cm === 1 }),
      yes("chx", "Heart failure symptoms now or in the past", 1, { initial: undefined, hint: "For example breathlessness or fatigue", when: (v) => v.bhx1 === 1 || v.bhx2 === 1 || v.bhx3 === 1 }),
      yes("dhx", "Marked symptoms limiting daily life with repeated admissions despite optimised guideline therapy", 1, { initial: undefined, when: (v) => v.chx === 1 }),
    ],
    compute: ({ ahx, ctox, cm, bhx1, bhx2, bhx3, chx, dhx }) => {
      // Structural disease or raised filling pressure makes stage B on its own; only the biomarker needs a risk factor.
      if (ahx !== 1 && ctox !== 1 && cm !== 1 && bhx1 !== 1 && bhx2 !== 1) {
        return { value: "No stage", tone: "ok", verdict: "No listed risk factor, so stage A is not met", detail: "Staging applies to people at risk of heart failure or who already have it." };
      }
      if (bhx1 !== 1 && bhx2 !== 1 && bhx3 !== 1) {
        return { value: "Stage A", tone: "caution", verdict: "At risk of heart failure", detail: "Treat the risk conditions: control blood pressure, diabetes and lipids, support healthy lifestyle and avoid cardiotoxic exposure." };
      }
      if (chx !== 1) {
        return { value: "Stage B", tone: "elevated", verdict: "Pre-heart failure: structural or biomarker change without symptoms", detail: "Treat as stage A, and consider an ACE inhibitor or ARB and a beta-blocker after MI or with a reduced ejection fraction." };
      }
      if (dhx !== 1) {
        return { value: "Stage C", tone: "elevated", verdict: "Symptomatic heart failure", detail: "Start guideline-directed medical therapy suited to the ejection fraction, treat congestion and refer to a heart failure programme." };
      }
      return { value: "Stage D", tone: "alarm", verdict: "Advanced heart failure", detail: "Refer to a heart failure specialist for advanced therapies, and discuss goals of care and palliative support." };
    },
    guide: {
      use: "Use it to name the stage of heart failure for a patient with risk factors or established disease. It complements, and does not replace, the NYHA class.",
      method: [
        "Stage A: risk factors, with no structural disease, raised filling pressure or biomarker rise.",
        "Stage B: structural disease, raised filling pressures, or raised natriuretic peptide or troponin, with no symptoms.",
        "Stage C: structural disease with current or past symptoms.",
        "Stage D: marked symptoms and repeated admissions despite guideline-directed therapy.",
      ],
      cautions: [
        "A patient with symptoms but no risk factor, no structural disease and no raised filling pressure cannot be staged here. Recheck the history.",
        "Treatment notes are a short summary of the 2022 guideline. Use the full text for decisions.",
      ],
    },
    references: [{ text: "Heidenreich PA, Bozkurt B, Aguilar D, et al. Circulation. 2022;145(18):e895-e1032.", url: "https://pubmed.ncbi.nlm.nih.gov/35363499/" }],
  },
];

export default calcs;
