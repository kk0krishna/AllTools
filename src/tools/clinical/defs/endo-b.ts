/** Endocrine and nutrition calculators, part B: diabetes risk screens, bone risk tools and nutrition screens. */
import { banded, heading, num, pick, round, yes } from "../kit";
import type { Band, Calc, Outcome } from "../types";

/** AUSDRISK waist cut-offs in cm: [lower, upper]. Points 0, 4 or 7 as the waist is under, between or over them. */
const WAIST_CUTS = {
  asianOrIndigenous: { male: [90, 100], female: [80, 90] },
  other: { male: [102, 110], female: [88, 100] },
} as const;

const AUSDRISK_BANDS: readonly { upTo: number; tone: Outcome["tone"]; odds: string }[] = [
  { upTo: 5, tone: "ok", odds: "1 in 100" },
  { upTo: 8, tone: "caution", odds: "1 in 50" },
  { upTo: 11, tone: "caution", odds: "1 in 30" },
  { upTo: 15, tone: "elevated", odds: "1 in 14" },
  { upTo: 19, tone: "alarm", odds: "1 in 7" },
  { upTo: Infinity, tone: "alarm", odds: "1 in 3" },
];

const GRIFFIN_INTERCEPT = -6.322;
const GRIFFIN_AGE_COEFFICIENT = 0.063;
/** Published cut-offs of the Cambridge (Griffin) risk, with how they performed for undiagnosed diabetes. */
const GRIFFIN_CUTOFFS = [
  { cutoff: 0.11, sensitivity: "85%", specificity: "51%", ppv: "2.2%", npv: "99.6%", tone: "caution" },
  { cutoff: 0.15, sensitivity: "72%", specificity: "60%", ppv: "2.2%", npv: "99.4%", tone: "caution" },
  { cutoff: 0.17, sensitivity: "70%", specificity: "64%", ppv: "2.4%", npv: "99.4%", tone: "caution" },
  { cutoff: 0.23, sensitivity: "63%", specificity: "72%", ppv: "2.8%", npv: "99.4%", tone: "elevated" },
  { cutoff: 0.29, sensitivity: "51%", specificity: "78%", ppv: "2.9%", npv: "99.2%", tone: "elevated" },
] as const;

/** CAROC femoral-neck T-score cut-offs by age: [above this is low risk, below this is high risk]. */
const CAROC_CUTS: Record<"woman" | "man", Record<number, readonly [number, number]>> = {
  woman: { 50: [-2.5, -3.8], 55: [-2.5, -3.8], 60: [-2.3, -3.7], 65: [-1.9, -3.5], 70: [-1.7, -3.2], 75: [-1.2, -2.9], 80: [-0.5, -2.6], 85: [0.1, -2.2] },
  man: { 50: [-2.5, -3.9], 55: [-2.5, -3.9], 60: [-2.5, -3.7], 65: [-2.4, -3.7], 70: [-2.3, -3.7], 75: [-2.3, -3.8], 80: [-2.1, -3.8], 85: [-2.0, -3.8] },
};

const CAROC_LEVELS: readonly Outcome[] = [
  { value: "Low", tone: "ok", verdict: "Low 10-year fracture risk (under 10%)", detail: "Drug treatment is not usually needed. Review risk factors and repeat assessment as advised." },
  { value: "Moderate", tone: "elevated", verdict: "Moderate 10-year fracture risk (10 to 20%)", detail: "Drug treatment is suggested, weighed against the patient's own situation." },
  { value: "High", tone: "alarm", verdict: "High 10-year fracture risk (over 20%)", detail: "Drug treatment is recommended." },
];

/** Each band holds NRI values above `above` (values are rounded to 1 decimal first). */
const NRI_BANDS: readonly { above: number; tone: Outcome["tone"]; verdict: string }[] = [
  { above: 100, tone: "ok", verdict: "Not malnourished" },
  { above: 97.5, tone: "caution", verdict: "Mild malnutrition risk" },
  { above: 83.4, tone: "elevated", verdict: "Moderate malnutrition risk" },
  { above: -Infinity, tone: "alarm", verdict: "Severe malnutrition risk" },
];

const SHORTENED_NOTE = "Item wording is shortened here. Use the official form for formal scoring.";

const startAtFirst = (id: string, label: string, options: [string, number][]) => pick(id, label, options, { initial: 0 });

const CANRISK_BANDS: Band[] = [
  { upTo: 20, tone: "ok", verdict: "Low risk", detail: "Routine screening for diabetes is not advised on this score alone." },
  { upTo: 32, tone: "caution", verdict: "Moderate risk", detail: "Routine screening for diabetes is not advised on this score alone. Offer lifestyle advice and repeat the questionnaire later." },
  { upTo: Infinity, tone: "elevated", verdict: "High risk", detail: "Check HbA1c, and repeat every 3 to 5 years if it is normal. Task force guidance advises yearly testing at the highest risk." },
];

const NRS_FIRST_STEP_YES = (v: Record<string, number>) => v.bmi + v.weight + v.week + v.icu > 0;

const calcs: Calc[] = [
  {
    slug: "ausdrisk-diabetes-risk",
    name: "AUSDRISK Type 2 Diabetes Risk Tool",
    description: "Scores ten questions to give a five-year chance of type 2 diabetes for adults aged 25 and over without diabetes.",
    category: "endocrinology",
    alsoIn: ["community-medicine", "medicine"],
    keywords: ["ausdrisk", "diabetes risk", "type 2 diabetes", "australian", "screening", "waist circumference"],
    kind: "equation",
    fields: [
      pick("age", "Age", [["25 to 34 years", 0], ["35 to 44 years", 2], ["45 to 54 years", 4], ["55 to 64 years", 6], ["65 years or older", 8]]),
      pick("sex", "Sex", [["Female", 0], ["Male", 3]]),
      pick("ethnicity", "Ethnic background", [["Southern European", 1], ["Asian", 2], ["Aboriginal or Torres Strait Islander", 3], ["Pacific Islander", 4], ["Other", 0]], {
        hint: "Sets the points and also which waist cut-offs apply",
      }),
      yes("famhx", "Parent with diabetes", 3),
      yes("highbg", "Ever told that blood glucose was high", 6, { hint: "Includes during pregnancy" }),
      yes("htn", "Takes blood pressure tablets", 2),
      yes("smoker", "Smokes now", 2),
      pick("diet", "Fruit and vegetables", [["Every day", 0], ["Not every day", 1]], { initial: 0 }),
      yes("inactive", "Physically inactive", 2, { hint: "Under 150 minutes a week of walking or moderate to vigorous activity" }),
      num("waistcirc", "Waist circumference", "cm", 40, 250),
    ],
    compute: ({ age, sex, ethnicity, famhx, highbg, htn, smoker, diet, inactive, waistcirc }) => {
      const group = ethnicity === 2 || ethnicity === 3 ? WAIST_CUTS.asianOrIndigenous : WAIST_CUTS.other;
      const [low, high] = sex === 3 ? group.male : group.female;
      const waistPoints = waistcirc < low ? 0 : waistcirc <= high ? 4 : 7;
      const ethnicityPoints = ethnicity === 0 ? 0 : 2;
      const total = age + sex + ethnicityPoints + famhx + highbg + htn + smoker + diet + inactive + waistPoints;
      const band = AUSDRISK_BANDS.find((item) => total <= item.upTo) ?? AUSDRISK_BANDS[AUSDRISK_BANDS.length - 1];
      return {
        value: total,
        unit: "points",
        tone: band.tone,
        verdict: `Five-year risk of type 2 diabetes about ${band.odds}`,
        detail: total >= 12 ? "A score of 12 or more suggests testing for diabetes and advice on diet, weight and activity." : "Below 12: lifestyle advice, and review the score at a later visit.",
        rows: [["Waist points", `${waistPoints}`]],
      };
    },
    guide: {
      use: "Use it in primary care to screen adults aged 25 or more who do not have diabetes, and to target lifestyle advice.",
      method: [
        "Add points for age (0 to 8), male sex (3), ethnic background (2 for most groups), parent with diabetes (3), past high glucose (6).",
        "Add blood pressure tablets (2), smoking (2), fruit and vegetables not daily (1), inactivity (2).",
        "Add waist points: 0, 4 or 7 against cut-offs that depend on sex and background.",
        "Asian or Aboriginal and Torres Strait Islander: men under 90, 90 to 100, over 100 cm; women under 80, 80 to 90, over 90 cm.",
        "All others: men under 102, 102 to 110, over 110 cm; women under 88, 88 to 100, over 100 cm.",
      ],
      cautions: [
        "It may overestimate risk under age 25 and may underestimate it in Aboriginal and Torres Strait Islander people.",
        "Waist alone is used for body size, as the authors advise. A BMI option adds little.",
        "It screens. Diagnose with a fasting glucose, glucose tolerance test or HbA1c.",
      ],
    },
    references: [
      { text: "Chen L, Magliano DJ, Balkau B, et al. AUSDRISK: an Australian Type 2 Diabetes Risk Assessment Tool based on demographic, lifestyle and simple anthropometric measures. Med J Aust. 2010;192(4):197-202.", url: "https://pubmed.ncbi.nlm.nih.gov/20170456/" },
      { text: "Malo JA, Versace VL, Janus ED, et al. Evaluation of AUSDRISK as a screening tool for lifestyle modification programs. BMJ Open Diabetes Res Care. 2015;3(1):e000125.", url: "https://pubmed.ncbi.nlm.nih.gov/26468399/" },
    ],
  },
  {
    slug: "cambridge-diabetes-risk-score",
    name: "Cambridge (Griffin) Diabetes Risk Score",
    description: "Estimates the chance that an adult already has undiagnosed type 2 diabetes, from routine history and BMI.",
    category: "endocrinology",
    alsoIn: ["community-medicine", "medicine"],
    keywords: ["cambridge risk score", "griffin", "undiagnosed diabetes", "type 2 diabetes", "screening"],
    kind: "equation",
    fields: [
      pick("gender", "Sex", [["Male", 0], ["Female", -0.879]]),
      pick("anti", "Takes blood pressure tablets", [["No", 0], ["Yes", 1.222]], { initial: 0 }),
      pick("steroids", "Takes steroid tablets", [["No", 0], ["Yes", 2.191]], { initial: 0 }),
      num("age", "Age", "years", 25, 90, { hint: "The model was built in people aged 40 to 65" }),
      pick("bmi", "BMI", [["Under 25 kg/m²", 0], ["25 to under 27.5 kg/m²", 0.699], ["27.5 to under 30 kg/m²", 1.97], ["30 kg/m² or more", 2.518]], { initial: 0 }),
      pick("hx", "Family history of diabetes", [["No first-degree relative", 0], ["Parent or sibling", 0.728], ["Parent and sibling", 0.753]], { initial: 0 }),
      pick("smoker", "Smoking", [["Never smoked", 0], ["Ex-smoker", -0.218], ["Current smoker", 0.855]], { initial: 0 }),
    ],
    compute: ({ gender, anti, steroids, age, bmi, hx, smoker }) => {
      const linear = GRIFFIN_INTERCEPT + GRIFFIN_AGE_COEFFICIENT * age + gender + anti + steroids + bmi + hx + smoker;
      const risk = round(1 / (1 + Math.exp(-linear)), 3);
      const met = [...GRIFFIN_CUTOFFS].reverse().find((item) => risk >= item.cutoff);
      const rows: [string, string][] = [["Score as a fraction", `${risk}`]];
      if (!met) {
        return { value: round(risk * 100, 1), unit: "%", tone: "ok", verdict: "Below every published cut-off (0.11)", detail: "At 0.11, 85% of people with undiagnosed diabetes scored higher. Below it, undiagnosed diabetes is unlikely.", rows };
      }
      return {
        value: round(risk * 100, 1),
        unit: "%",
        tone: met.tone,
        verdict: `Meets the ${met.cutoff.toFixed(2)} cut-off`,
        detail: `At this cut-off the score found ${met.sensitivity} of people with undiagnosed diabetes (specificity ${met.specificity}). A positive result was right in ${met.ppv}, and a negative one in ${met.npv}.`,
        rows,
      };
    },
    guide: {
      use: "Use it to decide who to test for diabetes that has not yet been found. It does not predict diabetes years ahead.",
      method: [
        "Linear score = −6.322 + 0.063 × age + points for sex, tablets, BMI, family history and smoking.",
        "Sex (female −0.879), blood pressure tablets 1.222, steroids 2.191.",
        "BMI 25 to 27.5: 0.699, 27.5 to 30: 1.97, 30 or more: 2.518.",
        "Family: parent or sibling 0.728, both 0.753. Smoking: ex −0.218, current 0.855.",
        "Risk = 1 ÷ (1 + e to the power of −score). Compare it with the published cut-offs 0.11 to 0.29.",
      ],
      cautions: [
        "It was built mostly in white English adults. Use it with care in other groups.",
        "The positive predictive value is low, about 2 to 3%, because undiagnosed diabetes is uncommon in the population.",
        "Where to set the cut-off depends on local resources. Guidelines differ.",
      ],
    },
    references: [
      { text: "Griffin SJ, Little PS, Hales CN, Kinmonth AL, Wareham NJ. Diabetes risk score: towards earlier detection of type 2 diabetes in general practice. Diabetes Metab Res Rev. 2000;16(3):164-171.", url: "https://pubmed.ncbi.nlm.nih.gov/10867715/" },
      { text: "Park PJ, Griffin SJ, Sargeant L, Wareham NJ. The performance of a risk score in predicting undiagnosed hyperglycemia. Diabetes Care. 2002;25(6):984-988.", url: "https://pubmed.ncbi.nlm.nih.gov/12032103/" },
    ],
  },
  {
    slug: "caroc-fracture-risk",
    name: "CAROC 10-Year Fracture Risk (Canada)",
    description: "Places a woman or man aged 50 to 85 in a low, moderate or high ten-year fracture risk zone from age and femoral neck T-score.",
    category: "endocrinology",
    alsoIn: ["orthopedics", "rheumatology", "radiology", "community-medicine"],
    keywords: ["caroc", "fracture risk", "osteoporosis", "t-score", "femoral neck", "osteoporosis canada"],
    kind: "criteria",
    fields: [
      pick("age", "Age", [["50", 50], ["55", 55], ["60", 60], ["65", 65], ["70", 70], ["75", 75], ["80", 80], ["85", 85]], { hint: "Pick the nearest age shown" }),
      pick("sex", "Sex", [["Woman", 0], ["Man", 1]]),
      num("tscore", "Femoral neck T-score", "none", -6, 4, { hint: "Against the standard young adult reference" }),
      yes("cli1", "Fragility fracture after age 40", 1, { hint: "Especially a vertebral compression fracture" }),
      yes("cli2", "Systemic glucocorticoid for over 3 months, now", 1),
    ],
    compute: ({ age, sex, tscore, cli1, cli2 }) => {
      const [low, high] = CAROC_CUTS[sex === 0 ? "woman" : "man"][age];
      const base = tscore > low ? 0 : tscore < high ? 2 : 1;
      const level = Math.min(2, base + cli1 + cli2);
      return { ...CAROC_LEVELS[level], rows: [["Risk from age and T-score alone", ["low", "moderate", "high"][base]], ["Clinical factors present", `${cli1 + cli2}`]] };
    },
    guide: {
      use: "Use it for a woman or man of 50 or over, with no earlier osteoporotic fracture being treated, to rank fracture risk from bone density.",
      method: [
        "Find the age row for the sex. A T-score above the first cut-off is low risk, below the second is high, and between is moderate.",
        "A fragility fracture after 40, or steroids for over 3 months, each raise the zone by one step.",
        "Both factors together give high risk whatever the T-score.",
        "Women, low above and high below: 50 and 55: −2.5, −3.8; 60: −2.3, −3.7; 65: −1.9, −3.5; 70: −1.7, −3.2; 75: −1.2, −2.9; 80: −0.5, −2.6; 85: 0.1, −2.2.",
        "Men: 50 and 55: −2.5, −3.9; 60: −2.5, −3.7; 65: −2.4, −3.7; 70: −2.3, −3.7; 75: −2.3, −3.8; 80: −2.1, −3.8; 85: −2.0, −3.8.",
      ],
      cautions: [
        "Built on Canadian data and meant mainly for Canadian use. Clinical judgement still applies.",
        "The cut-offs at ages 50 and 55 follow the 2010 guideline chart. The later derivation paper lists lower values there.",
        "A T-score exactly at a cut-off falls in the moderate zone here.",
        "Only the femoral neck T-score is used.",
      ],
    },
    references: [
      { text: "Siminoski K, Leslie WD, Frame H, et al. Recommendations for bone mineral density reporting in Canada: a shift to absolute fracture risk assessment. J Clin Densitom. 2007;10(2):120-123.", url: "https://pubmed.ncbi.nlm.nih.gov/17485028/" },
      { text: "Papaioannou A, Morin S, Cheung AM, et al. 2010 clinical practice guidelines for the diagnosis and management of osteoporosis in Canada. CMAJ. 2010;182(17):1864-1873." },
      { text: "Leslie WD, Berger C, Langsetmo L, et al. Construction and validation of a simplified fracture risk assessment tool for Canadian women and men. Osteoporos Int. 2011;22(6):1873-1883.", url: "https://pubmed.ncbi.nlm.nih.gov/20967422/" },
    ],
  },
  {
    slug: "canrisk-diabetes-questionnaire",
    name: "CANRISK Diabetes Risk Questionnaire",
    description: "Canadian questionnaire that scores risk of undiagnosed type 2 diabetes or prediabetes in adults aged 18 to 74.",
    category: "endocrinology",
    alsoIn: ["community-medicine", "medicine"],
    keywords: ["canrisk", "diabetes screening", "prediabetes", "canadian", "questionnaire", "type 2 diabetes"],
    kind: "questionnaire",
    fields: [
      startAtFirst("q1", "Age", [["18 to 44", 0], ["45 to 54", 7], ["55 to 64", 13], ["65 to 74", 15]]),
      startAtFirst("q2", "Sex", [["Female", 0], ["Male", 6]]),
      startAtFirst("q3", "Body mass index", [["Under 25", 0], ["25 to 29", 4], ["30 to 34", 9], ["35 or more", 14]]),
      pick("q4", "Waist at the navel (men)", [["Under 94 cm", 0], ["94 to 102 cm", 4], ["Over 102 cm", 6]], { initial: 0, when: (v) => v.q2 === 6, hint: "Measure after breathing out" }),
      pick("q5", "Waist at the navel (women)", [["Under 80 cm", 0], ["80 to 88 cm", 4], ["Over 88 cm", 6]], { initial: 0, when: (v) => v.q2 === 0, hint: "Measure after breathing out" }),
      startAtFirst("q6", "Daily brisk walking, 30 minutes", [["Yes", 0], ["No", 1]]),
      startAtFirst("q7", "Fruit or vegetables daily", [["Every day", 0], ["Not every day", 2]]),
      startAtFirst("q8", "High blood pressure or treatment", [["No or unknown", 0], ["Yes", 4]]),
      startAtFirst("q9", "Past high blood sugar", [["No or unknown", 0], ["Yes", 14]]),
      startAtFirst("q10", "Baby born weighing 4.1 kg or more", [["No, unknown or not applicable", 0], ["Yes", 1]]),
      startAtFirst("q11", "Relatives with diabetes", [["None or unknown", 0], ["One relative", 2], ["Two relatives", 4], ["Three relatives", 6], ["Parents, siblings and children all", 8]]),
      startAtFirst("q12", "Ethnic background of biological parents", [["White", 0], ["Aboriginal", 3], ["Other non-white (Latin American, Arab, West Asian)", 3], ["Black", 5], ["East Asian", 10], ["South Asian", 11]]),
      startAtFirst("q13", "Highest education", [["University or college degree", 0], ["Some college or university", 0], ["High school diploma", 1], ["Some high school or less", 5]]),
    ],
    bands: CANRISK_BANDS,
    guide: {
      use: "Use it at a routine health visit to find adults who need a blood test for diabetes. It can be completed by the patient.",
      method: [
        "Add the points chosen for each question. Only the waist question for the patient's sex is shown.",
        "Under 21: low. 21 to 32: moderate. 33 or more: high.",
      ],
      cautions: [
        SHORTENED_NOTE,
        "Built in Canadian adults, so other populations may fit less well. Some answers depend on self-report.",
        "It selects people for testing and does not diagnose. Lower cut-offs have been suggested for adults under 40.",
      ],
    },
    references: [
      { text: "Kaczorowski J, Robinson C, Nerenberg K. Development of the CANRISK questionnaire to screen for prediabetes and undiagnosed type 2 diabetes. Can J Diabetes. 2009;33(4):381-385." },
      { text: "Robinson CA, Agarwal G, Nerenberg K. Validating the CANRISK prognostic model for assessing diabetes risk in Canada's multi-ethnic population. Chronic Dis Inj Can. 2011;32(1):19-31.", url: "https://pubmed.ncbi.nlm.nih.gov/22153173/" },
      { text: "Ekoe JM, Goldenberg R, Katz P. Screening for diabetes in adults. Can J Diabetes. 2018;42(Suppl 1):S16-S19.", url: "https://pubmed.ncbi.nlm.nih.gov/29650090/" },
    ],
  },
  {
    slug: "dka-mortality-prediction-model",
    name: "DKA Mortality Prediction Model (DKA MPM)",
    description: "Scores comorbidity, acidosis and the first 24 hours of response to predict hospital death in diabetic ketoacidosis.",
    category: "endocrinology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["dka", "diabetic ketoacidosis", "mortality", "dka mpm", "prognosis", "icu"],
    kind: "score",
    fields: [
      heading("At presentation"),
      yes("scd", "Serious existing illness", 6, { hint: "Immunosuppression, previous heart attack, COPD, cirrhosis, heart failure or stroke" }),
      yes("ph", "Arterial pH below 7.0", 4),
      heading("12 hours after presentation"),
      yes("regular", "More than 50 units of regular insulin needed in 12 hours", 4),
      yes("serum", "Glucose still above 300 mg/dL (16.7 mmol/L) at 12 hours", 4),
      heading("24 hours after presentation"),
      yes("dep", "Depressed mental state", 4, { hint: "As judged by the examiner" }),
      yes("fever", "Fever", 3, { hint: "Axillary temperature 38 °C (100.4 °F) or higher" }),
    ],
    bands: [
      { upTo: 14, tone: "ok", verdict: "Low risk", detail: "In-hospital mortality was 0.86% in the derivation group." },
      { upTo: 18, tone: "elevated", verdict: "High risk", detail: "In-hospital mortality was 20.8% in the derivation group." },
      { upTo: Infinity, tone: "alarm", verdict: "Very high risk", detail: "In-hospital mortality was 93.3% in the derivation group." },
    ],
    guide: {
      use: "Use it for adults with diabetic ketoacidosis to estimate the outlook as treatment proceeds. It does not choose where a patient is managed.",
      method: ["At presentation: serious illness 6, pH under 7.0 4.", "At 12 hours: over 50 units insulin 4, glucose over 300 mg/dL 4.", "At 24 hours: depressed mental state 4, fever 3.", "Total 0 to 25: 0 to 14 low, 15 to 18 high, 19 to 25 very high."],
      cautions: [
        "It has not been validated outside the original study. Use with caution.",
        "The first 24 hours must have passed to score the whole model. APACHE II may predict better.",
        "It was built in patients with glucose over 250 mg/dL, ketones and acidosis (pH under 7.30, bicarbonate under 15).",
      ],
    },
    references: [{ text: "Efstathiou SP, Tsiakou AG, Tsioulos DI, et al. A mortality prediction model in diabetic ketoacidosis. Clin Endocrinol (Oxf). 2002;57(5):595-601.", url: "https://pubmed.ncbi.nlm.nih.gov/12390332/" }],
  },
  {
    slug: "idf-dar-ramadan-fasting-risk",
    name: "IDF-DAR Ramadan Fasting Risk Score",
    description: "Scores a patient with diabetes before Ramadan to rank the risk of fasting as low, moderate or high.",
    category: "endocrinology",
    alsoIn: ["community-medicine", "medicine", "pharmacology"],
    keywords: ["ramadan", "fasting", "diabetes", "idf-dar", "hypoglycaemia", "risk stratification"],
    kind: "score",
    fields: [
      startAtFirst("q1", "Type of diabetes", [["Type 2", 0], ["Type 1", 1]]),
      startAtFirst("q2", "Time since diagnosis", [["Under 10 years", 0], ["10 years or more", 1]]),
      startAtFirst("q3", "Hypoglycaemia", [["None", 0], ["Less than weekly", 1], ["Several times a week", 3.5], ["Severe episode recently", 5.5], ["Unaware of lows", 6.5]]),
      startAtFirst("q4", "Glycaemic control", [["HbA1c under 7.5% (58.5 mmol/mol)", 0], ["HbA1c 7.5 to 9% (58.5 to 75 mmol/mol)", 1], ["HbA1c over 9% (75 mmol/mol)", 2]]),
      startAtFirst("q5", "Treatment", [["Neither sulfonylurea nor insulin", 0], ["Gliclazide, glimepiride or repaglinide", 0.5], ["Glibenclamide", 1], ["Basal insulin", 1.5], ["Mixed insulin once daily", 2], ["Basal-bolus or pump", 2.5], ["Mixed insulin several times daily", 3]]),
      startAtFirst("q6", "Glucose self-monitoring", [["As advised", 0], ["Advised, done poorly", 1], ["Advised, not done", 2]]),
      startAtFirst("q7", "Acute complications", [["No DKA or HHS", 0], ["DKA or HHS in last 12 months", 1], ["DKA or HHS in last 6 months", 2], ["DKA or HHS in last 3 months", 3]]),
      startAtFirst("q8", "Macrovascular disease", [["None", 0], ["Stable", 2], ["Unstable", 6.5]]),
      startAtFirst("q9", "Kidney function (eGFR)", [["Above 60 mL/min", 0], ["45 to 60 mL/min", 2], ["30 to 45 mL/min", 4], ["Below 30 mL/min", 6.5]]),
      startAtFirst("q10", "Pregnancy", [["Not pregnant", 0], ["Pregnant, on target", 3.5], ["Pregnant, off target", 6.5]]),
      startAtFirst("q11", "Frailty and cognition", [["Neither affected", 0], ["Over 70 with no home support", 3.5], ["Frail or cognitively impaired", 6.5]]),
      startAtFirst("q12", "Physical labour", [["None", 0], ["Moderate", 2], ["Heavy", 4]]),
      startAtFirst("q13", "Earlier Ramadan experience", [["Went well", 0], ["Went badly", 1]]),
      startAtFirst("q14", "Daily fasting hours", [["Under 16 hours", 0], ["16 hours or more", 1]]),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Low risk of harm from fasting", detail: "Fasting is likely safe with good education and monitoring." },
      { upTo: 6, tone: "caution", verdict: "Moderate risk of harm from fasting", detail: "Fasting may be possible with a treatment change, close monitoring and a plan to break the fast." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of harm from fasting", detail: "Fasting is generally not advised. The choice stays with the patient after full counselling." },
    ],
    guide: {
      use: "Use it in the weeks before Ramadan to decide how safe fasting is for a patient with diabetes, and what support is needed.",
      method: ["Add the points of the 14 answers.", "0 to 3 low risk, 3.5 to 6 moderate, above 6 high.", "Pregnancy counts as on target with HbA1c under 7%, or fasting glucose under 95 mg/dL with 1-hour post-meal under 140 or 2-hour under 120.", "A bad past experience means breaking the fast on 2 or more days for diabetes reasons."],
      cautions: [
        "Validation studies suggest it can overstate risk in some patients.",
        "Whatever the score, advise breaking the fast for hypoglycaemia. Glucose testing does not break the fast.",
        "Treatment may need adjusting before the fast.",
      ],
    },
    references: [
      { text: "Hassanein M, Afandi B, Yakoob Ahmedani M, et al. Diabetes and Ramadan: practical guidelines 2021. Diabetes Res Clin Pract. 2022;185:109185.", url: "https://pubmed.ncbi.nlm.nih.gov/35016991/" },
      { text: "Mohammed N, Buckley A, Siddiqui M, et al. Validation of the new IDF-DAR risk assessment tool for Ramadan fasting in patients with diabetes. Diabetes Metab Syndr. 2023;17(4):102754.", url: "https://pubmed.ncbi.nlm.nih.gov/36989583/" },
    ],
  },
  {
    slug: "nrs-2002-nutrition-screening",
    name: "Nutritional Risk Screening 2002 (NRS-2002)",
    description: "Two-step screen that scores nutritional state, disease severity and age to find hospital inpatients at nutritional risk.",
    category: "medicine",
    alsoIn: ["gastroenterology", "critical-care", "surgery", "community-medicine"],
    keywords: ["nrs-2002", "nutritional risk", "malnutrition", "hospital screening", "espen", "nutrition support"],
    kind: "score",
    fields: [
      heading("First step: any yes leads to the second step"),
      yes("bmi", "BMI under 20.5 kg/m²"),
      yes("weight", "Weight lost in the last 3 months"),
      yes("week", "Eating less in the last week"),
      yes("icu", "Intensive care patient"),
      heading("Second step", { when: NRS_FIRST_STEP_YES }),
      pick(
        "status",
        "Nutritional impairment",
        [
          ["None", 0],
          ["Mild: lost over 5% in 3 months, or eating 50 to 75% of need", 1],
          ["Moderate: lost over 5% in 2 months, BMI 18.5 to 20.5 with poor general state, or eating 25 to 60% of need", 2],
          ["Severe: lost over 5% in 1 month (over 15% in 3), BMI under 18.5 with poor general state, or eating 0 to 25% of need", 3],
        ],
        { when: NRS_FIRST_STEP_YES },
      ),
      pick(
        "severity",
        "Severity of disease",
        [
          ["Normal nutritional needs", 0],
          ["Hip fracture, chronic illness with complications, dialysis, diabetes or cancer", 1],
          ["Major abdominal surgery, stroke, severe pneumonia or blood cancer", 2],
          ["Head injury, bone marrow transplant, or intensive care with APACHE over 10", 3],
        ],
        { when: NRS_FIRST_STEP_YES },
      ),
      pick("age", "Age", [["Under 70 years", 0], ["70 years or older", 1]], { when: NRS_FIRST_STEP_YES }),
    ],
    compute: ({ bmi, weight, week, icu, status, severity, age }) => {
      if (bmi + weight + week + icu === 0) {
        return { value: "Not at risk", tone: "ok", verdict: "Low risk: all four first-step answers are no", detail: "Screen again weekly during the stay." };
      }
      const total = status + severity + age;
      return total >= 3
        ? { value: total, unit: "points", tone: total >= 5 ? "alarm" : "elevated", verdict: "At nutritional risk", detail: "Start a nutrition care plan: food, supplements, tube feeding or parenteral feeding as fits. A score of 5 or more is often treated as high risk and needs early action." }
        : { value: total, unit: "points", tone: "ok", verdict: "Not at nutritional risk", detail: "Screen again weekly. If a major operation is planned, a preventive plan may still be wise." };
    },
    guide: {
      use: "Use it for adults admitted to hospital, to decide who needs a nutrition care plan. In intensive care the NUTRIC score is better validated.",
      method: ["Step one: BMI, recent weight loss, reduced intake, intensive care. All no means low risk.", "Step two: nutritional impairment 0 to 3, disease severity 0 to 3, age 70 or over adds 1.", "A total of 3 or more means at nutritional risk. Under 3: re-screen weekly."],
      cautions: [
        "Some programmes call 5 or more high risk. The original paper sets the line at 3.",
        "It was designed from trials of nutrition support and may miss risk in older patients.",
        "Weight and intake estimates are often rough, so judgement matters.",
      ],
    },
    references: [
      { text: "Kondrup J, Rasmussen HH, Hamberg O, Stanga Z. Nutritional risk screening (NRS 2002): a new method based on an analysis of controlled clinical trials. Clin Nutr. 2003;22(3):321-336.", url: "https://pubmed.ncbi.nlm.nih.gov/12765673/" },
      { text: "McClave SA, DiBaise JK, Mullin GE, Martindale RG. ACG clinical guideline: nutrition therapy in the adult hospitalized patient. Am J Gastroenterol. 2016;111(3):315-334.", url: "https://pubmed.ncbi.nlm.nih.gov/26952578/" },
    ],
  },
  {
    slug: "nutritional-risk-index",
    name: "Nutritional Risk Index (NRI)",
    description: "Index from serum albumin and weight change that grades the risk of malnutrition before surgery or in hospital.",
    category: "medicine",
    alsoIn: ["surgery", "nephrology", "biochemistry", "community-medicine"],
    keywords: ["nri", "nutritional risk index", "albumin", "malnutrition", "weight loss", "buzby"],
    kind: "equation",
    fields: [
      num("alb", "Serum albumin", "albumin", 1, 6),
      num("weight1", "Present weight", "weight", 20, 300),
      num("weight2", "Usual weight", "weight", 20, 300, { hint: "Stable weight over the last 6 months" }),
    ],
    compute: ({ alb, weight1, weight2 }) => {
      const ratio = Math.min(1, weight1 / weight2);
      const nri = round(1.519 * alb * 10 + 41.7 * ratio, 1);
      const band = NRI_BANDS.find((item) => nri > item.above) ?? NRI_BANDS[NRI_BANDS.length - 1];
      return { value: nri, tone: band.tone, verdict: band.verdict, rows: [["Present to usual weight", `${round(ratio * 100, 0)}%`]] };
    },
    guide: {
      use: "Use it as a screen for malnutrition in people about to have surgery, chemotherapy or a long stay in hospital.",
      method: ["NRI = 1.519 × albumin (g/L) + 41.7 × present weight ÷ usual weight.", "If present weight is above usual weight, the ratio is taken as 1.", "Above 100 not malnourished, 97.6 to 100 mild, 83.5 to 97.5 moderate, under 83.5 severe."],
      cautions: [
        "Albumin falls with inflammation, liver disease and fluid shifts, not only with poor intake, so the result can mislead.",
        "It does not look at micronutrients or at what the patient eats.",
        "Low values go with complications and longer stay. Use it to screen, not to diagnose.",
      ],
    },
    references: [
      { text: "Buzby GP, Williford WO, Peterson OL, et al. A randomized clinical trial of total parenteral nutrition in malnourished surgical patients. Am J Clin Nutr. 1988;47(2 Suppl):357-365.", url: "https://pubmed.ncbi.nlm.nih.gov/3124597/" },
      { text: "Perioperative total parenteral nutrition in surgical patients. The Veterans Affairs Total Parenteral Nutrition Cooperative Study Group. N Engl J Med. 1991;325(8):525-532." },
    ],
  },
  {
    slug: "osiris-osteoporosis-index",
    name: "OSIRIS Osteoporosis Index of Risk",
    description: "Uses age, weight, hormone therapy and past fracture to pick postmenopausal women who should have a bone density scan.",
    category: "endocrinology",
    alsoIn: ["orthopedics", "rheumatology", "community-medicine"],
    keywords: ["osiris", "osteoporosis", "postmenopausal", "bone densitometry", "dxa", "screening"],
    kind: "score",
    fields: [
      num("age", "Age", "years", 40, 100),
      num("wt", "Weight", "weight", 25, 200),
      yes("hrt", "Currently on hormone replacement", 2),
      yes("frac", "Previous low-impact fracture", -2),
    ],
    compute: ({ age, wt, hrt, frac }) => {
      const agePart = Math.trunc((-2 * Math.floor(age)) / 10);
      const weightPart = Math.trunc((2 * Math.floor(wt)) / 10);
      return banded(agePart + weightPart + hrt + frac + 0, [
        { upTo: -4, tone: "alarm", verdict: "High risk of osteoporosis", detail: "A bone density scan should be considered." },
        { upTo: 1, tone: "caution", verdict: "Intermediate risk of osteoporosis", detail: "A bone density scan should be considered." },
        { upTo: Infinity, tone: "ok", verdict: "Low risk of osteoporosis", detail: "A scan can be put off. Keep to lifestyle measures and routine review." },
      ]);
    },
    guide: {
      use: "Use it to decide which postmenopausal women without symptoms need bone densitometry, especially under 65 or where scans are scarce.",
      method: ["Age part: −2 × age, with the last digit dropped (about −0.2 per year).", "Weight part: 2 × weight in kg, last digit dropped (about 0.2 per kg).", "Add 2 for current hormone replacement and subtract 2 for a past low-impact fracture.", "Above 1 low risk, −3 to 1 intermediate, below −3 high."],
      cautions: [
        "Not for men, nor for women at risk of secondary osteoporosis, such as hyperparathyroidism or long steroid use.",
        "It ranks risk and does not diagnose osteoporosis.",
        "Use it with other clinical findings. Other tools perform about as well.",
      ],
    },
    references: [
      { text: "Sedrine WB, Chevallier T, Zegels B, et al. Development and assessment of the Osteoporosis Index of Risk (OSIRIS) to facilitate selection of women for bone densitometry. Gynecol Endocrinol. 2002;16(3):245-250.", url: "https://pubmed.ncbi.nlm.nih.gov/12192897/" },
      { text: "Reginster JY, Sedrine WB, Viethel P, et al. Validation of OSIRIS, a prescreening tool for the identification of women with an increased risk of osteoporosis. Gynecol Endocrinol. 2004;18(1):3-8.", url: "https://pubmed.ncbi.nlm.nih.gov/15106358/" },
    ],
  },
  {
    slug: "orai-osteoporosis-risk",
    name: "Osteoporosis Risk Assessment Instrument (ORAI)",
    description: "Three-item score from age, weight and estrogen use that tells whether a woman aged 45 or over needs bone densitometry.",
    category: "endocrinology",
    alsoIn: ["orthopedics", "rheumatology", "community-medicine"],
    keywords: ["orai", "osteoporosis", "bone densitometry", "postmenopausal", "screening", "estrogen"],
    kind: "score",
    fields: [
      pick("q1", "Age", [["45 to 54 years", 0], ["55 to 64 years", 5], ["65 to 74 years", 9], ["75 years or older", 15]]),
      pick("q2", "Weight", [["Over 69 kg (152 lb)", 0], ["60 to 69 kg", 3], ["Under 60 kg (132 lb)", 9]], { initial: 0 }),
      pick("q3", "Currently taking estrogen", [["Yes", 0], ["No", 2]], { initial: 0 }),
    ],
    bands: [
      { upTo: 8, tone: "ok", verdict: "Bone densitometry may not be needed", detail: "Risk is lower. Keep up routine care." },
      { upTo: Infinity, tone: "elevated", verdict: "Bone densitometry should be considered", detail: "A score of 9 or more suggests higher risk. Confirm with bone densitometry." },
    ],
    guide: {
      use: "Use it at a routine visit for women of 45 or more, particularly under 65, to choose who should be scanned.",
      method: ["Age: 45 to 54 is 0, 55 to 64 is 5, 65 to 74 is 9, 75 and over is 15.", "Weight: over 69 kg is 0, 60 to 69 is 3, under 60 is 9.", "Not on estrogen adds 2.", "A total of 9 or more points to densitometry."],
      cautions: [
        "Not for women at risk of secondary osteoporosis, such as long steroid use or hyperparathyroidism.",
        "It does not diagnose osteoporosis and does not guide follow-up scans or treatment monitoring.",
        "It leaves out many risk factors, so clinical judgement still matters.",
      ],
    },
    references: [
      { text: "Cadarette SM, Jaglal SB, Kreiger N, McIsaac WJ, Darlington GA, Tu JV. Development and validation of the Osteoporosis Risk Assessment Instrument to facilitate selection of women for bone densitometry. CMAJ. 2000;162(9):1289-1294.", url: "https://pubmed.ncbi.nlm.nih.gov/10813010/" },
      { text: "El Maghraoui A, Habbassi A, Ghazi M, et al. Validation and comparative evaluation of four osteoporosis risk indexes in Moroccan menopausal women. Arch Osteoporos. 2006;1:1-6.", url: "https://link.springer.com/article/10.1007/s11657-006-0001-6" },
    ],
  },
  {
    slug: "ost-osteoporosis-self-assessment",
    name: "Osteoporosis Self-Assessment Tool (OST)",
    description: "Uses age and weight alone to class the risk of low bone density in postmenopausal women and in men.",
    category: "endocrinology",
    alsoIn: ["orthopedics", "rheumatology", "community-medicine"],
    keywords: ["ost", "osteoporosis", "bone density", "screening", "age and weight", "dxa"],
    kind: "equation",
    fields: [pick("sex", "Sex", [["Male", 0], ["Female", 1]]), num("age", "Age", "years", 40, 110), num("wt", "Weight", "weight", 25, 250)],
    compute: ({ sex, age, wt }) => {
      const index = Math.trunc((wt - age) / 5) + 0;
      const [lowAbove, highBelow] = sex === 1 ? [1, -3] : [3, -1];
      if (index > lowAbove) return { value: index, tone: "ok", verdict: "Low risk of osteoporosis", detail: "A scan can be put off. Keep to lifestyle measures and routine review." };
      if (index < highBelow) return { value: index, tone: "alarm", verdict: "High risk of osteoporosis", detail: "Bone densitometry should be considered." };
      return { value: index, tone: "caution", verdict: "Intermediate risk of osteoporosis", detail: "Bone densitometry should be considered." };
    },
    guide: {
      use: "Use it for men and postmenopausal women without known osteoporosis, to choose who to send for densitometry.",
      method: ["OST = (weight in kg − age in years) × 0.2, dropping the decimals.", "Women: above 1 low, −3 to 1 intermediate, below −3 high.", "Men: above 3 low, −1 to 3 intermediate, below −1 high."],
      cautions: [
        "Tested in people aged 40 and over. Studies use different cut-offs. Women's come from the derivation study, men's from a US validation.",
        "It leaves out many risk factors and cannot diagnose osteoporosis.",
        "It performs about as well as other simple tools.",
      ],
    },
    references: [
      { text: "Koh LKH, Ben Sedrine W, Torralba TP, et al. A simple tool to identify Asian women at increased risk of osteoporosis. Osteoporos Int. 2001;12(8):699-705.", url: "https://pubmed.ncbi.nlm.nih.gov/11580084/" },
      { text: "Adler RA, Tran MT, Petkov VI. Performance of the Osteoporosis Self-assessment Screening Tool for osteoporosis in American men. Mayo Clin Proc. 2003;78(6):723-727.", url: "https://pubmed.ncbi.nlm.nih.gov/12934782/" },
    ],
  },
  {
    slug: "relative-fat-mass",
    name: "Relative Fat Mass (RFM)",
    description: "Estimates whole-body fat percentage in adults from height and waist, with the obesity cut-off for each sex.",
    category: "endocrinology",
    alsoIn: ["anatomy", "community-medicine", "medicine"],
    keywords: ["rfm", "relative fat mass", "body fat percentage", "waist", "obesity", "height"],
    kind: "equation",
    fields: [num("height", "Height", "height", 100, 230), num("waist", "Waist circumference", "cm", 30, 250), pick("sex", "Sex", [["Male", 0], ["Female", 1]])],
    compute: ({ height, waist, sex }) => {
      const rfm = round(64 - 20 * (height / waist) + 12 * sex, 1);
      const cutoff = sex === 1 ? 33.9 : 22.8;
      return rfm >= cutoff
        ? { value: rfm, unit: "%", tone: "elevated", verdict: "In the obesity range for body fat", detail: `At or above ${cutoff}% for this sex. Offer lifestyle counselling.` }
        : { value: rfm, unit: "%", tone: "ok", verdict: "Below the obesity range for body fat", detail: `Under ${cutoff}% for this sex.` };
    },
    guide: {
      use: "Use it for adults aged 20 or more when you want a body fat estimate from a tape measure, without scales or BMI.",
      method: ["RFM (%) = 64 − 20 × (height ÷ waist) + 12 × sex.", "Sex is 0 for men and 1 for women. Height and waist use the same unit.", "Obesity: 33.9% or more for women, 22.8% or more for men."],
      cautions: [
        "Cut-offs are the first and second fifths of US survey values. They are not outcome-based limits.",
        "Built in Mexican American, European American and African American adults. Use caution in other groups.",
        "It is an estimate. Compare with other measures where precision matters.",
      ],
    },
    references: [
      { text: "Woolcott OO, Bergman RN. Relative fat mass (RFM) as a new estimator of whole-body fat percentage: a cross-sectional study in American adult individuals. Sci Rep. 2018;8(1):10980.", url: "https://pubmed.ncbi.nlm.nih.gov/30030479/" },
      { text: "Guzman-Leon AE, Velarde AG, Vidal-Salas M, et al. External validation of the relative fat mass (RFM) index in adults from north-west Mexico using different reference methods. PLoS One. 2019;14(12):e0226767.", url: "https://pubmed.ncbi.nlm.nih.gov/31891616/" },
    ],
  },
];

export default calcs;
