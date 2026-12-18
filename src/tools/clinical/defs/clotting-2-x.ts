/** Clotting and bleeding risk scores, part x: venous thrombosis rules, bleeding scores, familial hypercholesterolaemia, PE tools, and related prognostic scores. */
import { bandFor, heading, logistic, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc, Outcome, Values } from "../types";

// MYSEC-PM: 0.15 points per year of age plus the marker points.
const MYSEC_AGE_POINTS = 0.15;
const MYSEC_IDS = ["hb", "plt", "blst", "calr", "symp"] as const;

// POMPE-C logistic model: log-odds of death within 30 days.
const POMPE_INTERCEPT = 3.718;
const POMPE_LOW_RISK_LIMIT = 5;

// TRiP(cast): log-odds of venous thromboembolism at 3 months.
const TRIP_INTERCEPT = -6.677015;
const TRIP_SLOPE = 0.3332203;
const TRIP_HIGH_FROM = 7;

const RIETE_BANDS: Band[] = [
  { upTo: 0, tone: "ok", verdict: "Low risk of major bleeding", detail: "About 0.3% had a major bleed in the first 3 months of treatment in the original registry." },
  { upTo: 4, tone: "caution", verdict: "Intermediate risk of major bleeding", detail: "About 2.6% had a major bleed in the first 3 months of treatment in the original registry." },
  { upTo: Infinity, tone: "alarm", verdict: "High risk of major bleeding", detail: "About 7.3% had a major bleed in the first 3 months of treatment in the original registry." },
];

// Rockall: [highest score in the row, rebleeding %, death %]. The last row is "8 or more".
const ROCKALL_COMPLETE: [number, string, string][] = [
  [0, "4.9", "0"], [1, "3.4", "0"], [2, "5.3", "0.2"], [3, "11.2", "2.9"], [4, "14.1", "5.3"],
  [5, "24.1", "10.8"], [6, "32.9", "17.3"], [7, "43.8", "27"], [Infinity, "41.8", "41.1"],
];
const ROCKALL_PRE_DEATH = ["0.2", "2.4", "5.6", "11", "24.6", "39.6", "48.9", "50"];

const rockallTone = (score: number): Band["tone"] => (score <= 2 ? "ok" : score <= 4 ? "caution" : score <= 6 ? "elevated" : "alarm");
const rockallVerdict = (score: number): string => (score <= 2 ? "Low risk" : score <= 4 ? "Intermediate risk" : score <= 6 ? "High risk" : "Very high risk");

const ROCKALL_COMPLETE_BANDS: Band[] = ROCKALL_COMPLETE.map(([upTo, rebleed, death]) => ({
  upTo,
  tone: rockallTone(upTo),
  verdict: rockallVerdict(upTo),
  detail: `In the original series about ${rebleed}% rebled and about ${death}% died.`,
}));

const ROCKALL_PRE_BANDS: Band[] = ROCKALL_PRE_DEATH.map((death, score) => ({
  upTo: score === ROCKALL_PRE_DEATH.length - 1 ? Infinity : score,
  tone: rockallTone(score),
  verdict: rockallVerdict(score),
  detail: `In the original series about ${death}% died.`,
}));

// Simon Broome lipid limits in mg/dL: [total cholesterol, LDL cholesterol]. Values must exceed them.
const BROOME_ADULT = { total: 290, ldl: 190 } as const;
const BROOME_CHILD = { total: 260, ldl: 155 } as const;

// MEDPED total cholesterol cut-offs in mg/dL. Rows: age groups. Columns: first, second, third degree relative, general population.
const MEDPED_CUTOFFS: readonly (readonly number[])[] = [
  [220, 230, 240, 270],
  [240, 250, 260, 290],
  [270, 280, 290, 340],
  [290, 300, 310, 360],
];

const VILLALTA_ITEM_IDS = ["pain", "cramps", "heavy", "pa", "pru", "pe", "skin", "hyper", "red", "ve", "calf"] as const;
const VILLALTA_BANDS: Band[] = [
  { upTo: 4, tone: "ok", verdict: "No post-thrombotic syndrome" },
  { upTo: 9, tone: "caution", verdict: "Mild post-thrombotic syndrome", detail: "Compression stockings and leg elevation are the usual first steps." },
  { upTo: 14, tone: "elevated", verdict: "Moderate post-thrombotic syndrome", detail: "Compression and activity advice, with review if symptoms limit daily life." },
  { upTo: Infinity, tone: "alarm", verdict: "Severe post-thrombotic syndrome", detail: "Consider referral to a vascular specialist, especially with an ulcer." },
];

const VTE_BLEED_BANDS: Band[] = [
  { upTo: 1.5, tone: "ok", verdict: "Low bleeding risk", detail: "Fewer major bleeds are expected than in the elevated group." },
  { upTo: Infinity, tone: "elevated", verdict: "Elevated bleeding risk", detail: "Fix what can be fixed, follow the patient more closely, and weigh drug choice and duration with care." },
];

const EPIPHANY_CDR_IDS = ["bp", "o2", "rr", "pulse", "dyspnea", "hemorrhage"] as const;
const cdr = (values: Values): number => sum(values, EPIPHANY_CDR_IDS);
const EPIPHANY_RESULTS: Record<"low" | "intermediate" | "high", Outcome> = {
  low: { value: "Low risk", tone: "ok", verdict: "Low risk of serious complications", detail: "About 1.6% had a serious complication within 15 days and about 1.3% died within 30 days." },
  intermediate: { value: "Intermediate risk", tone: "elevated", verdict: "Intermediate risk of serious complications", detail: "About 9.4% had a serious complication within 15 days and about 8.9% died within 30 days." },
  high: { value: "High risk", tone: "alarm", verdict: "High risk of serious complications", detail: "About 30.6% had a serious complication within 15 days and about 23.3% died within 30 days." },
};

const ARC_MAJOR_IDS = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n"] as const;
const ARC_MINOR_IDS = ["o", "p", "q", "r", "s", "t"] as const;

// RoPE rows: [PFO-attributable fraction, 2-year recurrence] for scores up to 3, then 4 to 8, then 9 to 10.
const ROPE_ROWS: readonly (readonly [string, string])[] = [
  ["0% (0 to 4)", "20% (12 to 28)"],
  ["38% (25 to 48)", "12% (6 to 18)"],
  ["34% (21 to 45)", "7% (3 to 11)"],
  ["62% (54 to 68)", "8% (4 to 12)"],
  ["72% (66 to 76)", "6% (2 to 10)"],
  ["84% (79 to 87)", "6% (2 to 10)"],
  ["88% (83 to 91)", "2% (0 to 4)"],
];
const ROPE_AGE_STEPS = [[30, 5], [40, 4], [50, 3], [60, 2], [70, 1]] as const;
const ropeAgePoints = (age: number): number => ROPE_AGE_STEPS.find(([below]) => age < below)?.[1] ?? 0;

const villaltaGrade = (id: string, label: string, hint?: string) =>
  pick(id, label, [["Absent", 0], ["Mild", 1], ["Moderate", 2], ["Severe", 3]], { initial: 0, hint });

const calcs: Calc[] = [
  {
    slug: "mysec-pm-score",
    name: "MYSEC-PM Prognostic Model (post-PV and post-ET myelofibrosis)",
    description: "Estimates survival risk group at diagnosis for myelofibrosis that has arisen from polycythaemia vera or essential thrombocythaemia.",
    category: "hematology",
    alsoIn: ["oncology", "pathology", "medicine"],
    keywords: ["mysec-pm", "myelofibrosis", "polycythemia vera", "essential thrombocythemia", "secondary myelofibrosis", "prognosis"],
    kind: "score",
    fields: [
      num("age", "Age at diagnosis of secondary myelofibrosis", "years", 18, 110),
      yes("hb", "Haemoglobin below 11 g/dL", 2),
      yes("plt", "Platelets below 150 × 10⁹/L", 1),
      yes("blst", "Blasts in the blood at 3% or more", 2),
      yes("calr", "CALR gene not mutated", 2),
      yes("symp", "Constitutional symptoms", 1, { hint: "Fever, weight loss or night sweats" }),
    ],
    compute: ({ age, hb, plt, blst, calr, symp }) => {
      const score = MYSEC_AGE_POINTS * age + sum({ hb, plt, blst, calr, symp }, MYSEC_IDS);
      const rounded = round(score, 2);
      if (score < 11) return { value: rounded, unit: "points", tone: "ok", verdict: "Low risk", detail: "Median survival was not reached in the derivation cohort." };
      if (score < 14) return { value: rounded, unit: "points", tone: "caution", verdict: "Intermediate-1 risk", detail: "Median survival about 9.3 years." };
      if (score < 16) return { value: rounded, unit: "points", tone: "elevated", verdict: "Intermediate-2 risk", detail: "Median survival about 4.5 years." };
      return { value: rounded, unit: "points", tone: "alarm", verdict: "High risk", detail: "Median survival about 2.0 years." };
    },
    guide: {
      use: "Use it at the time secondary myelofibrosis is diagnosed after polycythaemia vera or essential thrombocythaemia, to place the patient in a risk group.",
      method: ["Age adds 0.15 points for each year.", "Haemoglobin below 11 g/dL adds 2, platelets below 150 adds 1, blasts at 3% or more add 2.", "CALR-unmutated adds 2 and constitutional symptoms add 1.", "Under 11 is low, 11 to under 14 intermediate-1, 14 to under 16 intermediate-2, 16 or more high."],
      cautions: ["Newer treatments may change survival in ways the original cohort could not show.", "High-risk cytogenetic and molecular findings are not part of the score.", "Use it with specialist judgement, not alone, when planning transplant."],
    },
    references: [
      { text: "Passamonti F, Giorgino T, Mora B, et al. Leukemia. 2017;31(12):2726-2731.", url: "https://pubmed.ncbi.nlm.nih.gov/28561069/" },
      { text: "Hernandez-Boluda JC, Pereira A, et al. Leukemia. 2018;32(2):553-555.", url: "https://pubmed.ncbi.nlm.nih.gov/28935991/" },
    ],
  },
  {
    slug: "pompe-c-pe-mortality",
    name: "POMPE-C Tool (30-day mortality of PE in cancer)",
    description: "Estimates the chance of dying within 30 days for a patient with active cancer and a symptomatic pulmonary embolism.",
    category: "hematology",
    alsoIn: ["oncology", "critical-care", "pulmonology"],
    keywords: ["pompe-c", "pulmonary embolism", "cancer", "mortality", "30-day", "venous thromboembolism"],
    kind: "equation",
    fields: [
      yes("dnr", "Do-not-resuscitate wish", 1, { hint: "New or existing, spoken or written" }),
      yes("resp_dist", "Respiratory distress", 1, { hint: "Visible anxiety from breathlessness or effort to breathe" }),
      yes("uls", "One-sided limb swelling", 1, { hint: "New, obvious swelling of one leg or arm that makes the limbs unequal" }),
      yes("ams", "Altered mental state", 1, { hint: "New or different from usual" }),
      yes("hr", "Heart rate of 100 or more in the last 6 hours"),
      num("rr", "Highest respiratory rate in the last 6 hours", "breaths", 4, 80),
      num("wt", "Body weight", "weight", 20, 350),
      num("sat", "Oxygen saturation on room air", "percent", 50, 100),
    ],
    compute: ({ dnr, resp_dist, uls, ams, hr, rr, wt, sat }) => {
      const linear = POMPE_INTERCEPT + 1.551 * dnr + 0.799 * resp_dist + 0.734 * uls + 1.473 * ams + 1.027 * hr + 0.044 * rr - 0.0636 * sat - 0.012 * wt;
      const risk = round(logistic(linear), 1);
      return risk <= POMPE_LOW_RISK_LIMIT
        ? { value: risk, unit: "%", tone: "ok", verdict: "Low risk of death within 30 days", detail: "No patient in this group died within 30 days in the validation sample." }
        : { value: risk, unit: "%", tone: "elevated", verdict: "Higher risk of death within 30 days", detail: "Above 5%, about one in three patients in the validation sample died within 30 days." };
    },
    guide: {
      use: "Use it for a patient with active cancer and a PE found because of symptoms, to separate low-risk patients from those who need closer care.",
      method: ["Log-odds = 3.718 + 1.551 × DNR + 0.799 × distress + 0.734 × limb swelling + 1.473 × mental state + 1.027 × heart rate ≥100 + 0.044 × respiratory rate − 0.0636 × saturation − 0.012 × weight in kg.", "Risk % = 100 ÷ (1 + e^−log-odds). A risk of 5% or less is the low-risk group."],
      cautions: ["Built for symptomatic PE with active cancer, not for PE found by chance on imaging.", "It is not part of current guidelines and has not replaced PESI or sPESI.", "Coefficients are taken from the published model. Check them against the paper before relying on a single figure."],
    },
    references: [{ text: "Kline JA, Roy PM, Than MP, et al. Thromb Res. 2012;129(5):e194-e199.", url: "https://pubmed.ncbi.nlm.nih.gov/22475313/" }],
  },
  {
    slug: "riete-bleeding-score",
    name: "RIETE Bleeding Score",
    description: "Sorts patients with a new DVT or PE by their risk of major bleeding during anticoagulant treatment.",
    category: "hematology",
    alsoIn: ["pulmonology", "cardiology", "pharmacology", "critical-care"],
    keywords: ["riete", "bleeding risk", "anticoagulation", "pulmonary embolism", "deep vein thrombosis", "haemorrhage"],
    kind: "score",
    fields: [
      yes("major_bleeding", "Recent major bleeding", 2),
      yes("creatinine", "Creatinine above 1.2 mg/dL", 1.5, { hint: "106 µmol/L" }),
      yes("anemia", "Anaemia", 1.5, { hint: "Haemoglobin below 13 g/dL in men or below 12 g/dL in women" }),
      yes("malignancy", "History of cancer"),
      yes("pulmonary_embolism", "Clinically overt PE", 1, { hint: "PE that was suspected and confirmed, not found by chance on other tests" }),
      yes("age_75", "Older than 75 years"),
    ],
    bands: RIETE_BANDS,
    guide: {
      use: "Use it when anticoagulation is about to start for acute DVT or PE, to see which patients need the most careful follow-up.",
      method: ["Recent major bleeding 2, creatinine above 1.2 mg/dL 1.5, anaemia 1.5.", "Cancer 1, clinically overt PE 1, age over 75 1.", "0 is low, 1 to 4 intermediate, above 4 high."],
      cautions: ["It was built and tested in the same registry, so true outside validation is limited.", "Outside tests have shown only modest ability to tell patients apart.", "The anaemia cut-off was not fixed in the original paper. The usual sex-specific values are used here."],
    },
    references: [
      { text: "Ruiz-Gimenez N, Suarez C, Gonzalez R, et al. Thromb Haemost. 2008;100(1):26-31.", url: "https://pubmed.ncbi.nlm.nih.gov/18612534/" },
      { text: "Konstantinides SV, Meyer G, Becattini C, et al. Eur Heart J. 2020;41(4):543-603.", url: "https://doi.org/10.1093/eurheartj/ehz405" },
    ],
  },
  {
    slug: "rockall-score-complete",
    name: "Rockall Score, complete (upper GI bleeding after endoscopy)",
    description: "Gives the risk of rebleeding and death after an acute upper gastrointestinal bleed once endoscopy has been done.",
    category: "gastroenterology",
    alsoIn: ["surgery", "medicine", "critical-care"],
    keywords: ["rockall", "upper gi bleed", "gastrointestinal haemorrhage", "endoscopy", "rebleeding", "mortality"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 60 years", 0], ["60 to 79 years", 1], ["80 years or more", 2]]),
      pick("shock", "Circulation", [["No shock: systolic 100 or more and pulse under 100", 0], ["Fast pulse: systolic 100 or more and pulse 100 or more", 1], ["Low blood pressure: systolic under 100", 2]], { initial: 0 }),
      pick("comor", "Other illness", [["None of note", 0], ["Any illness except those in the next option", 2], ["Kidney failure, liver failure or spread cancer", 3]], { initial: 0, hint: "Includes heart failure, ischaemic heart disease, diabetes, COPD and similar conditions" }),
      pick("diag", "Endoscopy diagnosis", [["Mallory-Weiss tear", 0], ["No lesion and no sign of recent bleeding", 0], ["Any other diagnosis", 1], ["Cancer of the upper GI tract", 2]]),
      pick("srh", "Major signs of recent bleeding", [["None", 0], ["Dark spot only", 0], ["Blood in the upper GI tract", 2], ["Adherent clot", 2], ["Visible or spurting vessel", 2]], { initial: 0 }),
    ],
    bands: ROCKALL_COMPLETE_BANDS,
    guide: {
      use: "Use it after endoscopy in a patient with an acute upper GI bleed, to estimate rebleeding and death.",
      method: ["Add the points for age, circulation, other illness, endoscopy diagnosis and signs of recent bleeding.", "The score runs from 0 to 11. Look up the risk figures for the total."],
      cautions: ["Use the pre-endoscopy version when endoscopy has not been done.", "It predicts death better than rebleeding, and it is less precise at the low end.", "Rates come from a 1990s cohort and current care may differ."],
    },
    references: [
      { text: "Rockall TA, Logan RF, Devlin HB, Northfield TC. Gut. 1996;38(3):316-321.", url: "https://pubmed.ncbi.nlm.nih.gov/8675081/" },
      { text: "Vreeburg EM, Terwee CB, Snel P, et al. Gut. 1999;44(3):331-335." },
    ],
  },
  {
    slug: "rockall-score-pre-endoscopy",
    name: "Rockall Score, pre-endoscopy (upper GI bleeding)",
    description: "Estimates the risk of death after an acute upper gastrointestinal bleed from bedside findings, before endoscopy.",
    category: "gastroenterology",
    alsoIn: ["surgery", "medicine", "critical-care"],
    keywords: ["rockall", "pre-endoscopy", "upper gi bleed", "gastrointestinal haemorrhage", "mortality", "triage"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 60 years", 0], ["60 to 79 years", 1], ["80 years or more", 2]]),
      pick("shock", "Circulation", [["No shock: systolic 100 or more and pulse under 100", 0], ["Fast pulse: systolic 100 or more and pulse 100 or more", 1], ["Low blood pressure: systolic under 100", 2]], { initial: 0 }),
      pick("comor", "Other illness", [["None of note", 0], ["Any illness except those in the next option", 2], ["Kidney failure, liver failure or spread cancer", 3]], { initial: 0, hint: "Includes heart failure, ischaemic heart disease, diabetes, COPD and similar conditions" }),
    ],
    bands: ROCKALL_PRE_BANDS,
    guide: {
      use: "Use it for an acute upper GI bleed before endoscopy, to decide how closely the patient needs watching.",
      method: ["Add the points for age, circulation and other illness.", "The score runs from 0 to 7. Look up the mortality for the total."],
      cautions: ["It has not been shown to pick out which individual patients need an intervention.", "It is less accurate for very low-risk patients.", "Rates come from a 1990s cohort and current care may differ."],
    },
    references: [
      { text: "Rockall TA, Logan RF, Devlin HB, Northfield TC. Gut. 1996;38(3):316-321.", url: "https://pubmed.ncbi.nlm.nih.gov/8675081/" },
      { text: "Vreeburg EM, Terwee CB, Snel P, et al. Gut. 1999;44(3):331-335.", url: "https://gut.bmj.com/content/44/3/331.full" },
    ],
  },
  {
    slug: "simon-broome-fh-criteria",
    name: "Simon Broome Criteria for Familial Hypercholesterolaemia",
    description: "Classifies a patient as definite, possible or unlikely familial hypercholesterolaemia from lipids, xanthomas, DNA result and family history.",
    category: "endocrinology",
    alsoIn: ["cardiology", "biochemistry", "medicine", "pediatrics"],
    keywords: ["simon broome", "familial hypercholesterolemia", "fh", "ldl", "tendon xanthoma", "lipids"],
    kind: "criteria",
    fields: [
      pick("age", "Age group", [["Under 16 years", 1], ["16 years or older", 2]]),
      num("tchol", "Total cholesterol", "cholesterol", 50, 1000, { hint: "Before treatment" }),
      num("ldl", "LDL cholesterol", "cholesterol", 20, 800, { hint: "Before treatment" }),
      yes("xan", "Tendon xanthomas", 1, { hint: "In the patient, or in a first or second degree relative" }),
      yes("dna", "DNA evidence of an FH-causing variant", 1, { hint: "Functional variant in LDLR, APOB or PCSK9" }),
      yes("cvd", "Family history of early heart attack", 1, { hint: "Under 50 years in a second degree relative, or under 60 in a first degree relative" }),
      yes("fam", "Family history of very high cholesterol", 1, { hint: "Adult first or second degree relative over 290 mg/dL (7.5 mmol/L), or a child or sibling under 16 over 260 mg/dL (6.7 mmol/L)" }),
    ],
    compute: ({ age, tchol, ldl, xan, dna, cvd, fam }) => {
      const limits = age === 1 ? BROOME_CHILD : BROOME_ADULT;
      const lipidsMet = round(tchol) > limits.total || round(ldl) > limits.ldl;
      const rows: [string, string][] = [["Lipid limits", `Total above ${limits.total} mg/dL or LDL above ${limits.ldl} mg/dL`]];
      // A DNA-proven variant is definite FH whatever the cholesterol, for example on treatment or in cascade testing.
      if (dna === 1) return { value: "Definite FH", tone: "alarm", verdict: "Definite familial hypercholesterolaemia", detail: "Plan lipid-lowering treatment, look for secondary causes and offer family testing.", rows };
      if (!lipidsMet) return { value: "Unlikely", tone: "ok", verdict: "Lipid criteria not met, so FH is unlikely by these criteria", detail: "Treated or borderline values can hide FH. Keep the clinical picture in mind.", rows };
      if (xan === 1) return { value: "Definite FH", tone: "alarm", verdict: "Definite familial hypercholesterolaemia", detail: "Plan lipid-lowering treatment, look for secondary causes and offer family testing.", rows };
      if (cvd === 1 || fam === 1) return { value: "Possible FH", tone: "elevated", verdict: "Possible familial hypercholesterolaemia", detail: "Consider genetic testing and specialist review.", rows };
      return { value: "Unlikely", tone: "caution", verdict: "Lipids are high but no further criterion is met", detail: "FH is not confirmed or excluded. Repeat testing and review the family history.", rows };
    },
    guide: {
      use: "Use it to classify suspected familial hypercholesterolaemia, mainly in UK practice.",
      method: ["Lipids must be high first: total cholesterol above 290 mg/dL or LDL above 190 mg/dL in adults, above 260 or 155 under age 16.", "Definite: high lipids plus tendon xanthomas, or a DNA-proven variant whatever the lipids.", "Possible: high lipids plus an early heart attack or very high cholesterol in the family."],
      cautions: ["Use cholesterol from before treatment. Treated values can fall under the limits, which a DNA-proven variant overrides.", "It may perform less well outside British populations.", "Mmol/L entries are converted at 38.67 and rounded to a whole mg/dL before comparing."],
    },
    references: [
      { text: "Scientific Steering Committee, Simon Broome Register Group. BMJ. 1991;303(6807):893-896.", url: "https://pubmed.ncbi.nlm.nih.gov/1933004/" },
      { text: "Simon Broome Register Group. Atherosclerosis. 1999;142(1):105-112.", url: "https://pubmed.ncbi.nlm.nih.gov/9920511/" },
    ],
  },
  {
    slug: "trip-cast-score",
    name: "TRiP(cast) Score (VTE risk after leg immobilisation)",
    description: "Estimates the 3-month risk of venous thromboembolism in adults whose lower limb injury needs a cast or brace.",
    category: "hematology",
    alsoIn: ["orthopedics", "surgery", "medicine", "community-medicine"],
    keywords: ["trip cast", "venous thromboembolism", "lower limb", "cast", "immobilization", "thromboprophylaxis"],
    kind: "score",
    fields: [
      pick("trauma", "Injury (choose the most severe)", [["Lower-risk injury", 1], ["Intermediate-risk injury", 2], ["Higher-risk injury", 3]], {
        hint: "Lower: one-malleolus ankle fracture, kneecap dislocation, foot fracture, mild sprain, major muscle tear. Intermediate: two- or three-malleolus fracture, kneecap fracture, ankle dislocation, Lisfranc injury, severe sprain. Higher: shin shaft fracture, tibial plateau fracture, Achilles tendon rupture",
      }),
      pick("immobilization", "Type of immobilisation", [["Other cast or brace with sole support", 0], ["Foot cast with free ankle, or semi-rigid support without sole support", 1], ["Lower-leg cast", 2], ["Upper-leg cast", 3]]),
      pick("age", "Age", [["Under 35 years", 0], ["35 to 54 years", 1], ["55 to 74 years", 2], ["75 years or more", 3]]),
      pick("sex", "Sex", [["Female", 0], ["Male", 1]]),
      pick("bmi", "BMI", [["Under 25 kg/m²", 0], ["25 to under 35 kg/m²", 1], ["35 kg/m² or more", 2]]),
      yes("fam_hx", "First degree relative with VTE", 2),
      yes("hx", "Past VTE or known major thrombophilia", 4),
      yes("oc", "Current oestrogen-containing contraceptive or hormone therapy", 4),
      yes("cancer", "Cancer diagnosed in the last 5 years", 3),
      yes("preg", "Pregnant or after delivery", 3),
      yes("other", "Other immobility in the last 3 months", 2, { hint: "Hospital stay, bed rest, flight over 6 hours, or leg paralysis" }),
      yes("surgery", "Surgery in the last 3 months", 2),
      yes("como", "Heart failure, rheumatoid arthritis, chronic kidney disease, COPD or IBD", 1),
      yes("veins", "Chronic venous insufficiency", 1, { hint: "Such as varicose veins" }),
    ],
    compute: (values) => {
      const score = sum(values);
      const risk = round(logistic(TRIP_INTERCEPT + TRIP_SLOPE * score), 1);
      const rows: [string, string][] = [["3-month VTE risk", `${risk}%`]];
      return score < TRIP_HIGH_FROM
        ? { value: score, unit: "points", tone: "ok", verdict: "Low risk of VTE", detail: "Risk is very low, about 0.2 to 0.9% at 3 months. Prophylaxis can usually be withheld.", rows }
        : { value: score, unit: "points", tone: "elevated", verdict: "High risk of VTE", detail: "Prophylactic anticoagulation can be considered after talking through risks and benefits. Absolute event rates stay low.", rows };
    },
    guide: {
      use: "Use it for adults with a lower limb injury treated with a cast or brace, to decide whether preventive anticoagulation is worth discussing.",
      method: ["Add the points of the 14 questions (maximum 34).", "Risk % = 100 ÷ (1 + e^−x), where x = −6.677015 + 0.3332203 × score.", "Under 7 is low risk and 7 or more is high."],
      cautions: ["Not for children or for planned elective surgery.", "A high score is not an automatic reason for anticoagulation. Weigh bleeding risk and preference.", "The risk percentage comes from the logistic equation in the original paper."],
    },
    references: [
      { text: "Nemeth B, Douillet D, le Cessie S, et al. EClinicalMedicine. 2020;20:100270.", url: "https://pubmed.ncbi.nlm.nih.gov/32300734/" },
      { text: "Douillet D, Penaloza A, Viglino D, et al. Lancet. 2024;403(10431):1051-1060.", url: "https://pubmed.ncbi.nlm.nih.gov/38368901/" },
    ],
  },
  {
    slug: "medped-fh-criteria",
    name: "MEDPED Criteria for Familial Hypercholesterolaemia (US)",
    description: "Compares total cholesterol with age-specific cut-offs, adjusted for the closest relative with FH, to support a diagnosis of FH.",
    category: "endocrinology",
    alsoIn: ["cardiology", "biochemistry", "pediatrics", "medicine"],
    keywords: ["medped", "familial hypercholesterolemia", "fh", "total cholesterol", "lipids", "cut-off"],
    kind: "criteria",
    fields: [
      pick("age", "Age", [["Under 20 years", 1], ["20 to 29 years", 2], ["30 to 39 years", 3], ["40 years or older", 4]]),
      pick("rel", "Closest relative with confirmed FH", [["First degree", 1], ["Second degree", 2], ["Third degree", 3], ["No known affected relative (general population)", 4]]),
      num("tchol", "Total cholesterol", "cholesterol", 50, 1000, { hint: "Before treatment" }),
    ],
    compute: ({ age, rel, tchol }) => {
      const cutoff = MEDPED_CUTOFFS[age - 1][rel - 1];
      const rows: [string, string][] = [["Cut-off for this age and relative", `${cutoff} mg/dL`]];
      return tchol > cutoff
        ? { value: "Criteria met", tone: "elevated", verdict: "Total cholesterol is above the FH cut-off", detail: "Look for secondary causes, assess cardiovascular risk, treat and consider screening relatives.", rows }
        : { value: "Criteria not met", tone: "info", verdict: "Total cholesterol is not above the FH cut-off", detail: "This does not exclude FH, especially after treatment or with a strong clinical suspicion.", rows };
    },
    guide: {
      use: "Use it when FH is suspected and a relative is known to have it, since closer relatives lower the cholesterol cut-off.",
      method: ["Choose the age group and the closest affected relative.", "FH criteria are met when total cholesterol is above the matching cut-off (mg/dL).", "Cut-offs run from 220 mg/dL for under 20 with a first degree relative to 360 mg/dL at 40 or older in the general population."],
      cautions: ["It can miss FH when no relative is known or when cholesterol is already lowered by treatment.", "Dutch Lipid Clinic or Simon Broome criteria use more information, including xanthomas and genetics.", "Do not use it as a cardiovascular risk calculator."],
    },
    references: [
      { text: "Williams RR, Hunt SC, Schumacher MC, et al. Am J Cardiol. 1993;72(2):171-176.", url: "https://pubmed.ncbi.nlm.nih.gov/8328379/" },
      { text: "Abdul-Razak S, Rahmat R, Kasim AM, et al. BMC Cardiovasc Disord. 2017;17:264.", url: "https://pubmed.ncbi.nlm.nih.gov/29037163/" },
    ],
  },
  {
    slug: "villalta-score",
    name: "Villalta Score (post-thrombotic syndrome)",
    description: "Grades post-thrombotic syndrome after a leg DVT from symptoms and signs, with ulcer rated as severe.",
    category: "hematology",
    alsoIn: ["cardiology", "surgery", "radiology", "medicine"],
    keywords: ["villalta", "post-thrombotic syndrome", "pts", "deep vein thrombosis", "venous ulcer", "chronic venous disease"],
    kind: "score",
    fields: [
      villaltaGrade("pain", "Pain"),
      villaltaGrade("cramps", "Cramps"),
      villaltaGrade("heavy", "Heaviness"),
      villaltaGrade("pa", "Pins and needles"),
      villaltaGrade("pru", "Itching"),
      villaltaGrade("pe", "Swelling in front of the shin"),
      villaltaGrade("skin", "Skin hardening"),
      villaltaGrade("hyper", "Darker skin colour"),
      villaltaGrade("red", "Redness"),
      villaltaGrade("ve", "Widened veins"),
      villaltaGrade("calf", "Pain when the calf is squeezed"),
      pick("ulcer", "Venous ulcer", [["Absent", 0], ["Present", 15]], { initial: 0, hint: "An ulcer makes the score at least 15" }),
    ],
    compute: (values) => {
      const items = sum(values, VILLALTA_ITEM_IDS);
      const score = values.ulcer === 15 ? Math.max(items, 15) : items;
      const { tone, verdict, detail } = bandFor(score, VILLALTA_BANDS);
      return { value: score, unit: "points", tone, verdict, detail };
    },
    guide: {
      use: "Use it for a patient with an earlier leg DVT who has long-term symptoms or signs, at least 3 to 6 months after the acute event.",
      method: ["Rate 5 symptoms and 6 signs from 0 (absent) to 3 (severe) and add them.", "A venous ulcer sets the score to at least 15.", "0 to 4 no PTS, 5 to 9 mild, 10 to 14 moderate, 15 or more severe."],
      cautions: ["Do not use it in the first 3 to 6 months after DVT or for arm DVT.", "It does not cover other causes of leg symptoms. Examine the whole patient.", "Both what the patient reports and what you find should be rated."],
    },
    references: [
      { text: "Villalta S, Bagatella P, Piccioli A, et al. Haemostasis. 1994;24(Suppl 1):158a." },
      { text: "Kahn SR, Partsch H, Vedantham S, Prandoni P, Kearon C. J Thromb Haemost. 2009;7(5):879-883.", url: "https://doi.org/10.1111/j.1538-7836.2009.03294.x" },
      { text: "Kahn SR. J Thromb Haemost. 2009;7(5):884-888.", url: "https://pubmed.ncbi.nlm.nih.gov/19320818/" },
    ],
  },
  {
    slug: "vte-bleed-score",
    name: "VTE-BLEED Score",
    description: "Flags elevated bleeding risk in patients on stable anticoagulation for a venous thromboembolism, at least 30 days after diagnosis.",
    category: "hematology",
    alsoIn: ["pulmonology", "cardiology", "pharmacology", "critical-care"],
    keywords: ["vte-bleed", "bleeding risk", "anticoagulation", "deep vein thrombosis", "pulmonary embolism", "warfarin"],
    kind: "score",
    fields: [
      yes("age", "Age 60 years or older", 1.5),
      yes("cancer", "Active cancer", 2),
      yes("hypertension", "Man with uncontrolled high blood pressure", 1),
      yes("anemia", "Anaemia", 1.5, { hint: "Haemoglobin below 13 g/dL in men or below 12 g/dL in women" }),
      yes("bleeding", "Earlier bleeding", 1.5),
      yes("cc", "Creatinine clearance 30 to 60 mL/min", 1.5),
    ],
    bands: VTE_BLEED_BANDS,
    guide: {
      use: "Use it in adults whose anticoagulation for DVT or PE is stable, to judge bleeding risk when deciding how long to continue.",
      method: ["Age 60 or more 1.5, active cancer 2, man with uncontrolled hypertension 1.", "Anaemia 1.5, earlier bleeding 1.5, creatinine clearance 30 to 60 mL/min 1.5.", "Under 2 is low and 2 or more is elevated."],
      cautions: ["Not validated when creatinine clearance is below 30 mL/min or when the clinical state is changing fast.", "Surgery, gut disease and antiplatelet drugs are not in the score and may add risk.", "Use it from about 30 days after diagnosis, once treatment is stable."],
    },
    references: [
      { text: "Klok FA, Hosel V, Clemens A, et al. Eur Respir J. 2016;48(5):1369-1376.", url: "https://pubmed.ncbi.nlm.nih.gov/27471209/" },
      { text: "Klok FA, Barco S, Konstantinides SV. Thromb Haemost. 2017;117(6):1164-1170.", url: "https://pubmed.ncbi.nlm.nih.gov/28276566/" },
    ],
  },
  {
    slug: "wells-dvt-score",
    name: "Wells Criteria for DVT",
    description: "Pre-test probability of deep vein thrombosis from clinical findings, to guide D-dimer and ultrasound testing.",
    category: "hematology",
    alsoIn: ["cardiology", "surgery", "orthopedics", "medicine"],
    keywords: ["wells", "dvt", "deep vein thrombosis", "pretest probability", "d-dimer", "leg swelling"],
    kind: "score",
    fields: [
      yes("cancer", "Active cancer", 1, { hint: "Treatment or palliative care within 6 months" }),
      yes("bedridden", "Bed rest for over 3 days, or major surgery within 12 weeks"),
      yes("calf_swelling", "Calf swollen by more than 3 cm compared with the other leg", 1, { hint: "Measured 10 cm below the tibial tuberosity" }),
      yes("superficial_veins", "Collateral superficial veins that are not varicose"),
      yes("leg_swollen", "Whole leg swollen"),
      yes("localized_tenderness", "Tenderness along the deep veins"),
      yes("pitting_edema", "Pitting oedema in the symptomatic leg only"),
      yes("paralysis", "Paralysis, weakness or recent plaster cast of the leg"),
      yes("dvt", "Earlier documented DVT"),
      yes("alt_diagnosis_dvt", "Another diagnosis at least as likely as DVT", -2),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low probability: DVT unlikely", detail: "About 5% have DVT. A negative D-dimer is enough to rule it out." },
      { upTo: 1, tone: "caution", verdict: "Moderate probability: DVT unlikely on the two-level rule", detail: "About 17% have DVT at 1 to 2 points. With a negative D-dimer DVT is unlikely. Otherwise image." },
      { upTo: 2, tone: "elevated", verdict: "Moderate probability: DVT likely on the two-level rule", detail: "About 17% have DVT at 1 to 2 points. Image with ultrasound, whatever the D-dimer." },
      { upTo: Infinity, tone: "alarm", verdict: "High probability: DVT likely", detail: "Prevalence in studies runs from about 17% to over 50%. Image with ultrasound." },
    ],
    guide: {
      use: "Use it in outpatients and the emergency department when a leg DVT is suspected, before D-dimer or ultrasound.",
      method: ["Each finding adds 1 point.", "Another diagnosis as likely as DVT subtracts 2.", "Three levels: 0 or less low, 1 to 2 moderate, 3 or more high. Two levels: 1 or less unlikely, 2 or more likely."],
      cautions: ["Several versions exist. This is the 2003 version.", "It is less reliable in hospital inpatients and in patients with cancer.", "It guides testing and does not make the diagnosis."],
    },
    references: [
      { text: "Wells PS, Hirsh J, Anderson DR, et al. Lancet. 1995;345(8961):1326-1330.", url: "https://pubmed.ncbi.nlm.nih.gov/7752753/" },
      { text: "Wells PS, Anderson DR, Bormanis J, et al. Lancet. 1997;350(9094):1795-1798." },
      { text: "Silveira PC, Ip IK, Goldhaber SZ, et al. JAMA Intern Med. 2015;175(7):1112-1117.", url: "https://pubmed.ncbi.nlm.nih.gov/25985219/" },
    ],
  },
  {
    slug: "wells-pe-score",
    name: "Wells Criteria for Pulmonary Embolism",
    description: "Pre-test probability of pulmonary embolism from clinical findings, to choose D-dimer or imaging.",
    category: "pulmonology",
    alsoIn: ["hematology", "cardiology", "critical-care", "medicine"],
    keywords: ["wells", "pulmonary embolism", "pe", "pretest probability", "d-dimer", "ctpa"],
    kind: "score",
    fields: [
      yes("dvt", "Signs or symptoms of DVT", 3),
      yes("pe", "PE is the leading or an equally likely diagnosis", 3),
      yes("heart_rate_100", "Heart rate above 100", 1.5),
      yes("immobilization_or_surgery", "Immobilised for 3 days or more, or surgery in the last 4 weeks", 1.5),
      yes("previous_pe_dvt", "Earlier objectively proven PE or DVT", 1.5),
      yes("hemoptysis", "Coughing up blood", 1),
      yes("malignancy", "Cancer treated in the last 6 months, or palliative", 1),
    ],
    bands: [
      { upTo: 1.5, tone: "ok", verdict: "Low probability: PE unlikely", detail: "About 1.3% had PE in the emergency department study. Consider D-dimer, or a rule-out rule such as PERC." },
      { upTo: 4, tone: "caution", verdict: "Moderate probability: PE unlikely on the two-level rule", detail: "About 16% had PE at 2 to 6 points. Use D-dimer, then image if it is raised." },
      { upTo: 6, tone: "elevated", verdict: "Moderate probability: PE likely on the two-level rule", detail: "About 16% had PE at 2 to 6 points. Go to CT pulmonary angiography." },
      { upTo: Infinity, tone: "alarm", verdict: "High probability: PE likely", detail: "Go to CT pulmonary angiography without waiting for D-dimer." },
    ],
    guide: {
      use: "Use it when PE is already suspected, to decide between D-dimer and imaging.",
      method: ["Signs of DVT 3, PE leading diagnosis 3.", "Heart rate above 100 1.5, immobility or recent surgery 1.5, earlier PE or DVT 1.5.", "Haemoptysis 1, cancer 1.", "Three levels: under 2, 2 to 6, above 6. Two levels: 4 or less unlikely, above 4 likely."],
      cautions: ["Do not apply it to every patient with chest pain or breathlessness.", "The item 'PE as likely as another diagnosis' rests on clinical judgement.", "It guides testing and does not diagnose PE."],
    },
    references: [
      { text: "Wells PS, Ginsberg JS, Anderson DR, et al. Ann Intern Med. 1998;129(12):997-1005.", url: "https://pubmed.ncbi.nlm.nih.gov/9867786/" },
      { text: "Wells PS, Anderson DR, Rodger M, et al. Ann Intern Med. 2001;135(2):98-107.", url: "https://pubmed.ncbi.nlm.nih.gov/11453709/" },
    ],
  },
  {
    slug: "years-algorithm-pe",
    name: "YEARS Algorithm for Pulmonary Embolism",
    description: "Decides whether a D-dimer alone can rule out PE or CT pulmonary angiography is needed, in pregnant and non-pregnant adults.",
    category: "pulmonology",
    alsoIn: ["hematology", "obstetrics", "critical-care", "radiology"],
    keywords: ["years", "pulmonary embolism", "d-dimer", "pregnancy", "ctpa", "rule out"],
    kind: "criteria",
    fields: [
      yes("pregnant", "Pregnant", 1, { initial: undefined }),
      yes("dvt", "Clinical signs of DVT", 1, { initial: undefined }),
      pick("comp", "Compression ultrasound of the symptomatic leg", [["Abnormal", 0], ["Normal", 1]], { when: (v) => v.pregnant === 1 && v.dvt === 1 }),
      yes("hemoptysis", "Coughing up blood", 1, { initial: undefined, when: (v) => v.pregnant === 0 || (v.pregnant === 1 && v.dvt === 0) }),
      yes("likely", "PE is the most likely diagnosis", 1, { initial: undefined, when: (v) => v.pregnant === 0 || (v.pregnant === 1 && v.dvt === 0) }),
      yes("dimer500", "D-dimer 500 ng/mL FEU or higher", 1, {
        initial: undefined,
        when: (v) =>
          v.pregnant === 1 && v.dvt === 1
            ? v.comp === 1
            : (v.pregnant === 0 || v.dvt === 0) && (v.dvt === 1 || v.hemoptysis === 1 || v.likely === 1),
      }),
      yes("dimer1000", "D-dimer 1000 ng/mL FEU or higher", 1, {
        initial: undefined,
        when: (v) => (v.pregnant === 0 || v.dvt === 0) && v.dvt === 0 && v.hemoptysis === 0 && v.likely === 0,
      }),
    ],
    compute: ({ pregnant, dvt, comp, dimer500, dimer1000 }) => {
      if (pregnant === 1 && dvt === 1 && comp === 0) {
        return { value: "Treat for DVT", tone: "alarm", verdict: "Ultrasound shows DVT", detail: "Treat as venous thromboembolism. CT pulmonary angiography is not needed to start treatment." };
      }
      const threshold = dimer500 === undefined ? 1000 : 500;
      const raised = (dimer500 ?? dimer1000) === 1;
      return raised
        ? { value: "Image", tone: "alarm", verdict: `D-dimer at or above ${threshold} ng/mL FEU: CT pulmonary angiography needed` }
        : { value: "PE excluded", tone: "ok", verdict: `D-dimer below ${threshold} ng/mL FEU: PE ruled out without imaging`, detail: "Keep looking for other causes of the symptoms." };
    },
    guide: {
      use: "Use it in stable adults with suspected PE, including pregnancy, to avoid CT scans when D-dimer is low enough.",
      method: ["Items: signs of DVT, haemoptysis, PE the most likely diagnosis.", "No items: PE is excluded if D-dimer is below 1000 ng/mL FEU. One or more items: the limit is 500 ng/mL FEU.", "In pregnancy with signs of DVT, ultrasound comes first. An abnormal result means treat for DVT."],
      cautions: ["Check whether your laboratory reports FEU or DDU. FEU is about twice DDU.", "Not for patients on therapeutic anticoagulation for 24 hours or more, with life expectancy under 3 months, or with contrast allergy.", "'Most likely diagnosis' depends on the clinician and moves the cut-off."],
    },
    references: [
      { text: "van der Hulle T, Cheung WY, Kooij S, et al. Lancet. 2017;390(10091):289-297.", url: "https://pubmed.ncbi.nlm.nih.gov/28549662/" },
      { text: "van der Pol LM, Tromeur C, Bistervels IM, et al. N Engl J Med. 2019;380(12):1139-1149." },
      { text: "van Es J, Beenen LF, Douma RA, et al. J Thromb Haemost. 2015;13(8):1428-1435.", url: "https://pubmed.ncbi.nlm.nih.gov/25990714/" },
    ],
  },
  {
    slug: "epiphany-index-pe-cancer",
    name: "EPIPHANY Index (PE in cancer)",
    description: "Sorts cancer patients with pulmonary embolism into low, intermediate or high risk of serious complications within 15 days.",
    category: "hematology",
    alsoIn: ["oncology", "pulmonology", "critical-care"],
    keywords: ["epiphany", "pulmonary embolism", "cancer", "hestia", "serious complications", "risk stratification"],
    kind: "criteria",
    fields: [
      pick("bp", "Systolic blood pressure", [["100 mmHg or more", 0], ["Below 100 mmHg", 1]], { initial: 0 }),
      pick("o2", "Arterial oxygen saturation", [["90% or more", 0], ["Below 90%", 1]], { initial: 0 }),
      pick("rr", "Respiratory rate", [["Under 30 breaths/min", 0], ["30 breaths/min or more", 1]], { initial: 0 }),
      pick("pulse", "Pulse", [["Under 110 beats/min", 0], ["110 beats/min or more", 1]], { initial: 0 }),
      yes("dyspnea", "Sudden or worsening breathlessness"),
      yes("hemorrhage", "Relevant bleeding, high bleeding risk, or platelets below 50,000/mm³"),
      pick("ecog", "ECOG performance status", [["Below 2", 0], ["2 or more", 1]], { when: (v) => cdr(v) > 0 }),
      yes("symptoms", "Symptoms from the PE", 1, { initial: undefined, hint: "Chest pain, fainting, or breathlessness of any pattern", when: (v) => cdr(v) > 0 && v.ecog === 0 }),
      pick("tumor", "Tumour response when the PE was found", [["Progressing, unknown or not assessed", 0], ["Complete or partial response, stable, or no disease", 1]], { when: (v) => cdr(v) === 0 }),
      yes("surgery", "Primary tumour surgically removed", 1, { initial: undefined, when: (v) => cdr(v) === 0 && v.tumor === 0 }),
    ],
    compute: ({ bp, o2, rr, pulse, dyspnea, hemorrhage, ecog, symptoms, tumor, surgery }) => {
      const positive = sum({ bp, o2, rr, pulse, dyspnea, hemorrhage }, EPIPHANY_CDR_IDS) > 0;
      const level = positive ? (ecog === 1 || symptoms === 1 ? "high" : "intermediate") : tumor === 1 || surgery === 1 ? "low" : "intermediate";
      return EPIPHANY_RESULTS[level];
    },
    guide: {
      use: "Use it for adults with active cancer or on chemotherapy and a PE seen on imaging, including a chance finding.",
      method: ["Step 1: the rule is positive if any of six items is present: low systolic pressure, low saturation, fast breathing, fast pulse, breathlessness, relevant bleeding risk.", "Positive: ECOG 2 or more is high risk. Otherwise PE symptoms make it high risk and no symptoms intermediate.", "Negative: a responding, stable or disease-free tumour is low risk. Otherwise surgery of the primary is low risk and no surgery intermediate."],
      cautions: ["The tree is built from the published model. Check the original figure for any single patient.", "No guideline uses the EPIPHANY groups.", "Excluded in the study: PE more than a month before the cancer diagnosis, adjuvant chemotherapy finished over a month earlier, and unjustified anticoagulation."],
    },
    references: [
      { text: "Carmona-Bayonas A, Jimenez-Fonseca P, Font C, et al. Br J Cancer. 2017;116(8):994-1001.", url: "https://pubmed.ncbi.nlm.nih.gov/28267709/" },
      { text: "Ahn S, et al. Support Care Cancer. 2018.", url: "https://pubmed.ncbi.nlm.nih.gov/29725804/" },
    ],
  },
  {
    slug: "chads-65-af",
    name: "CHADS-65 (Canadian AF antithrombotic guide)",
    description: "Suggests anticoagulant, antiplatelet or no antithrombotic therapy for non-valvular atrial fibrillation or flutter.",
    category: "cardiology",
    alsoIn: ["hematology", "pharmacology", "medicine"],
    keywords: ["chads-65", "atrial fibrillation", "anticoagulation", "stroke prevention", "chads2", "canadian cardiovascular society"],
    kind: "criteria",
    fields: [
      yes("age", "Age 65 years or older", 1, { initial: undefined }),
      yes("prior", "Earlier stroke or TIA, hypertension, heart failure or diabetes", 1, { initial: undefined, when: (v) => v.age === 0 }),
      yes("disease", "Coronary or peripheral artery disease", 1, { initial: undefined, when: (v) => v.age === 0 && v.prior === 0 }),
    ],
    compute: ({ age, prior, disease }) => {
      if (age === 1 || prior === 1) return { value: "Anticoagulate", tone: "alarm", verdict: "Oral anticoagulation is advised", detail: "A direct oral anticoagulant is preferred over warfarin in non-valvular AF." };
      return disease === 1
        ? { value: "Antiplatelet", tone: "caution", verdict: "Antiplatelet therapy is advised", detail: "Options include low-dose aspirin or clopidogrel alone, or aspirin with a second agent, as the situation suggests." }
        : { value: "No antithrombotic", tone: "ok", verdict: "No antithrombotic therapy is needed" };
    },
    guide: {
      use: "Use it for stroke prevention in non-valvular AF or atrial flutter, following the 2020 Canadian guideline.",
      method: ["Age 65 or over: anticoagulate.", "Under 65 with stroke or TIA, hypertension, heart failure or diabetes: anticoagulate.", "Under 65 with only coronary or peripheral artery disease: antiplatelet. None of these: no antithrombotic."],
      cautions: ["It rests on expert opinion in the guideline, not on a derivation study.", "Age counts more than in CHADS₂, so more low-risk patients are offered anticoagulation.", "Check bleeding risk and patient preference before starting."],
    },
    references: [{ text: "Andrade JG, Aguilar M, Atzema C, et al. Can J Cardiol. 2020;36(12):1847-1948.", url: "https://pubmed.ncbi.nlm.nih.gov/33191198/" }],
  },
  {
    slug: "pe-sard-score",
    name: "PE-SARD Bleeding Score",
    description: "Estimates the risk of early major bleeding in acute pulmonary embolism from anaemia, syncope and kidney function.",
    category: "pulmonology",
    alsoIn: ["hematology", "critical-care", "medicine"],
    keywords: ["pe-sard", "pulmonary embolism", "major bleeding", "syncope", "anemia", "renal dysfunction"],
    kind: "score",
    fields: [
      yes("anemia", "Anaemia", 2.5, { hint: "Haemoglobin below 12 g/dL" }),
      yes("syncope", "Fainting", 1.5),
      yes("renaldys", "Kidney dysfunction", 1, { hint: "eGFR below 60 mL/min" }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk of early major bleeding", detail: "Treat as the guidelines advise." },
      { upTo: 2.5, tone: "caution", verdict: "Intermediate risk of early major bleeding", detail: "Correct reversible factors and watch closely." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of early major bleeding", detail: "Look for avoidable bleeding factors. Weigh catheter-based options, a caval filter if anticoagulation is not possible, and drugs with lower bleeding risk." },
    ],
    guide: {
      use: "Use it in adults with a newly diagnosed PE, ideally around the first dose of anticoagulant, to judge bleeding in the first 7 days.",
      method: ["Anaemia 2.5, syncope 1.5, kidney dysfunction 1.", "0 is low, 1 to 2.5 intermediate, above 2.5 high."],
      cautions: ["It covers early in-hospital bleeding only, not long-term events.", "An independent study in older adults did not confirm accurate prediction.", "Score thresholds are from the derivation paper. Its risk percentages are not shown here."],
    },
    references: [
      { text: "Chopard R, Piazza G, Falvo N, et al. Chest. 2021;160(5):1832-1843.", url: "https://pubmed.ncbi.nlm.nih.gov/34217683/" },
      { text: "Villiger R, Mean M, Stalder O, et al. J Thromb Haemost. 2023;21(10):2884-2893.", url: "https://pubmed.ncbi.nlm.nih.gov/37149148/" },
    ],
  },
  {
    slug: "arc-hbr-criteria",
    name: "ARC-HBR Criteria (high bleeding risk at PCI)",
    description: "Flags patients about to have a coronary stent procedure (PCI) whose chance of a major bleed is high.",
    category: "cardiology",
    alsoIn: ["hematology", "pharmacology", "medicine"],
    keywords: ["arc-hbr", "high bleeding risk", "pci", "dual antiplatelet therapy", "stent", "bleeding"],
    kind: "criteria",
    fields: [
      heading("Major criteria"),
      yes("a", "Long-term oral anticoagulant expected", 1, { hint: "Not counting low vascular-protection doses" }),
      yes("b", "Severe or end-stage CKD (eGFR below 30 mL/min)"),
      yes("c", "Haemoglobin below 11 g/dL"),
      yes("d", "Spontaneous bleed needing admission or transfusion", 1, { hint: "In the last 6 months, or at any time if it recurred" }),
      yes("e", "Platelets below 100 × 10⁹/L before PCI"),
      yes("f", "Chronic bleeding disorder"),
      yes("g", "Cirrhosis with portal hypertension"),
      yes("h", "Active cancer in the last 12 months", 1, { hint: "Excluding non-melanoma skin cancer" }),
      yes("i", "Earlier spontaneous intracranial bleed"),
      yes("j", "Traumatic intracranial bleed in the last 12 months"),
      yes("k", "Brain arteriovenous malformation"),
      yes("l", "Moderate or severe ischaemic stroke in the last 6 months", 1, { hint: "NIHSS of 5 or more" }),
      yes("m", "Major surgery that cannot be delayed while on DAPT"),
      yes("n", "Major surgery or major trauma in the 30 days before PCI"),
      heading("Minor criteria"),
      yes("o", "Age 75 years or older"),
      yes("p", "Moderate CKD (eGFR 30 to 59 mL/min)"),
      yes("q", "Mildly low haemoglobin", 1, { hint: "11 to 12.9 g/dL in men, 11 to 11.9 g/dL in women" }),
      yes("r", "Spontaneous bleed needing admission or transfusion in the last 12 months", 1, { hint: "Not meeting the major criterion" }),
      yes("s", "Long-term oral NSAID or steroid"),
      yes("t", "Any earlier ischaemic stroke", 1, { hint: "Not meeting the major criterion" }),
    ],
    compute: (values) => {
      const major = sum(values, ARC_MAJOR_IDS);
      const minor = sum(values, ARC_MINOR_IDS);
      const rows: [string, string][] = [["Major criteria", String(major)], ["Minor criteria", String(minor)]];
      return major >= 1 || minor >= 2
        ? { value: "High bleeding risk", tone: "alarm", verdict: "At least 1 major or 2 minor criteria met", detail: "Favour a short dual antiplatelet course, often 1 to 3 months, then single therapy, and watch for bleeding.", rows }
        : { value: "Not high risk", tone: "ok", verdict: "Fewer than 1 major and 2 minor criteria", detail: "Use the usual dual antiplatelet duration set by cardiology guidelines.", rows };
    },
    guide: {
      use: "Use it before PCI to decide on stent type and how long dual antiplatelet therapy should last.",
      method: ["High bleeding risk is 1 or more major criteria, or 2 or more minor criteria.", "The cut-off matches about 4% or more 1-year major bleeding, or 1% or more intracranial bleeding."],
      cautions: ["Pooled studies show higher bleeding but only modest discrimination.", "Pick only one of a paired major and minor criterion, such as severe and moderate CKD.", "Use it with clinical judgement, as bleeding risk and thrombotic risk go together."],
    },
    references: [
      { text: "Urban P, Mehran R, Colleran R, et al. Circulation. 2019;140(3):240-261.", url: "https://pubmed.ncbi.nlm.nih.gov/31116032/" },
      { text: "Montalto C, Munafo AR, Arzuffi L, et al. Hellenic J Cardiol. 2022;66:59-66.", url: "https://pubmed.ncbi.nlm.nih.gov/35550178/" },
    ],
  },
  {
    slug: "rope-score",
    name: "RoPE Score (PFO-related stroke)",
    description: "Estimates how likely a patent foramen ovale caused a cryptogenic stroke, and the 2-year recurrence risk.",
    category: "neurology",
    alsoIn: ["cardiology", "medicine"],
    keywords: ["rope", "patent foramen ovale", "pfo", "cryptogenic stroke", "paradoxical embolism", "stroke"],
    kind: "score",
    fields: [
      yes("htn", "History of hypertension", 0, { no: 1, initial: undefined }),
      yes("dm", "History of diabetes", 0, { no: 1, initial: undefined }),
      yes("tia", "Earlier stroke or TIA", 0, { no: 1, initial: undefined }),
      yes("nonsmoker", "Current smoker", 0, { no: 1, initial: undefined }),
      yes("infarct", "Cortical infarct on imaging", 1, { initial: undefined }),
      num("age", "Age", "years", 18, 110),
    ],
    compute: ({ htn, dm, tia, nonsmoker, infarct, age }) => {
      const score = htn + dm + tia + nonsmoker + infarct + ropeAgePoints(age);
      const [fraction, recurrence] = score <= 3 ? ROPE_ROWS[0] : score >= 9 ? ROPE_ROWS[ROPE_ROWS.length - 1] : ROPE_ROWS[score - 3];
      return {
        value: score,
        unit: "points",
        tone: "info",
        verdict: score <= 3 ? "The PFO is unlikely to be the cause" : score <= 6 ? "The PFO may be the cause" : "The PFO is probably the cause",
        detail: `PFO-attributable fraction ${fraction}. Stroke or TIA recurrence at 2 years ${recurrence}.`,
        rows: [["PFO-attributable fraction", fraction], ["2-year recurrence", recurrence]],
      };
    },
    guide: {
      use: "Use it when a patient with a cryptogenic stroke has a PFO and no other convincing cause.",
      method: ["One point each for no hypertension, no diabetes, no earlier stroke or TIA, non-smoker, and a cortical infarct.", "Age points: 18 to 29 five, 30 to 39 four, 40 to 49 three, 50 to 59 two, 60 to 69 one, 70 or over none."],
      cautions: ["A high score suggests a link but does not prove one.", "Do not use it to choose who gets echocardiography or PFO closure.", "Recurrence figures come from the derivation database."],
    },
    references: [
      { text: "Kent DM, Ruthazer R, Weimar C, et al. Neurology. 2013;81(7):619-625.", url: "https://pubmed.ncbi.nlm.nih.gov/23864310/" },
      { text: "Prefasi D, Martinez-Sanchez P, Fuentes B, Diez-Tejedor E. Int J Stroke. 2016;11(1):NP7-NP8.", url: "https://pubmed.ncbi.nlm.nih.gov/26763040/" },
    ],
  },
  {
    slug: "herdoo2-rule",
    name: "HERDOO2 Rule (stopping anticoagulation after unprovoked VTE)",
    description: "Identifies women with a first unprovoked VTE whose recurrence risk is low enough to stop anticoagulation.",
    category: "hematology",
    alsoIn: ["medicine", "obstetrics", "pharmacology"],
    keywords: ["herdoo2", "unprovoked vte", "recurrence", "stop anticoagulation", "d-dimer", "women"],
    kind: "score",
    fields: [
      yes("post", "Post-thrombotic signs in either leg", 1, { hint: "Darker skin, swelling or redness" }),
      yes("level", "D-dimer 250 µg/L FEU or higher", 1, { hint: "VIDAS assay only" }),
      yes("bmi", "BMI 30 kg/m² or higher"),
      yes("age", "Age 65 years or older"),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Low risk: anticoagulation can stop", detail: "Recurrent VTE about 3% a year. Counsel on warning symptoms. Take extra care at age 50 or over." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk: continue anticoagulation", detail: "Recurrent VTE about 8% a year if stopped. Decide together with the patient." },
    ],
    guide: {
      use: "Use it for women aged 18 or over with a first unprovoked proximal DVT or PE who have finished the initial treatment.",
      method: ["One point each: post-thrombotic signs, D-dimer 250 µg/L FEU or more, BMI 30 or more, age 65 or more.", "0 to 1 is low risk and 2 or more is high risk."],
      cautions: ["Only the VIDAS D-dimer assay was used. Other assays misclassify some patients.", "Not for men, or for those with leg fracture, cast, immobilisation, recent surgery, cancer or known thrombophilia at the time of VTE.", "Women aged 50 or over with a low score had higher recurrence than expected, so use shared decision-making."],
    },
    references: [
      { text: "Rodger MA, Kahn SR, Wells PS, et al. CMAJ. 2008;179(5):417-426.", url: "https://pubmed.ncbi.nlm.nih.gov/18725614/" },
      { text: "Rodger MA, Le Gal G, Anderson DR, et al. BMJ. 2017;356:j1065.", url: "https://www.bmj.com/content/356/bmj.j1065" },
    ],
  },
];

export default calcs;
