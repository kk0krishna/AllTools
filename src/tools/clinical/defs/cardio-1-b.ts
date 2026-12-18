import { banded, heading, logistic, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc, Outcome, Values } from "../types";

const count = (values: Values, ids: readonly string[]): number => ids.filter((id) => values[id] === 1).length;

const MODIFIED_DUKE_MAJOR = ["endocarditis", "evidence_endocardial"] as const;
const MODIFIED_DUKE_MINOR = ["heart_condition_injection_drug", "fever", "vascular", "immunologic", "microbiological"] as const;

function modifiedDuke(values: Values): Outcome {
  const major = count(values, MODIFIED_DUKE_MAJOR);
  const minor = count(values, MODIFIED_DUKE_MINOR);
  const rows: [string, string][] = [["Major criteria met", String(major)], ["Minor criteria met", String(minor)]];
  if (values.microorganisms === 1 || values.lesions === 1) {
    return { value: "Definite", tone: "alarm", verdict: "Definite endocarditis by pathology", detail: "Organisms or active endocarditis proven in a vegetation, an embolus or a heart abscess.", rows };
  }
  if (major >= 2 || (major === 1 && minor >= 3) || minor >= 5) {
    return { value: "Definite", tone: "alarm", verdict: "Definite endocarditis by clinical criteria", detail: "Treat as endocarditis and involve the endocarditis team.", rows };
  }
  if ((major === 1 && minor >= 1) || minor >= 3) {
    return { value: "Possible", tone: "elevated", verdict: "Possible endocarditis", detail: "Repeat cultures and echocardiography, and reassess.", rows };
  }
  return { value: "Not met", tone: "ok", verdict: "Criteria for definite or possible endocarditis are not met", detail: "A firm alternative diagnosis, or fast recovery on under 4 days of antibiotics, also rejects the diagnosis. This tool does not ask about those.", rows };
}

const EGSYS_BANDS: Band[] = [
  { upTo: 2, tone: "ok", verdict: "Cardiac cause less likely", detail: "Mortality at 21 to 24 months was about 3%." },
  { upTo: Infinity, tone: "elevated", verdict: "Cardiac cause likely", detail: "This cut-off caught about 95% of cardiac syncope. Mortality at 21 to 24 months was about 17%." },
];

const EDACS_BANDS: Band[] = [
  { upTo: 15, tone: "ok", verdict: "Score under 16: low risk only if the ECG shows no new ischaemia and troponins at 0 and 2 hours are negative", detail: "If all three hold, early discharge with outpatient follow-up is reasonable." },
  { upTo: Infinity, tone: "elevated", verdict: "Score 16 or more: not low risk", detail: "Continue the usual chest pain work-up with observation and serial troponins." },
];
const edacsAgePoints = (age: number): number => (age <= 45 ? 2 : Math.min(20, 4 + 2 * Math.floor((Math.floor(age) - 46) / 5)));

function framingham(values: Values): Outcome {
  const { age, sex, smoker, cholesterol, hdl_cholesterol: hdl, systolic_bp: sbp, blood_pressure: treated } = values;
  const logAge = Math.log(age);
  const logChol = Math.log(cholesterol);
  const female = sex === 1;
  const linear = female
    ? 31.764001 * logAge + 22.465206 * logChol - 1.187731 * Math.log(hdl) + 2.552905 * Math.log(sbp) + 0.420251 * treated + 13.07543 * smoker - 5.060998 * logAge * logChol - 2.996945 * Math.log(Math.min(age, 78)) * smoker - 146.5933061
    : 52.00961 * logAge + 20.014077 * logChol - 0.905964 * Math.log(hdl) + 1.305784 * Math.log(sbp) + 0.241549 * treated + 12.096316 * smoker - 4.605038 * logAge * logChol - 2.84367 * Math.log(Math.min(age, 70)) * smoker - 2.93323 * logAge * logAge - 172.300168;
  const risk = round(100 * (1 - (female ? 0.98767 : 0.9402) ** Math.exp(linear)), 1);
  if (risk > 20) return { value: risk, unit: "%", tone: "alarm", verdict: "High 10-year risk (above 20%)", detail: "Risk of myocardial infarction or coronary death within 10 years." };
  if (risk >= 10) return { value: risk, unit: "%", tone: "elevated", verdict: "Intermediate 10-year risk (10 to 20%)", detail: "Risk of myocardial infarction or coronary death within 10 years." };
  return { value: risk, unit: "%", tone: "ok", verdict: "Low 10-year risk (under 10%)", detail: "Risk of myocardial infarction or coronary death within 10 years." };
}

const GILLMORE_STAGES: Outcome[] = [
  { value: "Stage I", tone: "ok", verdict: "Median survival about 69 months", detail: "Both markers are below the cut-offs." },
  { value: "Stage II", tone: "elevated", verdict: "Median survival about 47 months", detail: "One marker is beyond its cut-off." },
  { value: "Stage III", tone: "alarm", verdict: "Median survival about 24 months", detail: "Both markers are beyond their cut-offs." },
];
const GROGAN_STAGES: Outcome[] = [
  { value: "Stage I", tone: "ok", verdict: "Four-year survival about 57%", detail: "Both markers are below the cut-offs." },
  { value: "Stage II", tone: "elevated", verdict: "Four-year survival about 42%", detail: "One marker is beyond its cut-off." },
  { value: "Stage III", tone: "alarm", verdict: "Four-year survival about 18%", detail: "Both markers are beyond their cut-offs." },
];

const GUPTA_INTERCEPT = -5.25;
const GUPTA_SURGERY: [string, number][] = [
  ["Anorectal", -0.16], ["Aortic", 1.6], ["Bariatric", -0.25], ["Brain", 1.4], ["Breast", -1.61], ["Cardiac", 1.01],
  ["ENT (except thyroid or parathyroid)", 0.71], ["Foregut (oesophagus, stomach) or hepatopancreatobiliary", 1.39],
  ["Gallbladder, appendix, adrenal or spleen", 0.59], ["Hernia (ventral, inguinal, femoral)", 0], ["Intestinal", 1.14],
  ["Neck (thyroid or parathyroid)", 0.18], ["Obstetric or gynaecological", 0.76], ["Orthopaedic and non-vascular limb", 0.8],
  ["Other abdominal", 1.13], ["Peripheral vascular (not aortic or vein)", 0.86], ["Skin", 0.54], ["Spine", 0.21],
  ["Non-oesophageal thoracic (lung, mediastinum)", 0.4], ["Vein", -1.09], ["Urology", -0.26],
];

const HEART_BANDS: Band[] = [
  { upTo: 3, tone: "ok", verdict: "Low risk", detail: "About 1 to 2% had a major cardiac event within 6 weeks. Early discharge is usually considered." },
  { upTo: 6, tone: "caution", verdict: "Moderate risk", detail: "About 12 to 17% had a major cardiac event within 6 weeks. Observation and further testing are usual." },
  { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "About 50 to 65% had a major cardiac event within 6 weeks. Early invasive strategy is usually considered." },
];

const MAP_BANDS: Band[] = [
  { upTo: 59.9, tone: "alarm", verdict: "Below 60 mmHg: perfusion is likely inadequate" },
  { upTo: 64.9, tone: "caution", verdict: "60 to 64 mmHg: below the 65 target used in septic shock" },
  { upTo: Infinity, tone: "ok", verdict: "65 mmHg or above" },
];

const HCM_BANDS: Band[] = [
  { upTo: 3.99, tone: "ok", verdict: "Low risk (under 4% over 5 years)", detail: "An implantable defibrillator is not usually indicated." },
  { upTo: 5.99, tone: "caution", verdict: "Intermediate risk (4 to under 6% over 5 years)", detail: "An implantable defibrillator may be considered." },
  { upTo: Infinity, tone: "alarm", verdict: "High risk (6% or more over 5 years)", detail: "An implantable defibrillator should be considered." },
];

const calcs: Calc[] = [
  {
    slug: "modified-duke-criteria",
    name: "Modified Duke Criteria for Infective Endocarditis",
    description: "Classifies suspected infective endocarditis as definite, possible or not met using pathology, major and minor clinical criteria.",
    category: "medicine",
    alsoIn: ["cardiology", "microbiology", "critical-care", "pathology"],
    keywords: ["duke criteria", "endocarditis", "infective endocarditis", "blood cultures", "echocardiography"],
    kind: "criteria",
    fields: [
      heading("Pathology: either one makes it definite"),
      yes("microorganisms", "Organisms in a vegetation, an embolus or a heart abscess", 1, { hint: "Shown by culture or histology" }),
      yes("lesions", "Active endocarditis on histology of a vegetation or abscess"),
      heading("Major criteria"),
      yes("endocarditis", "Blood cultures typical for endocarditis", 1, { hint: "Typical organisms in 2 separate cultures or persistently positive, or one Coxiella culture, or Coxiella phase I IgG above 1:800" }),
      yes("evidence_endocardial", "Evidence the endocardium is involved", 1, { hint: "Echo showing vegetation or abscess, new partial prosthetic dehiscence, or new regurgitation. A changed old murmur does not count" }),
      heading("Minor criteria"),
      yes("heart_condition_injection_drug", "Predisposing heart condition or injection drug use"),
      yes("fever", "Fever", 1, { hint: "38.0 °C (100.4 °F) or above" }),
      yes("vascular", "Vascular phenomena", 1, { hint: "Major emboli, septic lung infarcts, mycotic aneurysm, intracranial bleed, conjunctival haemorrhage, Janeway lesions" }),
      yes("immunologic", "Immunologic phenomena", 1, { hint: "Glomerulonephritis, Osler nodes, Roth spots, rheumatoid factor" }),
      yes("microbiological", "Microbiological evidence short of a major criterion", 1, { hint: "Positive culture not meeting the major criterion, or serology for an organism consistent with endocarditis" }),
    ],
    compute: modifiedDuke,
    guide: {
      use: "Use it when endocarditis is suspected and you need to say how well the findings fit.",
      method: [
        "Pathology proof: definite.",
        "Definite clinically: 2 major, or 1 major and 3 minor, or 5 minor.",
        "Possible: 1 major and 1 minor, or 3 minor.",
        "Otherwise the criteria for endocarditis are not met.",
      ],
      cautions: [
        "A newer 2023 version adds PET/CT, more organisms and molecular tests. It has higher sensitivity.",
        "Recent antibiotics can turn blood cultures negative.",
        "Not applied here: a firm alternative diagnosis, or recovery within 4 days of antibiotics, which reject the diagnosis.",
      ],
    },
    references: [
      { text: "Durack DT, Lukes AS, Bright DK. Am J Med. 1994;96(3):200-209.", url: "https://pubmed.ncbi.nlm.nih.gov/8154507/" },
      { text: "Li JS, Sexton DJ, Mick N, et al. Clin Infect Dis. 2000;30(4):633-638.", url: "https://pubmed.ncbi.nlm.nih.gov/10770721/" },
    ],
  },
  {
    slug: "egsys-syncope-score",
    name: "EGSYS Score for Syncope",
    description: "Scores the likelihood that syncope seen in the emergency department has a cardiac cause.",
    category: "cardiology",
    alsoIn: ["medicine", "neurology"],
    keywords: ["egsys", "syncope", "cardiac syncope", "emergency", "transient loss of consciousness"],
    kind: "score",
    fields: [
      yes("ecg", "Abnormal ECG or heart disease", 3, { hint: "Includes bradycardia, bundle branch block, hypertrophy, old infarct, structural or ischaemic disease, heart failure" }),
      yes("palp", "Palpitations before the faint", 4),
      yes("eff", "Faint during exertion", 3),
      yes("sup", "Faint when lying down", 2),
      yes("auto", "Nausea or vomiting beforehand", -1),
      yes("predis", "Trigger present", -1, { hint: "Warm or crowded place, long standing, fear, pain or emotion" }),
    ],
    bands: EGSYS_BANDS,
    guide: {
      use: "Use it as a screening aid in the emergency department for patients with syncope.",
      method: ["Add the points, from -2 to 12.", "3 or more makes a cardiac cause likely; under 3 makes it less likely."],
      cautions: [
        "Built where a syncope cardiologist could read the ECG in the emergency department.",
        "Sensitivity of about 95% is lower than that reported for the San Francisco Syncope Rule.",
        "It supports and does not replace clinical judgement.",
      ],
    },
    references: [
      { text: "Del Rosso A, Ungar A, Maggi R, et al. Heart. 2008;94(12):1620-1626.", url: "https://pubmed.ncbi.nlm.nih.gov/18519550/" },
    ],
  },
  {
    slug: "edacs-chest-pain-score",
    name: "EDACS Chest Pain Score",
    description: "Scores emergency chest pain patients to find those low enough risk for early discharge when ECG and troponins are also normal.",
    category: "cardiology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["edacs", "chest pain", "mace", "acute coronary syndrome", "accelerated diagnostic protocol"],
    kind: "score",
    fields: [
      num("age", "Age", "years", 18, 120),
      pick("sex", "Sex", [["Female", 0], ["Male", 6]]),
      yes("artery_disease_risk_factors", "Known coronary disease, or 3 or more risk factors", 4, {
        hint: "Disease means earlier infarct, bypass or stent. Risk factors: high cholesterol, diabetes, hypertension, smoking, early family heart disease. Only asked up to age 50",
        when: (v) => v.age <= 50,
      }),
      heading("Symptoms and signs"),
      yes("diaphoresis", "Sweating", 3),
      yes("radiates", "Pain spreads to arm, shoulder, neck or jaw", 5),
      yes("pain_inspiration", "Pain starts or worsens on breathing in", -4),
      yes("pain_palpation", "Pain is reproduced by pressing on the chest", -6),
    ],
    compute: ({ age, ...rest }) => banded(sum(rest) + edacsAgePoints(age), EDACS_BANDS),
    guide: {
      use: "Use it in adults with chest pain that could be acute coronary syndrome, no ongoing pain and normal vital signs.",
      method: [
        "Age points: 18 to 45 gives 2, then 2 more for each 5 years, up to 20 from age 86.",
        "Add male sex 6, coronary disease or risk factors 4 (age up to 50), sweating 3, radiation 5, breathing-related pain -4, chest wall tenderness -6.",
        "Low risk needs a score under 16 plus a negative ECG and negative troponins at 0 and 2 hours.",
      ],
      cautions: [
        "A positive troponin at either time, or new ischaemia, rules out the low-risk group whatever the score.",
        "Heavy weight on age means few older adults qualify.",
        "Built to find at least 99% of major adverse cardiac events, so it favours sensitivity.",
      ],
    },
    references: [
      { text: "Than M, Flaws D, Sanders S, et al. Emerg Med Australas. 2014;26(1):34-44.", url: "https://pubmed.ncbi.nlm.nih.gov/24428678/" },
      { text: "Stopyra JP, Miller CD, Hiestand BC, et al. Crit Pathw Cardiol. 2015;14(4):134-138.", url: "https://pubmed.ncbi.nlm.nih.gov/26569652/" },
    ],
  },
  {
    slug: "framingham-heart-failure-criteria",
    name: "Framingham Criteria for Heart Failure",
    description: "Tells whether findings meet the Framingham major and minor criteria for a clinical diagnosis of heart failure.",
    category: "cardiology",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["framingham", "heart failure", "major criteria", "minor criteria", "diagnosis"],
    kind: "criteria",
    fields: [
      heading("Major criteria"),
      yes("ape", "Acute pulmonary oedema"),
      yes("cardiomegaly", "Enlarged heart"),
      yes("hepjug", "Hepatojugular reflux"),
      yes("nvd", "Distended neck veins"),
      yes("dysporth", "Orthopnoea or paroxysmal nocturnal dyspnoea"),
      yes("rales", "Crackles in the lungs"),
      yes("s3", "Third heart sound (gallop)"),
      yes("weightloss", "Weight loss over 4.5 kg in 5 days with treatment"),
      heading("Minor criteria", { hint: "Tick only if another condition does not explain it" }),
      yes("edema", "Ankle oedema"),
      yes("dyspexert", "Breathlessness on exertion"),
      yes("hepatomegaly", "Enlarged liver"),
      yes("noccough", "Cough at night"),
      yes("pleff", "Pleural effusion"),
      yes("tachy", "Heart rate above 120 per minute"),
    ],
    compute: (values) => {
      const major = count(values, ["ape", "cardiomegaly", "hepjug", "nvd", "dysporth", "rales", "s3", "weightloss"]);
      const minor = count(values, ["edema", "dyspexert", "hepatomegaly", "noccough", "pleff", "tachy"]);
      const rows: [string, string][] = [["Major criteria", String(major)], ["Minor criteria", String(minor)]];
      return major >= 2 || (major >= 1 && minor >= 2)
        ? { value: "Met", tone: "elevated", verdict: "Criteria for heart failure are met", detail: "Treat for heart failure and consider referral to a cardiologist.", rows }
        : { value: "Not met", tone: "ok", verdict: "Criteria for heart failure are not met", detail: "This does not exclude heart failure. Natriuretic peptides and echocardiography help.", rows };
    },
    guide: {
      use: "Use it at the bedside as a quick clinical check for heart failure.",
      method: ["Count major and minor findings.", "Met: 2 major, or 1 major with 2 minor."],
      cautions: ["Count a minor finding only if no other condition, such as lung disease, explains it.", "Dates from 1971 and is less sensitive than modern work-up with natriuretic peptides and echo."],
    },
    references: [
      { text: "McKee PA, Castelli WP, McNamara PM, Kannel WB. N Engl J Med. 1971;285(26):1441-1446.", url: "https://pubmed.ncbi.nlm.nih.gov/5122894/" },
    ],
  },
  {
    slug: "framingham-hard-chd-risk",
    name: "Framingham Risk Score for Hard Coronary Heart Disease",
    description: "Estimates 10-year risk of heart attack or coronary death in adults aged 30 to 79 without diabetes or established heart disease.",
    category: "cardiology",
    alsoIn: ["community-medicine", "medicine", "endocrinology"],
    keywords: ["framingham", "coronary heart disease", "10-year risk", "atp iii", "cardiovascular risk"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 30, 79),
      pick("sex", "Sex", [["Female", 1], ["Male", 0]]),
      yes("smoker", "Current smoker", 1, { initial: undefined }),
      num("cholesterol", "Total cholesterol", "cholesterol", 100, 400),
      num("hdl_cholesterol", "HDL cholesterol", "cholesterol", 10, 150),
      num("systolic_bp", "Systolic blood pressure", "mmHg", 80, 250),
      yes("blood_pressure", "Taking blood pressure medicine", 1, { initial: undefined }),
    ],
    compute: framingham,
    guide: {
      use: "Use it to estimate the first coronary event risk in people with no diabetes, coronary disease or other vascular disease.",
      method: [
        "Women: sum of weighted logs of age, cholesterol, HDL and systolic pressure plus treatment, smoking and an age-cholesterol term, minus 146.5933061.",
        "Men: the same with an age-squared term, minus 172.300168.",
        "Risk = 1 − S0^exp(sum), with S0 0.98767 for women and 0.9402 for men.",
        "Smoking-by-age term uses age 78 at most for women and 70 for men.",
      ],
      cautions: [
        "Counts myocardial infarction and coronary death only, not angina, stroke or heart failure.",
        "Not for people with diabetes. Often over-predicts in modern populations.",
        "Cholesterol is entered as total and HDL, in either unit.",
      ],
    },
    references: [
      { text: "Wilson PWF, D'Agostino RB, Levy D, et al. Circulation. 1998;97(18):1837-1847.", url: "https://pubmed.ncbi.nlm.nih.gov/9603539/" },
      { text: "Expert Panel on Detection, Evaluation, and Treatment of High Blood Cholesterol in Adults. JAMA. 2001;285(19):2486-2497.", url: "https://pubmed.ncbi.nlm.nih.gov/11368702/" },
    ],
  },
  {
    slug: "gillmore-attr-cm-stage",
    name: "Gillmore Staging for ATTR Cardiomyopathy",
    description: "Stages transthyretin amyloid cardiomyopathy from NT-proBNP and eGFR and gives median survival for each stage.",
    category: "cardiology",
    alsoIn: ["medicine", "pathology"],
    keywords: ["attr-cm", "amyloidosis", "transthyretin", "gillmore", "nt-probnp", "staging"],
    kind: "scale",
    fields: [
      pick("nt_probnp", "NT-proBNP", [["3000 pg/mL or less", 0], ["Above 3000 pg/mL", 1]], { initial: 0 }),
      pick("egfr", "eGFR", [["45 mL/min/1.73 m² or more", 0], ["Below 45 mL/min/1.73 m²", 1]], { initial: 0 }),
    ],
    compute: ({ nt_probnp, egfr }) => GILLMORE_STAGES[nt_probnp + egfr],
    guide: {
      use: "Use it in patients with confirmed wild-type or hereditary ATTR cardiomyopathy to describe prognosis.",
      method: ["Stage I: both markers favourable.", "Stage II: one marker beyond its cut-off.", "Stage III: both beyond their cut-offs."],
      cautions: ["Developed before disease-modifying drugs, so survival may now be better.", "Not for other types of cardiac amyloidosis or other cardiomyopathies."],
    },
    references: [
      { text: "Gillmore JD, Damy T, Fontana M, et al. Eur Heart J. 2018;39(30):2799-2806.", url: "https://pubmed.ncbi.nlm.nih.gov/29048471/" },
    ],
  },
  {
    slug: "grogan-attr-cm-stage",
    name: "Grogan (Mayo) Staging for Wild-Type ATTR Cardiomyopathy",
    description: "Stages wild-type transthyretin amyloid cardiomyopathy from NT-proBNP and troponin T and gives four-year survival.",
    category: "cardiology",
    alsoIn: ["medicine", "pathology"],
    keywords: ["attr-cm", "wild-type", "amyloidosis", "grogan", "mayo staging", "troponin t"],
    kind: "scale",
    fields: [
      pick("bnp", "NT-proBNP", [["3000 pg/mL or less", 0], ["Above 3000 pg/mL", 1]], { initial: 0 }),
      pick("trop", "Troponin T", [["0.05 ng/mL or less", 0], ["Above 0.05 ng/mL", 1]], { initial: 0 }),
    ],
    compute: ({ bnp, trop }) => GROGAN_STAGES[bnp + trop],
    guide: {
      use: "Use it in patients with confirmed wild-type ATTR cardiomyopathy to describe prognosis.",
      method: ["Stage I: both markers at or below the cut-offs.", "Stage II: one above its cut-off.", "Stage III: both above."],
      cautions: ["Built on troponin T. Other troponin assays, including high-sensitivity ones, may not fit the cut-off.", "Developed before disease-modifying drugs. Not for hereditary ATTR or light-chain amyloid."],
    },
    references: [
      { text: "Grogan M, Scott CG, Kyle RA, et al. J Am Coll Cardiol. 2016;68(10):1014-1020.", url: "https://pubmed.ncbi.nlm.nih.gov/27585505/" },
    ],
  },
  {
    slug: "gupta-mica-risk",
    name: "Gupta Perioperative MI or Cardiac Arrest Risk (MICA)",
    description: "Estimates the chance of heart attack or cardiac arrest within 30 days of surgery from age, function, ASA class, creatinine and procedure.",
    category: "anesthesia",
    alsoIn: ["cardiology", "surgery"],
    keywords: ["mica", "gupta", "perioperative", "myocardial infarction", "cardiac arrest", "preoperative risk", "nsqip"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      pick("status", "Functional status", [["Independent", 0], ["Partly dependent", 0.65], ["Totally dependent", 1.03]], { initial: 0 }),
      pick("asa", "ASA class", [
        ["1: healthy", -5.17],
        ["2: mild systemic disease", -3.29],
        ["3: severe systemic disease", -1.92],
        ["4: severe disease that is a constant threat to life", -0.95],
        ["5: moribund, not expected to survive without surgery", 0],
      ]),
      pick("creatinine", "Creatinine", [["Normal (1.5 mg/dL, 133 µmol/L or less)", 0], ["Raised (above 1.5 mg/dL, 133 µmol/L)", 0.61], ["Not known", -0.1]], { initial: 0 }),
      pick("surgery", "Type of procedure", GUPTA_SURGERY),
    ],
    compute: ({ age, status, asa, creatinine, surgery }) => {
      const risk = round(logistic(GUPTA_INTERCEPT + 0.02 * age + status + asa + creatinine + surgery), 2);
      return risk < 1
        ? { value: risk, unit: "%", tone: "ok", verdict: "Low risk (under 1%)", detail: "Guidelines treat under 1% as low risk, so no further cardiac testing is usually needed." }
        : { value: risk, unit: "%", tone: "elevated", verdict: "Elevated risk (1% or more)", detail: "Consider further cardiac assessment, such as specialist review, and weigh it against the benefit of surgery." };
    },
    guide: {
      use: "Use it within 30 days of surgery, before or after, for cardiac or non-cardiac procedures.",
      method: ["x = −5.25 + 0.02 × age + function + ASA + creatinine + procedure values.", "Risk = e^x ÷ (1 + e^x)."],
      cautions: [
        "The outcome was a troponin rise above 3 times normal, so some infarcts are missed.",
        "It tends to under-predict in high-risk patients.",
        "Heart block and pulmonary oedema, counted by older indices, were not part of its data.",
      ],
    },
    references: [
      { text: "Gupta PK, Gupta H, Sundaram A, et al. Circulation. 2011;124(4):381-387.", url: "https://pubmed.ncbi.nlm.nih.gov/21730309/" },
    ],
  },
  {
    slug: "heart-score",
    name: "HEART Score for Chest Pain",
    description: "Scores history, ECG, age, risk factors and troponin to estimate 6-week risk of major cardiac events in emergency chest pain.",
    category: "cardiology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["heart score", "chest pain", "mace", "troponin", "emergency", "acute coronary syndrome"],
    kind: "score",
    fields: [
      pick("history", "History", [["Slightly suspicious", 0], ["Moderately suspicious", 1], ["Highly suspicious", 2]], { initial: 0 }),
      pick("ekg", "ECG", [["Normal", 0], ["Non-specific repolarisation change (LBBB, LVH, digoxin effect, known changes)", 1], ["Significant ST deviation", 2]], { initial: 0 }),
      pick("age", "Age", [["Under 45", 0], ["45 to 64", 1], ["65 or older", 2]], { initial: 0 }),
      pick("risk_factors", "Risk factors", [["None known", 0], ["1 or 2", 1], ["3 or more, or known atherosclerotic disease", 2]], {
        initial: 0,
        hint: "Hypertension, high cholesterol, diabetes, BMI over 30, current smoking or quit under 3 months, parent or sibling with vascular disease before 65",
      }),
      pick("troponin", "First troponin", [["At or below the normal limit", 0], ["1 to 3 times the limit", 1], ["Above 3 times the limit", 2]], { initial: 0 }),
    ],
    bands: HEART_BANDS,
    guide: {
      use: "Use it for emergency patients with chest pain that you judge may be acute coronary syndrome and who have no ST elevation.",
      method: ["Score each of History, ECG, Age, Risk factors and Troponin from 0 to 2.", "Add them: 0 to 3 low, 4 to 6 moderate, 7 to 10 high."],
      cautions: [
        "Not for new ST elevation, hypotension, or patients already diagnosed with ACS.",
        "The history and ECG parts depend on the clinician's skill.",
        "Outcome is death, infarction or revascularisation within 6 weeks. Built on standard troponin assays.",
      ],
    },
    references: [
      { text: "Six AJ, Backus BE, Kelder JC. Neth Heart J. 2008;16(6):191-196.", url: "https://pubmed.ncbi.nlm.nih.gov/18665203/" },
      { text: "Backus BE, Six AJ, Kelder JC, et al. Crit Pathw Cardiol. 2010;9(3):164-169.", url: "https://pubmed.ncbi.nlm.nih.gov/20802272/" },
    ],
  },
  {
    slug: "mean-arterial-pressure",
    name: "Mean Arterial Pressure (MAP)",
    description: "Mean arterial pressure from systolic and diastolic readings, compared with the usual perfusion targets.",
    category: "physiology",
    alsoIn: ["cardiology", "critical-care", "anesthesia"],
    keywords: ["map", "mean arterial pressure", "blood pressure", "perfusion", "shock"],
    kind: "equation",
    fields: [num("systolic_blood_pressure", "Systolic pressure", "mmHg", 40, 300), num("diastolic_blood_pressure", "Diastolic pressure", "mmHg", 20, 200)],
    compute: ({ systolic_blood_pressure: systolic, diastolic_blood_pressure: diastolic }) => {
      if (diastolic >= systolic) return { value: "Check values", tone: "caution", verdict: "Diastolic pressure must be lower than systolic" };
      const map = round((systolic + 2 * diastolic) / 3, 1);
      return banded(map, MAP_BANDS, { unit: "mmHg" });
    },
    guide: {
      use: "Use it to turn a blood pressure reading into one number for perfusion targets, for example in sepsis.",
      method: ["MAP = (systolic + 2 × diastolic) ÷ 3"],
      cautions: [
        "The formula assumes a resting heart rate. At fast rates the true mean sits closer to the systolic value.",
        "A normal MAP does not guarantee good flow, for example in cardiogenic shock with high resistance.",
        "Targets depend on the condition. Treat the cause rather than the number.",
      ],
    },
    references: [
      { text: "Magder SA. Crit Care Med. 2014;42(5):1241-1251.", url: "https://pubmed.ncbi.nlm.nih.gov/24736333/" },
    ],
  },
  {
    slug: "hcm-risk-scd",
    name: "HCM Risk-SCD",
    description: "Estimates 5-year risk of sudden cardiac death in hypertrophic cardiomyopathy to help decide on an implantable defibrillator.",
    category: "cardiology",
    alsoIn: ["medicine", "pathology"],
    keywords: ["hcm", "hypertrophic cardiomyopathy", "sudden cardiac death", "icd", "risk-scd"],
    kind: "equation",
    fields: [
      num("age", "Age at evaluation", "years", 16, 115),
      yes("scd", "Family history of sudden death", 1, { hint: "Sudden death under 40 in a first-degree relative, or sudden death in any relative with proven HCM" }),
      num("max_wall", "Maximum wall thickness", "mm", 10, 35),
      num("lad", "Left atrial diameter", "mm", 28, 67),
      num("lv_outflow", "Maximum outflow tract gradient", "mmHg", 0, 154, { hint: "At rest or with Valsalva" }),
      yes("nsvt", "Non-sustained ventricular tachycardia", 1, { hint: "3 or more beats at 120 per minute or faster, under 30 seconds, on at least 24 hours of monitoring" }),
      yes("syncope", "Unexplained syncope"),
    ],
    compute: ({ age, scd, max_wall: wall, lad, lv_outflow: gradient, nsvt, syncope }) => {
      const index =
        0.15939858 * wall - 0.00294271 * wall * wall + 0.0259082 * lad + 0.00446131 * gradient + 0.4583082 * scd + 0.82639195 * nsvt + 0.71650361 * syncope - 0.01799934 * age;
      const risk = round(100 * (1 - 0.998 ** Math.exp(index)), 2);
      const { tone, verdict, detail } = banded(risk, HCM_BANDS);
      return { value: risk, unit: "%", tone, verdict, detail, rows: [["Prognostic index", String(round(index, 3))]] };
    },
    guide: {
      use: "Use it at first evaluation in adults with HCM to estimate the 5-year chance of sudden death.",
      method: [
        "Index = 0.15939858 × wall − 0.00294271 × wall² + 0.0259082 × left atrium + 0.00446131 × gradient",
        "Add 0.4583082 for family history, 0.82639195 for NSVT, 0.71650361 for syncope; subtract 0.01799934 × age.",
        "5-year risk = 1 − 0.998^exp(index)",
      ],
      cautions: [
        "Not for people under 16, elite athletes, or HCM from metabolic disease or syndromes.",
        "Meant for first evaluation. It does not account for newer markers such as extensive scar on MRI.",
        "Values outside the typed ranges are outside what the model was built on.",
      ],
    },
    references: [
      { text: "O'Mahony C, Jichi F, Pavlou M, et al. Eur Heart J. 2014;35(30):2010-2020.", url: "https://pubmed.ncbi.nlm.nih.gov/24126876/" },
    ],
  },
];

export default calcs;
