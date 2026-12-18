import { clamp, logistic, num, pick, round, sum, yes } from "../kit";
import type { Calc, Outcome, Tone } from "../types";

/** Points for a value: the number of lower edges it has reached picks the entry. */
function step(value: number, edges: readonly number[], points: readonly number[]): number {
  return points[edges.filter((edge) => value >= edge).length];
}

// ---- Pooled cohort equations (Goff 2013, appendix 7) ----
interface PceCoefficients {
  lnAge: number;
  lnAgeSquared: number;
  lnTotal: number;
  lnAgeTotal: number;
  lnHdl: number;
  lnAgeHdl: number;
  lnTreatedSbp: number;
  lnAgeTreatedSbp: number;
  lnUntreatedSbp: number;
  lnAgeUntreatedSbp: number;
  smoker: number;
  lnAgeSmoker: number;
  diabetes: number;
  mean: number;
  survival10: number;
}

const PCE: Record<"whiteFemale" | "blackFemale" | "whiteMale" | "blackMale", PceCoefficients> = {
  whiteFemale: { lnAge: -29.799, lnAgeSquared: 4.884, lnTotal: 13.54, lnAgeTotal: -3.114, lnHdl: -13.578, lnAgeHdl: 3.149, lnTreatedSbp: 2.019, lnAgeTreatedSbp: 0, lnUntreatedSbp: 1.957, lnAgeUntreatedSbp: 0, smoker: 7.574, lnAgeSmoker: -1.665, diabetes: 0.661, mean: -29.18, survival10: 0.9665 },
  blackFemale: { lnAge: 17.114, lnAgeSquared: 0, lnTotal: 0.94, lnAgeTotal: 0, lnHdl: -18.92, lnAgeHdl: 4.475, lnTreatedSbp: 29.291, lnAgeTreatedSbp: -6.432, lnUntreatedSbp: 27.82, lnAgeUntreatedSbp: -6.087, smoker: 0.691, lnAgeSmoker: 0, diabetes: 0.874, mean: 86.61, survival10: 0.9533 },
  whiteMale: { lnAge: 12.344, lnAgeSquared: 0, lnTotal: 11.853, lnAgeTotal: -2.664, lnHdl: -7.99, lnAgeHdl: 1.769, lnTreatedSbp: 1.797, lnAgeTreatedSbp: 0, lnUntreatedSbp: 1.764, lnAgeUntreatedSbp: 0, smoker: 7.837, lnAgeSmoker: -1.795, diabetes: 0.658, mean: 61.18, survival10: 0.9144 },
  blackMale: { lnAge: 2.469, lnAgeSquared: 0, lnTotal: 0.302, lnAgeTotal: 0, lnHdl: -0.307, lnAgeHdl: 0, lnTreatedSbp: 1.916, lnAgeTreatedSbp: 0, lnUntreatedSbp: 1.809, lnAgeUntreatedSbp: 0, smoker: 0.549, lnAgeSmoker: 0, diabetes: 0.645, mean: 19.54, survival10: 0.8954 },
};

interface PceInput {
  male: boolean;
  black: boolean;
  age: number;
  total: number;
  hdl: number;
  sbp: number;
  treated: boolean;
  smoker: boolean;
  diabetes: boolean;
}

/** Ten-year risk of a first hard ASCVD event, in percent, unrounded. */
function pooledCohortRisk(input: PceInput): number {
  const key = `${input.black ? "black" : "white"}${input.male ? "Male" : "Female"}` as keyof typeof PCE;
  const c = PCE[key];
  const lnAge = Math.log(input.age);
  const lnSbp = Math.log(input.sbp);
  const lnTotal = Math.log(input.total);
  const lnHdl = Math.log(input.hdl);
  const smoker = input.smoker ? 1 : 0;
  const sbpTerm = input.treated ? c.lnTreatedSbp * lnSbp + c.lnAgeTreatedSbp * lnAge * lnSbp : c.lnUntreatedSbp * lnSbp + c.lnAgeUntreatedSbp * lnAge * lnSbp;
  const linear =
    c.lnAge * lnAge +
    c.lnAgeSquared * lnAge ** 2 +
    c.lnTotal * lnTotal +
    c.lnAgeTotal * lnAge * lnTotal +
    c.lnHdl * lnHdl +
    c.lnAgeHdl * lnAge * lnHdl +
    sbpTerm +
    c.smoker * smoker +
    c.lnAgeSmoker * lnAge * smoker +
    c.diabetes * (input.diabetes ? 1 : 0);
  return (1 - c.survival10 ** Math.exp(linear - c.mean)) * 100;
}

interface RiskGroup {
  upTo: number;
  tone: Tone;
  label: string;
  advice: string;
}

const PCE_GROUPS: RiskGroup[] = [
  { upTo: 4.9, tone: "ok", label: "Low risk (under 5%)", advice: "Lifestyle advice. A statin is seldom needed unless LDL is 160 mg/dL or higher." },
  { upTo: 7.4, tone: "caution", label: "Borderline risk (5% to under 7.5%)", advice: "Discuss risk. A moderate-intensity statin may be reasonable if risk enhancers are present." },
  { upTo: 19.9, tone: "elevated", label: "Intermediate risk (7.5% to under 20%)", advice: "A moderate-intensity statin is advised after a risk discussion, aiming for at least 30% LDL lowering." },
  { upTo: Infinity, tone: "alarm", label: "High risk (20% or more)", advice: "A statin is advised, aiming for at least 50% LDL lowering (high intensity)." },
];

// Diabetes at 40 to 75 calls for a statin whatever the calculated risk, so it replaces the "statin seldom needed" advice below 7.5%.
const DIABETES_ADVICE = "Diabetes at age 40 to 75 calls for at least a moderate-intensity statin whatever the 10-year risk. A high-intensity statin is reasonable with several other risk factors.";
const diabetesOverrides = (risk: number, diabetes: number, age: number): boolean => diabetes === 1 && age <= 75 && risk <= PCE_GROUPS[1].upTo;

const groupFor = (risk: number): RiskGroup => PCE_GROUPS.find((group) => risk <= group.upTo) ?? PCE_GROUPS[PCE_GROUPS.length - 1];

const SEX_OPTIONS: [string, number][] = [["Female", 0], ["Male", 1]];
const RACE_OPTIONS: [string, number][] = [["White", 1], ["African American", 2], ["Other", 3]];

// ---- MAGGIC (Pocock 2013): mortality in percent for scores 0 to 50 ----
const MAGGIC_ONE_YEAR = [1.5, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 2.9, 3.2, 3.6, 3.9, 4.3, 4.8, 5.2, 5.8, 6.3, 7, 7.7, 8.4, 9.3, 10.2, 11.1, 12.2, 13.4, 14.7, 16, 17.5, 19.1, 20.9, 22.7, 24.8, 26.9, 29.2, 31.6, 34.2, 36.9, 39.8, 42.7, 45.8, 49, 52.3, 55.7, 59.1, 62.5, 65.9, 69.2, 72.5, 75.7, 78.7, 81.6, 84.2];
const MAGGIC_THREE_YEAR = [3.9, 4.3, 4.8, 5.2, 5.8, 6.3, 7, 7.7, 8.4, 9.2, 10.2, 11.1, 12.2, 13.4, 14.6, 16, 17.5, 19.1, 20.9, 22.7, 24.7, 26.9, 29.2, 31.6, 34.2, 36.9, 39.7, 42.7, 45.8, 49, 52.3, 55.6, 59, 62.5, 65.8, 69.2, 72.5, 75.6, 78.7, 81.5, 84.2, 86.6, 88.9, 90.8, 92.6, 94.1, 95.3, 96.4, 97.3, 98, 98.5];
const MAGGIC_MAX = MAGGIC_ONE_YEAR.length - 1;
const MAGGIC_EF_EDGES = [30, 40];
const MAGGIC_AGE_EDGES = [55, 60, 65, 70, 75, 80];
const MAGGIC_AGE_POINTS = [
  [0, 1, 2, 4, 6, 8, 10],
  [0, 2, 4, 6, 8, 10, 13],
  [0, 3, 5, 7, 9, 12, 15],
];
const MAGGIC_SBP_EDGES = [110, 120, 130, 140, 150];
const MAGGIC_SBP_POINTS = [
  [5, 4, 3, 2, 1, 0],
  [3, 2, 1, 1, 0, 0],
  [2, 1, 1, 0, 0, 0],
];
const MAGGIC_CREATININE_UMOL_PER_MGDL = 88.4;

// ---- GWTG-HF (Peterson 2010) ----
const GWTG_SBP = { edges: [60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200], points: [28, 26, 24, 23, 21, 19, 17, 15, 13, 11, 9, 8, 6, 4, 2, 0] };
const GWTG_BUN = { edges: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150], points: [0, 2, 4, 6, 8, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 28] };
const GWTG_SODIUM = { edges: [131, 134, 137, 139], points: [4, 3, 2, 1, 0] };
const GWTG_AGE = { edges: [20, 30, 40, 50, 60, 70, 80, 90, 100, 110], points: [0, 3, 6, 8, 11, 14, 17, 19, 22, 25, 28] };
const GWTG_HEART_RATE = { edges: [80, 85, 90, 95, 100, 105], points: [0, 1, 3, 4, 5, 6, 8] };
const GWTG_NON_BLACK_POINTS = 3;
const GWTG_BANDS: { upTo: number; tone: Tone; verdict: string }[] = [
  { upTo: 33, tone: "ok", verdict: "Under 1% predicted in-hospital mortality" },
  { upTo: 50, tone: "ok", verdict: "1% to 5% predicted in-hospital mortality" },
  { upTo: 57, tone: "caution", verdict: "5% to 10% predicted in-hospital mortality" },
  { upTo: 61, tone: "caution", verdict: "10% to 15% predicted in-hospital mortality" },
  { upTo: 65, tone: "elevated", verdict: "15% to 20% predicted in-hospital mortality" },
  { upTo: 70, tone: "elevated", verdict: "20% to 30% predicted in-hospital mortality" },
  { upTo: 74, tone: "alarm", verdict: "30% to 40% predicted in-hospital mortality" },
  { upTo: 78, tone: "alarm", verdict: "40% to 50% predicted in-hospital mortality" },
  { upTo: Infinity, tone: "alarm", verdict: "Over 50% predicted in-hospital mortality" },
];

// ---- EHMRG (Lee 2012) ----
const EHMRG_ADJUSTMENT = 12;
const EHMRG_GROUPS: { upTo: number; group: string; mortality: string; tone: Tone; verdict: string }[] = [
  { upTo: -49.1, group: "Group 1", mortality: "0.5%", tone: "ok", verdict: "Lowest 7-day risk group" },
  { upTo: -15.9, group: "Group 2", mortality: "0.3%", tone: "ok", verdict: "Low 7-day risk group" },
  { upTo: 17.9, group: "Group 3", mortality: "0.7%", tone: "caution", verdict: "Intermediate 7-day risk group" },
  { upTo: 56.5, group: "Group 4", mortality: "2.1%", tone: "elevated", verdict: "Raised 7-day risk group" },
  { upTo: 89.3, group: "Group 5a", mortality: "3.3%", tone: "alarm", verdict: "High 7-day risk group" },
  { upTo: Infinity, group: "Group 5b", mortality: "8.5%", tone: "alarm", verdict: "Highest 7-day risk group" },
];

// ---- Infective endocarditis mortality (Park 2016) ----
const IE_CONSTANT = 4;

const calcs: Calc[] = [
  {
    slug: "acef-ii-score",
    name: "ACEF II Score, Cardiac Surgery Mortality",
    description: "Estimates 30-day mortality after cardiac surgery from age, ejection fraction, creatinine, anaemia and urgency.",
    category: "cardiology",
    alsoIn: ["surgery", "critical-care", "anesthesia"],
    keywords: ["acef ii", "cardiac surgery", "operative mortality", "ejection fraction", "euroscore", "preoperative risk"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      num("ef", "Left ventricular ejection fraction", "percent", 10, 80, { hint: "Most recent assessment" }),
      pick("creat", "Serum creatinine before surgery", [["2.0 mg/dL (177 µmol/L) or lower", 0], ["Above 2.0 mg/dL (177 µmol/L)", 2]], { initial: 0 }),
      yes("emsurg", "Emergency operation", 3, { hint: "Needed before the start of the next working day after the decision to operate" }),
      num("hematocrit", "Haematocrit before surgery", "percent", 10, 65),
    ],
    compute: ({ age, ef, creat, emsurg, hematocrit }) => {
      const anaemiaPoints = Math.max(0, 0.2 * (36 - hematocrit));
      const score = age / ef + creat + emsurg + anaemiaPoints;
      const risk = logistic(-4.86 + 0.75 * score);
      const tone: Tone = risk < 3 ? "ok" : risk < 6 ? "caution" : risk < 12 ? "elevated" : "alarm";
      return {
        value: round(risk, 1),
        unit: "% 30-day mortality",
        tone,
        verdict: risk < 3 ? "Low predicted operative mortality" : risk < 6 ? "Moderate predicted operative mortality" : risk < 12 ? "High predicted operative mortality" : "Very high predicted operative mortality",
        detail: "Predicted chance of death within 30 days of the operation. The tone bands are ours, not published cut-offs.",
        rows: [["ACEF II score", String(round(score, 2))]],
      };
    },
    guide: {
      use: "Use it before elective, urgent or emergency cardiac surgery for a quick risk estimate that needs only five items.",
      method: [
        "Score = age ÷ ejection fraction",
        "Add 2 if creatinine is above 2.0 mg/dL, and 3 for emergency surgery",
        "Add 0.2 × (36 − haematocrit) when haematocrit is under 36%",
        "Probability of death = 1 ÷ (1 + e^−x), with x = −4.86 + 0.75 × score",
      ],
      cautions: [
        "Frailty, lung disease and the details of the procedure are not included, so risk may be underestimated.",
        "Use it with clinical judgement and a fuller model, not on its own.",
        "The source gives no floor for ejection fraction, so very low values raise the score steeply.",
      ],
    },
    references: [{ text: "Ranucci M, Pistuddi V, Scolletta S, De Vincentiis C, Menicanti L. Eur Heart J. 2018;39(23):2183-2189.", url: "https://pubmed.ncbi.nlm.nih.gov/28498904/" }],
  },
  {
    slug: "ascvd-pooled-cohort-equations",
    name: "ASCVD 10-Year Risk, Pooled Cohort Equations (2013)",
    description: "Ten-year risk of a first heart attack or stroke for adults aged 40 to 79 without known cardiovascular disease.",
    category: "cardiology",
    alsoIn: ["community-medicine", "pharmacology", "medicine"],
    keywords: ["ascvd", "pooled cohort equations", "cardiovascular risk", "statin", "aha acc", "10-year risk", "pce"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 40, 79),
      yes("diabetes", "Diabetes"),
      pick("sex", "Sex", SEX_OPTIONS),
      yes("smoker", "Current smoker"),
      num("chol_total", "Total cholesterol", "cholesterol", 130, 320),
      num("chol_hdl", "HDL cholesterol", "cholesterol", 20, 100),
      num("sbp", "Systolic blood pressure", "mmHg", 90, 200),
      yes("bptreated", "Treated for high blood pressure"),
      pick("race", "Race", RACE_OPTIONS),
    ],
    compute: ({ age, diabetes, sex, smoker, chol_total, chol_hdl, sbp, bptreated, race }) => {
      const risk = round(
        pooledCohortRisk({ male: sex === 1, black: race === 2, age, total: chol_total, hdl: chol_hdl, sbp, treated: bptreated === 1, smoker: smoker === 1, diabetes: diabetes === 1 }),
        1,
      );
      const group = groupFor(risk);
      const override = diabetesOverrides(risk, diabetes, age);
      return { value: risk, unit: "% over 10 years", tone: override ? "elevated" : group.tone, verdict: group.label, detail: override ? DIABETES_ADVICE : group.advice };
    },
    guide: {
      use: "Use it for adults aged 40 to 79 without known cardiovascular disease and with LDL between 70 and 189 mg/dL, to guide a statin conversation.",
      method: [
        "Each sex and race group has its own sum of coefficients applied to the natural logs of age, cholesterol, HDL and systolic pressure.",
        "Risk = 1 − S10 ^ e^(sum − group mean), where S10 is the group's baseline 10-year survival.",
        "Patients who are neither white nor African American use the white equations.",
      ],
      cautions: [
        "It can overestimate risk in some groups, such as east Asian and Mexican American people, and underestimate it in others, such as south Asian people.",
        "Not for people with known cardiovascular disease or LDL of 190 mg/dL or more.",
        "Risk groups follow the 2018 AHA/ACC cholesterol guideline.",
      ],
    },
    references: [
      { text: "Goff DC Jr, Lloyd-Jones DM, Bennett G, et al. 2013 ACC/AHA guideline on the assessment of cardiovascular risk. Circulation. 2014;129(25 Suppl 2):S49-S73.", url: "https://pubmed.ncbi.nlm.nih.gov/24222018/" },
      { text: "Grundy SM, Stone NJ, Bailey AL, et al. 2018 AHA/ACC guideline on the management of blood cholesterol. Circulation. 2019;139(25):e1082-e1143.", url: "https://pubmed.ncbi.nlm.nih.gov/30586774/" },
    ],
  },
  {
    slug: "ascvd-statin-algorithm",
    name: "ASCVD Statin Decision Algorithm (AHA/ACC 2018)",
    description: "Stepwise statin advice: known ASCVD, very high LDL, or the pooled cohort risk estimate for the rest.",
    category: "cardiology",
    alsoIn: ["pharmacology", "community-medicine", "medicine"],
    keywords: ["ascvd", "statin", "ldl", "cholesterol guideline", "primary prevention", "secondary prevention"],
    kind: "criteria",
    fields: [
      yes("ascvd", "Known atherosclerotic cardiovascular disease", 1, {
        initial: undefined,
        hint: "Acute coronary syndrome, past heart attack, stable angina, revascularisation, stroke, TIA or peripheral artery disease",
      }),
      num("age", "Age", "years", 18, 110, { when: (v) => v.ascvd === 1 }),
      yes("ldl", "LDL cholesterol 190 mg/dL (4.92 mmol/L) or higher", 1, { initial: undefined, when: (v) => v.ascvd === 0 }),
      num("age2", "Age", "years", 40, 79, { when: (v) => v.ascvd === 0 && v.ldl === 0 }),
      yes("diabetes", "Diabetes", 1, { when: (v) => v.ascvd === 0 && v.ldl === 0 }),
      pick("sex", "Sex", SEX_OPTIONS, { when: (v) => v.ascvd === 0 && v.ldl === 0 }),
      num("chol_total", "Total cholesterol", "cholesterol", 130, 320, { when: (v) => v.ascvd === 0 && v.ldl === 0 }),
      num("chol_hdl", "HDL cholesterol", "cholesterol", 20, 100, { when: (v) => v.ascvd === 0 && v.ldl === 0 }),
      num("sbp", "Systolic blood pressure", "mmHg", 90, 200, { when: (v) => v.ascvd === 0 && v.ldl === 0 }),
      yes("bptreated", "Treated for high blood pressure", 1, { when: (v) => v.ascvd === 0 && v.ldl === 0 }),
      yes("smoker", "Current smoker", 1, { when: (v) => v.ascvd === 0 && v.ldl === 0 }),
      pick("race", "Race", RACE_OPTIONS, { when: (v) => v.ascvd === 0 && v.ldl === 0 }),
    ],
    compute: ({ ascvd, age, ldl, age2, diabetes, sex, chol_total, chol_hdl, sbp, bptreated, smoker, race }): Outcome => {
      if (ascvd === 1) {
        return age <= 75
          ? { value: "High-intensity statin", tone: "alarm", verdict: "Clinical ASCVD at 75 or younger", detail: "Give the highest statin dose the patient tolerates, aiming for at least 50% LDL lowering." }
          : { value: "Moderate or high-intensity statin", tone: "elevated", verdict: "Clinical ASCVD above 75", detail: "After assessing frailty and tolerance, starting or continuing a moderate or high-intensity statin is reasonable." };
      }
      if (ldl === 1) return { value: "High-intensity statin", tone: "alarm", verdict: "LDL 190 mg/dL or higher", detail: "Treat without calculating risk. Look for familial hypercholesterolaemia and secondary causes." };
      const risk = round(
        pooledCohortRisk({ male: sex === 1, black: race === 2, age: age2, total: chol_total, hdl: chol_hdl, sbp, treated: bptreated === 1, smoker: smoker === 1, diabetes: diabetes === 1 }),
        1,
      );
      const group = groupFor(risk);
      const override = diabetesOverrides(risk, diabetes, age2);
      return { value: `${risk}% over 10 years`, tone: override ? "elevated" : group.tone, verdict: group.label, detail: override ? DIABETES_ADVICE : group.advice, rows: [["Ten-year ASCVD risk", `${risk}%`]] };
    },
    guide: {
      use: "Use it to work out the statin step in order: known disease first, then very high LDL, then calculated risk.",
      method: [
        "Known ASCVD: high-intensity statin up to age 75, moderate or high intensity above 75.",
        "LDL of 190 mg/dL or more with no ASCVD: high-intensity statin.",
        "Otherwise run the pooled cohort equations: under 5% low, 5 to 7.4% borderline, 7.5 to 19.9% intermediate, 20% or more high.",
      ],
      cautions: [
        "A statin decision also weighs risk enhancers, patient preference and side effects.",
        "Pooled cohort estimates can run high or low in some ethnic groups.",
        "Very-high-risk ASCVD can justify adding a non-statin drug. That step is not covered here.",
      ],
    },
    references: [
      { text: "Grundy SM, Stone NJ, Bailey AL, et al. 2018 AHA/ACC guideline on the management of blood cholesterol. Circulation. 2019;139(25):e1082-e1143.", url: "https://pubmed.ncbi.nlm.nih.gov/30586774/" },
      { text: "Goff DC Jr, Lloyd-Jones DM, Bennett G, et al. Circulation. 2014;129(25 Suppl 2):S49-S73.", url: "https://pubmed.ncbi.nlm.nih.gov/24222018/" },
    ],
  },
  {
    slug: "ehmrg-heart-failure",
    name: "EHMRG, Emergency Heart Failure Mortality Risk Grade",
    description: "Seven-day mortality risk group for patients with acute heart failure in the emergency department, to help decide on admission.",
    category: "cardiology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["ehmrg", "heart failure", "emergency department", "7-day mortality", "admission decision", "acute heart failure"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      yes("ems", "Arrived by ambulance", 60),
      num("sbp", "Systolic blood pressure at triage", "mmHg", 40, 300, { hint: "Values above 160 count as 160" }),
      num("hr", "Heart rate at triage", "bpm", 20, 250, { hint: "Counted as no less than 80 and no more than 120" }),
      num("o2", "Lowest oxygen saturation at triage", "percent", 50, 100, { hint: "Values above 92% count as 92%" }),
      num("cre", "Creatinine", "creatinine", 0.1, 30),
      pick("k", "Potassium", [["3.9 mmol/L or lower", 5], ["4.0 to 4.5 mmol/L", 0], ["4.6 mmol/L or higher", 30]], { initial: 1 }),
      yes("troponin", "Troponin above the upper limit of normal", 60),
      yes("cancer", "Active cancer", 45),
      yes("metolazone", "Takes metolazone at home", 60),
    ],
    compute: ({ age, ems, sbp, hr, o2, cre, k, troponin, cancer, metolazone }) => {
      const score = round(2 * age + ems - Math.min(sbp, 160) + clamp(hr, 80, 120) - 2 * Math.min(o2, 92) + 20 * cre + k + troponin + cancer + metolazone + EHMRG_ADJUSTMENT, 1);
      const group = EHMRG_GROUPS.find((entry) => score <= entry.upTo) ?? EHMRG_GROUPS[EHMRG_GROUPS.length - 1];
      return {
        value: group.group,
        tone: group.tone,
        verdict: group.verdict,
        detail: `About ${group.mortality} died within 7 days in the validation data. Higher groups are the ones to consider for admission.`,
        rows: [["EHMRG score", String(score)], ["7-day mortality in group", group.mortality]],
      };
    },
    guide: {
      use: "Use it in the emergency department for adults with acute heart failure, to separate those at low risk from those who need admission.",
      method: [
        "Score = 2 × age + 60 if brought by ambulance − SBP (at most 160) + heart rate (80 to 120) − 2 × oxygen saturation (at most 92) + 20 × creatinine in mg/dL",
        "Add potassium points (5, 0 or 30), 60 for raised troponin, 45 for active cancer, 60 for home metolazone, and 12.",
        "The score maps to six risk groups with 7-day mortality from 0.3% to 8.5%.",
      ],
      cautions: [
        "Not for patients on dialysis.",
        "Mortality figures come from the validation cohorts of the original paper. Group 1 has a slightly higher figure than group 2 as published.",
        "It does not replace clinical judgement about admission.",
      ],
    },
    references: [
      { text: "Lee DS, Stitt A, Austin PC, et al. Ann Intern Med. 2012;156(11):767-775.", url: "https://pubmed.ncbi.nlm.nih.gov/22665814/" },
      { text: "Lee DS, Lee JS, Schull MJ, et al. Circulation. 2019;139(9):1146-1156.", url: "https://pubmed.ncbi.nlm.nih.gov/30586748/" },
    ],
  },
  {
    slug: "gwtg-hf-risk-score",
    name: "GWTG-HF Risk Score, In-Hospital Heart Failure Mortality",
    description: "Predicts the chance of dying in hospital for patients admitted with heart failure, from routine admission data.",
    category: "cardiology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["gwtg-hf", "get with the guidelines", "heart failure", "in-hospital mortality", "admission risk"],
    kind: "score",
    fields: [
      num("sbp", "Systolic blood pressure", "mmHg", 40, 300),
      num("bun", "Blood urea nitrogen (BUN)", "bun", 2, 250),
      num("na", "Serum sodium", "electrolyte", 100, 175),
      num("age", "Age", "years", 18, 120),
      num("hr", "Heart rate", "bpm", 20, 250),
      yes("copd", "History of COPD", 2),
      pick("black", "Black race", [["No", GWTG_NON_BLACK_POINTS], ["Yes", 0]], { optional: true, hint: "Optional. If left blank it is scored as not Black, which gives the higher estimate." }),
    ],
    compute: ({ sbp, bun, na, age, hr, copd, black }) => {
      const score =
        step(Math.round(sbp), GWTG_SBP.edges, GWTG_SBP.points) +
        step(Math.round(bun), GWTG_BUN.edges, GWTG_BUN.points) +
        step(Math.round(na), GWTG_SODIUM.edges, GWTG_SODIUM.points) +
        step(Math.floor(age), GWTG_AGE.edges, GWTG_AGE.points) +
        step(Math.round(hr), GWTG_HEART_RATE.edges, GWTG_HEART_RATE.points) +
        copd +
        (black ?? GWTG_NON_BLACK_POINTS);
      const band = GWTG_BANDS.find((entry) => score <= entry.upTo) ?? GWTG_BANDS[GWTG_BANDS.length - 1];
      return { value: score, unit: "points", tone: band.tone, verdict: band.verdict, detail: "Use it to decide how closely to monitor and how early to involve a heart failure team." };
    },
    guide: {
      use: "Use it for adults admitted with heart failure, with reduced or preserved ejection fraction, to estimate in-hospital death.",
      method: [
        "Add points for systolic pressure, BUN, sodium, age and heart rate from their ranges.",
        "Add 2 for COPD, and 3 if the patient is not Black.",
        "Read the total against the bands: 33 or less is under 1%, 79 or more is over 50%.",
      ],
      cautions: [
        "It predicts death in hospital only, not after discharge.",
        "Race adds points to the original model. It is optional here, and leaving it blank assumes not Black.",
        "BUN is entered as urea nitrogen. Convert a urea result in mmol/L with the unit selector.",
      ],
    },
    references: [
      { text: "Peterson PN, Rumsfeld JS, Liang L, et al. Circ Cardiovasc Qual Outcomes. 2010;3(1):25-32.", url: "https://pubmed.ncbi.nlm.nih.gov/20123668/" },
      { text: "Lagu T, Pekow PS, Shieh MS, et al. Circ Heart Fail. 2016;9(8):e002912.", url: "https://pubmed.ncbi.nlm.nih.gov/27514749/" },
    ],
  },
  {
    slug: "infective-endocarditis-mortality-score",
    name: "Infective Endocarditis 6-Month Mortality Score",
    description: "Estimates six-month mortality in definite infective endocarditis from host, microbiology and complication factors.",
    category: "cardiology",
    alsoIn: ["microbiology", "surgery", "critical-care"],
    keywords: ["infective endocarditis", "ie mortality", "endocarditis", "valve surgery", "6-month mortality"],
    kind: "score",
    fields: [
      pick("age", "Age", [["45 years or younger", 0], ["46 to 60 years", 2], ["61 to 70 years", 3], ["Over 70 years", 4]]),
      yes("dialysis", "History of dialysis", 3),
      yes("nosocomial", "Hospital-acquired infection", 2),
      yes("prosthetic", "Prosthetic valve endocarditis", 1),
      yes("sx", "Symptoms for more than 1 month before admission", -1),
      yes("staph", "Staphylococcus aureus", 1),
      yes("viridans", "Viridans group streptococci", -2),
      yes("aveg", "Vegetation on the aortic valve", 1),
      yes("mveg", "Vegetation on the mitral valve", 1),
      yes("nyha", "Heart failure, NYHA class 3 or 4", 3),
      yes("stroke", "Stroke", 2),
      yes("valv", "Paravalvular complication", 2),
      yes("bact", "Persistent bacteraemia", 2),
      yes("surg", "Surgical treatment", -2),
    ],
    compute: (values) => {
      const total = sum(values) + IE_CONSTANT;
      const risk = round(clamp(2.416 * total + 0.109 * total ** 2 - 4.849, 0, 100));
      const tone: Tone = risk < 15 ? "ok" : risk < 30 ? "caution" : risk < 50 ? "elevated" : "alarm";
      return {
        value: risk,
        unit: "% 6-month mortality",
        tone,
        verdict: tone === "ok" ? "Lower risk of death" : tone === "caution" ? "Moderate risk of death" : tone === "elevated" ? "High risk of death" : "Very high risk of death",
        detail: "In the source cohort, mortality ranged from 10% in the lowest-risk fifth to 53% in the highest. The tone bands are ours.",
        rows: [["Total points (including the constant of 4)", String(total)]],
      };
    },
    guide: {
      use: "Use it in confirmed infective endocarditis to judge prognosis and the need to involve cardiac surgery and infectious disease teams early.",
      method: [
        "Add the points for the factors present, then add a constant of 4.",
        "Risk % = 2.416 × score + 0.109 × score² − 4.849",
        "Results are limited to 0 to 100%.",
      ],
      cautions: [
        "Surgery lowers the score, yet the sickest patients are often not offered it. Do not read the points as proof that surgery helps.",
        "Built in referral centres with endocarditis expertise. Results may differ elsewhere.",
        "Very high scores were rare in the source data, so the equation is extrapolated there.",
      ],
    },
    references: [{ text: "Park LP, Chu VH, Peterson G, et al. J Am Heart Assoc. 2016;5(4):e003016.", url: "https://pubmed.ncbi.nlm.nih.gov/27091180/" }],
  },
  {
    slug: "maggic-heart-failure-risk",
    name: "MAGGIC Heart Failure Risk Score",
    description: "Integer score for 1-year and 3-year mortality in chronic heart failure, with reduced or preserved ejection fraction.",
    category: "cardiology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["maggic", "heart failure", "survival", "mortality", "ejection fraction", "prognosis"],
    kind: "score",
    fields: [
      num("age", "Age", "years", 18, 110),
      num("ef", "Ejection fraction", "percent", 5, 85),
      num("sbp", "Systolic blood pressure", "mmHg", 50, 260),
      num("bmi", "Body mass index", "bmi", 10, 70),
      num("cr", "Creatinine", "creatinine", 0.2, 30, { hint: "eGFR would be a better marker of kidney function, but this score uses creatinine" }),
      pick("nyha", "NYHA class", [["Class I", 0], ["Class II", 2], ["Class III", 6], ["Class IV", 8]]),
      pick("sex", "Sex", [["Female", 0], ["Male", 1]]),
      yes("smoke", "Current smoker", 1),
      yes("dm", "Diabetes", 3),
      yes("copd", "COPD", 2),
      yes("hfdx", "Heart failure diagnosed 18 months ago or more", 2),
      yes("bb", "Takes a beta blocker", 0, { no: 3, initial: 1 }),
      yes("ace", "Takes an ACE inhibitor or ARB", 0, { no: 1, initial: 1 }),
    ],
    compute: ({ age, ef, sbp, bmi, cr, nyha, sex, smoke, dm, copd, hfdx, bb, ace }) => {
      const tier = step(ef, MAGGIC_EF_EDGES, [0, 1, 2]);
      const points =
        step(ef, [20, 25, 30, 35, 40], [7, 6, 5, 3, 2, 0]) +
        step(bmi, [15, 20, 25, 30], [6, 5, 3, 2, 0]) +
        step(cr * MAGGIC_CREATININE_UMOL_PER_MGDL, [90, 110, 130, 150, 170, 210, 250], [0, 1, 2, 3, 4, 5, 6, 8]) +
        step(age, MAGGIC_AGE_EDGES, MAGGIC_AGE_POINTS[tier]) +
        step(sbp, MAGGIC_SBP_EDGES, MAGGIC_SBP_POINTS[tier]) +
        nyha + sex + smoke + dm + copd + hfdx + bb + ace;
      const capped = Math.min(points, MAGGIC_MAX);
      const prefix = points > MAGGIC_MAX ? "At least " : "";
      const oneYear = MAGGIC_ONE_YEAR[capped];
      const threeYear = MAGGIC_THREE_YEAR[capped];
      const tone: Tone = threeYear < 10 ? "ok" : threeYear < 25 ? "caution" : threeYear < 50 ? "elevated" : "alarm";
      return {
        value: points,
        unit: "points",
        tone,
        verdict: `${prefix}${oneYear}% die within 1 year, ${prefix}${threeYear}% within 3 years`,
        detail: "These are mean figures for patients with the same score. The tone bands are ours.",
        rows: [["1-year mortality", `${prefix}${oneYear}%`], ["3-year mortality", `${prefix}${threeYear}%`]],
      };
    },
    guide: {
      use: "Use it for adults with chronic heart failure to put a number on prognosis when planning treatment and follow-up.",
      method: [
        "Add points for ejection fraction, BMI, creatinine, NYHA class, sex, smoking, diabetes, COPD, time since diagnosis and missing beta blocker or ACE inhibitor/ARB.",
        "Age and systolic pressure points depend on the ejection fraction group (under 30, 30 to 39, 40 or more).",
        "Look the total up in the 0 to 50 table of 1-year and 3-year mortality.",
      ],
      cautions: [
        "Natriuretic peptides are not in the model.",
        "It was less well validated outside the cohorts it came from, particularly with reduced ejection fraction.",
        "A total above 50 is shown as at least the 50-point figure.",
      ],
    },
    references: [{ text: "Pocock SJ, Ariti CA, McMurray JJ, et al. Eur Heart J. 2013;34(19):1404-1413.", url: "https://pubmed.ncbi.nlm.nih.gov/23095984/" }],
  },
];

export default calcs;
