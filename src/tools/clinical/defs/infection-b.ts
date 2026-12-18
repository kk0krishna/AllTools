/** Pneumonia scores and one knee rule. */
import { banded, logistic, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc } from "../types";

// ---------- Gupta postoperative pneumonia ----------
const GUPTA_INTERCEPT = -2.8977;
const GUPTA_PER_YEAR = 0.0144;

// ---------- PSI/PORT ----------
const PSI_STEP_ONE_FLAGS = ["neoplastic", "liver", "chf", "cerebrovascular", "renal", "altered_mental", "respiratory_rate_29", "systolic_bp_90", "temperature_35", "pulse_124"];
const PSI_IDS = [
  "age", "sex", "nursing_home", ...PSI_STEP_ONE_FLAGS, "ph_7", "bun_29", "sodium_130", "glucose_249", "hematocrit_30", "oxygen_pressure_60", "pleural_effusion",
];
const notClassOne = (v: Record<string, number>) => !(v.age <= 50 && PSI_STEP_ONE_FLAGS.every((id) => v[id] === 0));

// ---------- Pneumonia Risk Score (children) ----------
const PRS_STEPS: [upTo: number, score: number, tone: Band["tone"], advice: string][] = [
  [5, 1, "ok", "Low risk: a chest x-ray and antibiotics can be put off."],
  [11, 2, "ok", "Low risk: a chest x-ray and antibiotics can be put off."],
  [21, 3, "caution", "Moderate risk: think about a chest x-ray to look for pneumonia."],
  [51, 4, "caution", "Moderate risk: think about a chest x-ray to look for pneumonia."],
  [75, 5, "elevated", "High risk: weigh a chest x-ray against treating empirically."],
  [Infinity, 6, "alarm", "High risk: weigh a chest x-ray against treating empirically."],
];

const SMART_COP_IDS = ["cxr", "albumin", "rr25", "rr30", "hr", "confusion", "oxygen60", "oxygen70", "ph", "sbp"];
const smartAnswered = (v: Record<string, number>) => v.age !== undefined;

const calcs: Calc[] = [
  {
    slug: "curb-65",
    name: "CURB-65 Score for Pneumonia Severity",
    description: "Five-point score that gives the mortality of community-acquired pneumonia and helps choose home or hospital care.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "microbiology"],
    keywords: ["curb-65", "pneumonia", "community-acquired pneumonia", "cap", "severity", "admission"],
    kind: "score",
    fields: [
      yes("confusion", "New confusion", 1),
      yes("bun", "Urea above 7 mmol/L (BUN above 19 mg/dL)", 1),
      yes("respiratory_rate", "Respiratory rate 30 or more per min", 1),
      yes("systolic_diastolic_bp", "Systolic below 90 mmHg or diastolic 60 mmHg or less", 1),
      yes("age_65", "Age 65 or over", 1),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "Mortality about 0.6%. Home treatment is reasonable." },
      { upTo: 1, tone: "ok", verdict: "Low risk", detail: "Mortality about 2.7%. Home treatment is reasonable." },
      { upTo: 2, tone: "caution", verdict: "Moderate risk", detail: "Mortality about 6.8%. Consider a short hospital stay or closely supervised care at home." },
      { upTo: 3, tone: "elevated", verdict: "Severe pneumonia", detail: "Mortality about 14%. Admit and consider intensive care." },
      { upTo: Infinity, tone: "alarm", verdict: "Severe pneumonia", detail: "Mortality about 27.8%. Admit and consider intensive care." },
    ],
    guide: {
      use: "Use it when an adult has community-acquired pneumonia to gauge severity and decide where to treat.",
      method: ["Give 1 point for each of confusion, raised urea, fast breathing, low blood pressure and age 65 or over.", "The total runs from 0 to 5."],
      cautions: [
        "Confusion and urea can be raised for other reasons in sick older people.",
        "It leaves out other illnesses, living in a care home and low oxygen, so clinical judgement can override it.",
        "The mortality figures come from the derivation study. Later cohorts found somewhat different rates.",
      ],
    },
    references: [
      { text: "Lim WS, van der Eerden MM, Laing R, et al. Defining community acquired pneumonia severity on presentation to hospital: an international derivation and validation study. Thorax. 2003;58(5):377-382.", url: "https://pubmed.ncbi.nlm.nih.gov/12728155/" },
      { text: "Metlay JP, Waterer GW, Long AC, et al. Diagnosis and treatment of adults with community-acquired pneumonia. Am J Respir Crit Care Med. 2019;200(7):e45-e67.", url: "https://pubmed.ncbi.nlm.nih.gov/31573350/" },
    ],
  },
  {
    slug: "crb-65",
    name: "CRB-65 Score for Pneumonia Severity",
    description: "Four-point pneumonia severity score that needs no blood test, for primary care and pre-hospital use.",
    category: "pulmonology",
    alsoIn: ["medicine", "community-medicine", "microbiology"],
    keywords: ["crb-65", "pneumonia", "community-acquired pneumonia", "primary care", "severity"],
    kind: "score",
    fields: [
      yes("confusion", "New confusion", 1),
      yes("resrate", "Respiratory rate 30 or more per min", 1),
      yes("bloodpress", "Systolic below 90 mmHg or diastolic 60 mmHg or less", 1),
      yes("age", "Age 65 or over", 1),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "Mortality about 1%. Likely suitable for home treatment with follow-up and return advice." },
      { upTo: 2, tone: "caution", verdict: "Intermediate risk", detail: "Mortality about 8%. Consider a same-day hospital assessment." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "Mortality about 31%. Urgent admission, with early review for intensive care." },
    ],
    guide: {
      use: "Use it for adults with suspected or proven community-acquired pneumonia when no laboratory results are at hand.",
      method: ["Give 1 point each for confusion, respiratory rate 30 or more, low blood pressure and age 65 or over.", "0 is low risk, 1 or 2 intermediate, 3 or 4 high."],
      cautions: [
        "Leaves out urea, oxygen level, other illnesses and care-home residence.",
        "Some community studies found it overstates mortality in the intermediate group.",
        "Check for social factors and the ability to take oral treatment before choosing home care.",
      ],
    },
    references: [
      { text: "Lim WS, van der Eerden MM, Laing R, et al. Thorax. 2003;58(5):377-382.", url: "https://pubmed.ncbi.nlm.nih.gov/12728155/" },
      { text: "Dwyer R, Hedlund J, Henriques-Normark B, Kalin M. Improvement of CRB-65 as a prognostic tool in adult patients with community-acquired pneumonia. BMJ Open Respir Res. 2014;1(1):e000038.", url: "https://pubmed.ncbi.nlm.nih.gov/25478185/" },
    ],
  },
  {
    slug: "drip-score-pneumonia",
    name: "DRIP Score for Drug-Resistant Pneumonia",
    description: "Points score that shows which patients with community-acquired pneumonia are likely to carry drug-resistant bacteria.",
    category: "pulmonology",
    alsoIn: ["microbiology", "pharmacology", "critical-care", "medicine"],
    keywords: ["drip", "drug resistance", "pneumonia", "mrsa", "pseudomonas", "antibiotics"],
    kind: "score",
    fields: [
      yes("antibiotic", "Antibiotics in the last 60 days", 2),
      yes("longterm", "Lives in a long-term care facility", 2, { hint: "Not assisted living or a group home" }),
      yes("tube", "Tube feeding", 2, { hint: "Nasogastric, nasojejunal or PEG" }),
      yes("pneumonia", "Drug-resistant pneumonia in the last year", 2),
      yes("hospitalization", "Hospital stay in the last 60 days", 1),
      yes("pulmonary", "Chronic lung disease", 1),
      yes("status", "Poor functional status", 1, { hint: "Karnofsky below 70 or unable to walk" }),
      yes("gastric", "Acid-suppressing drug in the last 14 days", 1, { hint: "H2 blocker or PPI" }),
      yes("wound", "Active wound care on admission", 1),
      yes("mrsa", "MRSA colonisation in the last year", 1),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Low risk of drug-resistant pneumonia", detail: "Standard community-acquired pneumonia treatment without extended-spectrum cover is reasonable." },
      { upTo: Infinity, tone: "elevated", verdict: "High risk of drug-resistant pneumonia", detail: "Extended-spectrum antibiotics are likely to be needed. Send cultures." },
    ],
    guide: {
      use: "Use it in adults with community-acquired pneumonia to decide whether broad-spectrum antibiotics are needed.",
      method: ["Major factors score 2 each: recent antibiotics, long-term care, tube feeding, earlier resistant pneumonia.", "Minor factors score 1 each.", "A total of 4 or more is high risk."],
      cautions: [
        "Meant for bacterial pneumonia. It can miss MRSA or Pseudomonas in severe COPD, injection drug use, homelessness or psychiatric illness.",
        "It was not built around illness severity, which does not predict resistance well.",
        "Review local resistance patterns.",
      ],
    },
    references: [{ text: "Webb BJ, Dascomb K, Stenehjem E, et al. Derivation and multicenter validation of the Drug Resistance in Pneumonia clinical prediction score. Antimicrob Agents Chemother. 2016;60(5):2652-2663.", url: "https://doi.org/10.1128/AAC.03071-15" }],
  },
  {
    slug: "gupta-postoperative-pneumonia-risk",
    name: "Gupta Postoperative Pneumonia Risk",
    description: "Percentage chance of pneumonia within 30 days of surgery, from age, health status and type of operation.",
    category: "surgery",
    alsoIn: ["anesthesia", "pulmonology", "medicine", "microbiology"],
    keywords: ["gupta", "postoperative pneumonia", "surgical risk", "nsqip", "asa class", "preoperative"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 16, 110),
      yes("copd", "COPD", 0, { no: -0.4553, hint: "With disability or admissions, or FEV₁ below 75% of predicted" }),
      pick("status", "Functional status", [["Independent", 0], ["Partly dependent", 0.7653], ["Fully dependent", 0.94]], { initial: 0 }),
      pick(
        "class1",
        "ASA class",
        [
          ["1: healthy", -3.0225],
          ["2: mild systemic disease", -1.6057],
          ["3: severe systemic disease", -0.4915],
          ["4: constant threat to life", 0.0123],
          ["5: not expected to survive without the operation", 0],
        ],
      ),
      pick("sepsis", "Sepsis before surgery", [["None", -0.7641], ["Systemic inflammatory response (SIRS)", 0], ["Sepsis", -0.0842], ["Septic shock", 0.1048]], { initial: 0 }),
      yes("smoking", "Smoked in the last year", 0, { no: -0.4306 }),
      pick(
        "procedure",
        "Type of operation",
        [
          ["Anorectal", -0.847],
          ["Aortic", 0.7178],
          ["Bariatric", -0.6282],
          ["Brain", 0.6841],
          ["Breast", -2.3318],
          ["Cardiac", 0.1382],
          ["Ear, nose and throat (not thyroid or parathyroid)", -0.3665],
          ["Foregut (oesophagus, stomach) or liver, pancreas, bile ducts", 1.066],
          ["Gallbladder, appendix, adrenal or spleen", -0.3951],
          ["Hernia (ventral, inguinal, femoral)", 0],
          ["Intestinal", 0.6169],
          ["Neck (thyroid or parathyroid)", -0.0872],
          ["Obstetric or gynaecological", -0.4101],
          ["Orthopaedic and non-vascular limb", -0.5415],
          ["Other abdominal", 0.4021],
          ["Peripheral vascular", -0.4519],
          ["Skin", -0.5075],
          ["Spine", -0.5672],
          ["Thoracic, other than oesophagus (lung, mediastinum)", 0.8901],
          ["Vein", -1.476],
          ["Urological", 0.1076],
        ],
      ),
    ],
    compute: ({ age, copd, status, class1, sepsis, smoking, procedure }) => {
      const risk = logistic(GUPTA_INTERCEPT + GUPTA_PER_YEAR * age + copd + status + class1 + sepsis + smoking + procedure);
      return {
        value: round(risk, risk < 1 ? 2 : 1),
        unit: "%",
        tone: "info",
        verdict: "Estimated risk of pneumonia within 30 days of surgery",
        detail: "No fixed risk bands are published. Compare it with the usual rate for the operation and use it to plan prevention, such as lung expansion exercises and early mobilising.",
      };
    },
    guide: {
      use: "Use it before an operation in an adult to estimate the chance of postoperative pneumonia and to plan precautions.",
      method: [
        "x = −2.8977 + 0.0144 × age + the value of each answer.",
        "Risk % = 100 × eˣ / (1 + eˣ).",
        "Values are the coefficients of the published model.",
      ],
      cautions: [
        "Built on surgical registry data from US hospitals. Check how well it fits your own patients.",
        "It cannot see events during or after the operation.",
        "Treat the output as a guide for prevention, not a cut-off for operating.",
      ],
    },
    references: [{ text: "Gupta H, Gupta PK, Schuller D, et al. Development and validation of a risk calculator for predicting postoperative pneumonia. Mayo Clin Proc. 2013;88(11):1241-1249.", url: "https://pubmed.ncbi.nlm.nih.gov/24182703/" }],
  },
  {
    slug: "novel-pneumonia-risk-score",
    name: "Novel Pneumonia Risk Score (PRS) for Children",
    description: "Chance of pneumonia on chest x-ray in children aged 3 months to 18 years with suspected pneumonia, as a score from 1 to 6.",
    category: "pediatrics",
    alsoIn: ["pulmonology", "radiology", "microbiology", "community-medicine"],
    keywords: ["prs", "pediatric pneumonia", "radiographic pneumonia", "chest x-ray", "children", "paediatric"],
    kind: "equation",
    fields: [
      num("age", "Age", "months", 3, 216),
      yes("fever", "Fever at home or in the department", 1, { hint: "Above 38 °C (100.4 °F)" }),
      num("oxygen", "First oxygen saturation recorded", "percent", 50, 100),
      yes("crackles", "Crackles on listening to the chest", 1),
      yes("wheezing", "Wheezing", 1),
    ],
    compute: ({ age, fever, oxygen, crackles, wheezing }) => {
      const linear = 18.05624 + 0.098308 * (age / 12) + 1.144985 * fever - 0.21636 * oxygen + 0.407494 * crackles - 0.907087 * wheezing;
      const risk = logistic(linear);
      const [, score, tone, advice] = PRS_STEPS.find(([upTo]) => risk < upTo) ?? PRS_STEPS[PRS_STEPS.length - 1];
      return { value: score, unit: "score", tone, verdict: advice, detail: "Derived in children who had a chest x-ray for suspected pneumonia, so it may overestimate risk when suspicion is low.", rows: [["Risk of pneumonia on x-ray", `${round(risk, 1)}%`]] };
    },
    guide: {
      use: "Use it in children with suspected pneumonia to decide whether a chest x-ray or antibiotics are needed.",
      method: [
        "Linear sum: start at 18.05624. Add 0.098308 per year of age, 1.144985 if febrile, 0.407494 for crackles. Subtract 0.21636 per saturation percentage point and 0.907087 for wheeze.",
        "Risk % = 100 × eˣ / (1 + eˣ).",
        "Score: under 5% is 1, 5 to under 11% is 2, 11 to under 21% is 3, 21 to under 51% is 4, 51 to under 75% is 5, 75% or more is 6.",
      ],
      cautions: ["Not for children under 3 months or over 18 years.", "Built only on children who already had a chest x-ray ordered.", "Scores of 3 to 4 are a prompt to think about imaging, not a diagnosis."],
    },
    references: [{ text: "Lipsett SC, Hirsch AW, Monuteaux MC, Bachur RG, Neuman MI. Development of the novel pneumonia risk score to predict radiographic pneumonia in children. Pediatr Infect Dis J. 2022;41(1):24-30.", url: "https://pubmed.ncbi.nlm.nih.gov/34694254/" }],
  },
  {
    slug: "piro-score-cap",
    name: "PIRO Score for Community-Acquired Pneumonia",
    description: "Eight-item staging score that gives 28-day mortality for adults with severe community-acquired pneumonia.",
    category: "critical-care",
    alsoIn: ["pulmonology", "medicine", "microbiology"],
    keywords: ["piro", "pneumonia", "icu", "severe cap", "mortality", "staging"],
    kind: "score",
    fields: [
      yes("one", "COPD or weakened immunity", 1),
      yes("two", "Age over 70", 1),
      yes("three", "Bacteraemia", 1),
      yes("four", "Infiltrates in more than one lobe", 1),
      yes("five", "Shock", 1),
      yes("six", "Severe hypoxaemia", 1, { hint: "The original study used PaO₂/FiO₂ below 150" }),
      yes("seven", "Acute renal failure", 1),
      yes("eight", "Acute respiratory distress syndrome", 1),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Low risk", detail: "28-day mortality about 3.6%." },
      { upTo: 3, tone: "caution", verdict: "Mild risk", detail: "28-day mortality about 13%." },
      { upTo: 4, tone: "elevated", verdict: "High risk", detail: "28-day mortality about 43%." },
      { upTo: Infinity, tone: "alarm", verdict: "Very high risk", detail: "28-day mortality about 76.3%." },
    ],
    guide: {
      use: "Use it within the first day of adult community-acquired pneumonia to stage severity and discuss prognosis.",
      method: ["Give 1 point for each of the eight findings, grouped as predisposition, insult, response and organ dysfunction.", "0 to 2 low, 3 mild, 4 high, 5 to 8 very high."],
      cautions: [
        "Derived in 529 ICU patients in Spain, so ICU admission policy affects the mortality figures.",
        "Later work in ward and emergency patients supports it, but it performs best in the critically ill.",
        "Contains no biomarker such as procalcitonin.",
      ],
    },
    references: [
      { text: "Rello J, Rodriguez A, Lisboa T, Gallego M, Lujan M, Wunderink R. PIRO score for community-acquired pneumonia. Crit Care Med. 2009;37(2):456-462.", url: "https://pubmed.ncbi.nlm.nih.gov/19114916/" },
      { text: "Cardoso T, Rodrigues PP, Nunes C, et al. Prospective international validation of the PIRO clinical staging system among intensive care and general ward patients. Ann Intensive Care. 2021;11(1):180.", url: "https://pubmed.ncbi.nlm.nih.gov/34950977/" },
    ],
  },
  {
    slug: "pittsburgh-knee-rules",
    name: "Pittsburgh Knee Rules",
    description: "Decides whether an acute knee injury needs an x-ray, from the mechanism, age and ability to walk.",
    category: "orthopedics",
    alsoIn: ["radiology", "surgery", "medicine"],
    keywords: ["pittsburgh knee rules", "knee injury", "knee x-ray", "ottawa knee rule", "trauma"],
    kind: "criteria",
    fields: [
      yes("mechanism", "Injury from a blow or a fall", 1, { initial: undefined }),
      yes("age_12", "Younger than 12", 1, { initial: undefined, when: (v) => v.mechanism === 1 }),
      yes("age_50", "Older than 50", 1, { initial: undefined, when: (v) => v.mechanism === 1 && v.age_12 === 0 }),
      yes("bear_weight_unable", "Cannot take 4 steps in the department", 1, { initial: undefined, hint: "A limp is allowed", when: (v) => v.mechanism === 1 && v.age_12 === 0 && v.age_50 === 0 }),
    ],
    compute: ({ mechanism, age_12, age_50, bear_weight_unable }) => {
      if (mechanism === 0) return { value: "No x-ray", tone: "ok", verdict: "No x-ray needed: the injury was not a blow or a fall" };
      if (age_12 === 1) return { value: "X-ray", tone: "alarm", verdict: "X-ray advised: age under 12" };
      if (age_50 === 1) return { value: "X-ray", tone: "alarm", verdict: "X-ray advised: age over 50" };
      if (bear_weight_unable === 1) return { value: "X-ray", tone: "alarm", verdict: "X-ray advised: cannot take 4 steps" };
      return { value: "No x-ray", tone: "ok", verdict: "No x-ray needed by this rule", detail: "Crutches and a knee immobiliser may help with non-bony injuries." };
    },
    guide: {
      use: "Use it for an acute knee injury of the past week in a patient with no earlier knee surgery or emergency department visit for it.",
      method: ["Not a blow or a fall: no x-ray.", "A blow or fall plus age under 12, age over 50, or unable to take 4 weight-bearing steps: x-ray.", "Otherwise: no x-ray."],
      cautions: [
        "Every child under 12 qualifies for an x-ray, so the rule adds little for them.",
        "Less widely validated than the Ottawa knee rule.",
        "Clinical concern for a fracture overrides the rule.",
      ],
    },
    references: [
      { text: "Seaberg DC, Jackson R. Clinical decision rule for knee radiographs. Am J Emerg Med. 1994;12(5):541-543.", url: "https://pubmed.ncbi.nlm.nih.gov/8060409/" },
      { text: "Seaberg DC, Yealy DM, Lukens T, Auble T, Mathias S. Multicenter comparison of two clinical decision rules for the use of radiography in acute, high-risk knee injuries. Ann Emerg Med. 1998;32(1):8-13.", url: "https://pubmed.ncbi.nlm.nih.gov/9656942/" },
    ],
  },
  {
    slug: "psi-port-score",
    name: "PSI/PORT Pneumonia Severity Index",
    description: "Sorts adults with community-acquired pneumonia into five risk classes and gives 30-day mortality for each.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "microbiology", "community-medicine"],
    keywords: ["psi", "port", "pneumonia severity index", "community-acquired pneumonia", "fine score", "mortality"],
    kind: "score",
    fields: [
      num("age", "Age", "years", 18, 120),
      pick("sex", "Sex", [["Female", -10], ["Male", 0]]),
      yes("nursing_home", "Lives in a nursing home", 10),
      yes("neoplastic", "Cancer", 30),
      yes("liver", "Liver disease", 20),
      yes("chf", "Heart failure", 10),
      yes("cerebrovascular", "Cerebrovascular disease", 10),
      yes("renal", "Kidney disease", 10),
      yes("altered_mental", "Altered mental state", 20),
      yes("respiratory_rate_29", "Respiratory rate 30 or more per min", 20),
      yes("systolic_bp_90", "Systolic below 90 mmHg", 20),
      yes("temperature_35", "Temperature below 35 °C or above 39.9 °C", 15),
      yes("pulse_124", "Pulse 125 or more per min", 10),
      yes("ph_7", "Arterial pH below 7.35", 30, { when: notClassOne }),
      yes("bun_29", "BUN 30 mg/dL or more (urea 11 mmol/L or more)", 20, { when: notClassOne }),
      yes("sodium_130", "Sodium below 130 mmol/L", 20, { when: notClassOne }),
      yes("glucose_249", "Glucose 250 mg/dL or more (14 mmol/L or more)", 10, { when: notClassOne }),
      yes("hematocrit_30", "Haematocrit below 30%", 10, { when: notClassOne }),
      yes("oxygen_pressure_60", "PaO₂ below 60 mmHg (8 kPa)", 10, { when: notClassOne }),
      yes("pleural_effusion", "Pleural effusion on x-ray", 10, { when: notClassOne }),
    ],
    compute: (values) => {
      if (!notClassOne(values)) {
        return { value: "Class I", tone: "ok", verdict: "Class I: low risk", detail: "Age 50 or under with no listed illness or abnormal sign. Mortality about 0.1%. Outpatient care is usual.", rows: [["Risk class", "I"]] };
      }
      const points = sum(values, PSI_IDS);
      const [klass, tone, verdict, mortality, detail]: [string, Band["tone"], string, string, string] =
        points <= 70 ? ["II", "ok", "Class II: low risk", "0.6%", "Outpatient care is usual."]
        : points <= 90 ? ["III", "caution", "Class III: low risk", "0.9%", "Brief observation in hospital, or outpatient care if it is safe."]
        : points <= 130 ? ["IV", "elevated", "Class IV: moderate risk", "9.3%", "Hospital admission is usual."]
        : ["V", "alarm", "Class V: high risk", "27%", "Hospital admission, and consider intensive care."];
      return { value: points, unit: "points", tone, verdict, detail: `Mortality about ${mortality}. ${detail}`, rows: [["Risk class", klass]] };
    },
    guide: {
      use: "Use it for adults with community-acquired pneumonia to choose between outpatient and inpatient care.",
      method: [
        "Step 1: age 50 or under, no cancer, liver, heart, brain or kidney disease, and no abnormal sign (mental state, pulse 125 or more, rate 30 or more, systolic under 90, temperature under 35 or 40 or more) means class I.",
        "Step 2: otherwise add age in years (minus 10 for women), then the points for each finding.",
        "Class II is 70 or fewer, III is 71 to 90, IV is 91 to 130, V is over 130.",
      ],
      cautions: [
        "Age counts as points, so a young patient with severe pneumonia can score low.",
        "Mortality figures come from the 1997 derivation cohort.",
        "Vomiting, alcohol or drug use, and social problems may still rule out outpatient care.",
      ],
    },
    references: [
      { text: "Fine MJ, Auble TE, Yealy DM, et al. A prediction rule to identify low-risk patients with community-acquired pneumonia. N Engl J Med. 1997;336(4):243-250.", url: "https://pubmed.ncbi.nlm.nih.gov/8995086/" },
      { text: "Shah BA, Ahmed W, Dhobi GN, et al. Validity of pneumonia severity index and CURB-65 severity scoring systems in community acquired pneumonia in an Indian setting. Indian J Chest Dis Allied Sci. 2010;52(1):9-17.", url: "https://pubmed.ncbi.nlm.nih.gov/20364609/" },
    ],
  },
  {
    slug: "scap-score",
    name: "SCAP Score for Severe Community-Acquired Pneumonia",
    description: "Weighted score that predicts death, septic shock or ventilation in community-acquired pneumonia seen in the emergency department.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "microbiology"],
    keywords: ["scap", "severe pneumonia", "icu", "ventilation", "community-acquired pneumonia"],
    kind: "score",
    fields: [
      yes("one", "Arterial pH below 7.30", 13),
      yes("two", "Systolic blood pressure below 90 mmHg", 11),
      yes("three", "Respiratory rate above 30 per min", 9),
      yes("four", "BUN above 30 mg/dL (urea above 10.7 mmol/L)", 5),
      yes("five", "Altered mental state", 5, { hint: "For example confusion" }),
      yes("six", "PaO₂ below 54 mmHg, or PaO₂/FiO₂ below 250", 6),
      yes("seven", "Age 80 or over", 5),
      yes("eight", "Infiltrates in more than one lobe or both lungs", 5),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk of severe pneumonia", detail: "About 0.3 to 3.4% had an adverse outcome." },
      { upTo: 9, tone: "ok", verdict: "Low risk of severe pneumonia", detail: "About 0.7 to 3.3% had an adverse outcome." },
      { upTo: 19, tone: "caution", verdict: "Severe pneumonia likely", detail: "About 9 to 11% had an adverse outcome. A score of 10 or more points to a monitored bed or ICU review." },
      { upTo: 29, tone: "elevated", verdict: "Severe pneumonia likely", detail: "About 37 to 42% had an adverse outcome. Consider ICU, a monitored bed or immediate treatment." },
      { upTo: Infinity, tone: "alarm", verdict: "Severe pneumonia likely", detail: "About 50% had an adverse outcome. Consider ICU, a monitored bed or immediate treatment." },
    ],
    guide: {
      use: "Use it once pneumonia is diagnosed in the emergency department to flag patients who may need intensive care or close monitoring.",
      method: ["Add the weighted points: pH 13, systolic pressure 11, respiratory rate 9, urea 5, mental state 5, oxygen 6, age 5, x-ray 5.", "10 or more points marks severe pneumonia."],
      cautions: [
        "Adverse outcome means in-hospital death, septic shock or need for mechanical ventilation.",
        "Validated mainly in hospitals in one region of Spain.",
        "Risk ranges combine derivation and validation groups.",
      ],
    },
    references: [
      { text: "España PP, Capelastegui A, Gorordo I, et al. Development and validation of a clinical prediction rule for severe community-acquired pneumonia. Am J Respir Crit Care Med. 2006;174(11):1249-1256.", url: "https://pubmed.ncbi.nlm.nih.gov/16973986/" },
      { text: "Yandiola PP, Capelastegui A, Quintana J, et al. Prospective comparison of severity scores for predicting clinically relevant outcomes for patients hospitalized with community-acquired pneumonia. Chest. 2009;135(6):1572-1579.", url: "https://pubmed.ncbi.nlm.nih.gov/19141524/" },
    ],
  },
  {
    slug: "shorr-score-mrsa",
    name: "Shorr Score for MRSA Pneumonia",
    description: "Points score that shows how likely MRSA is in adults admitted with pneumonia, to guide extended antibiotic cover.",
    category: "pulmonology",
    alsoIn: ["microbiology", "pharmacology", "medicine"],
    keywords: ["shorr", "mrsa", "pneumonia", "hcap", "antibiotic cover"],
    kind: "score",
    fields: [
      yes("age", "Age under 30 or over 79", 1),
      yes("nursing", "Nursing home, skilled nursing or long-term acute care in the last 90 days", 1),
      yes("prioriv", "IV antibiotics in the last 30 days", 1),
      yes("hospital", "Hospital stay of 2 days or more in the last 90 days", 2),
      yes("icu", "ICU admission on or before the culture", 2),
      yes("cereb", "Cerebrovascular disease before admission", 1),
      yes("dementia", "Dementia", 1),
      yes("fdiabetes", "Woman with diabetes", 1),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Low risk of MRSA", detail: "Routine pneumonia antibiotic cover is usually enough." },
      { upTo: 5, tone: "caution", verdict: "Intermediate risk of MRSA", detail: "Use clinical judgement on MRSA cover." },
      { upTo: Infinity, tone: "elevated", verdict: "High risk of MRSA", detail: "Consider extended cover that includes MRSA." },
    ],
    guide: {
      use: "Use it in adults admitted with pneumonia to judge whether to add MRSA cover.",
      method: ["Add the points. Hospital stay and ICU admission score 2 each, the other six items 1 each.", "0 to 1 low, 2 to 5 intermediate, 6 to 10 high."],
      cautions: [
        "For patients admitted because of pneumonia. Not for pneumonia that starts in hospital.",
        "Check local MRSA rates and culture results.",
        "MRSA drug choices include vancomycin and linezolid, to be chosen by local guidance.",
      ],
    },
    references: [
      { text: "Shorr AF, Myers DE, Huang DB, Nathanson BH, Emons MF, Kollef MH. A risk score for identifying methicillin-resistant Staphylococcus aureus in patients presenting to the hospital with pneumonia. BMC Infect Dis. 2013;13:268.", url: "https://bmcinfectdis.biomedcentral.com/articles/10.1186/1471-2334-13-268" },
      { text: "Minejima E, Lou M, Nieberg P, Wong-Beringer A. Patients presenting to the hospital with MRSA pneumonia. BMC Infect Dis. 2014;14:252.", url: "https://pubmed.ncbi.nlm.nih.gov/24885158/" },
    ],
  },
  {
    slug: "smart-cop-score",
    name: "SMART-COP Score for Pneumonia Severity",
    description: "Predicts the need for intensive respiratory or vasopressor support in adults with community-acquired pneumonia.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "microbiology"],
    keywords: ["smart-cop", "pneumonia", "irvs", "icu", "vasopressor", "community-acquired pneumonia"],
    kind: "score",
    fields: [
      pick("age", "Age", [["50 or under", 0], ["Over 50", 1]]),
      yes("cxr", "Infiltrates in more than one lobe", 1, { when: smartAnswered }),
      yes("albumin", "Albumin below 3.5 g/dL (35 g/L)", 1, { when: smartAnswered }),
      yes("rr25", "Respiratory rate 25 or more per min", 1, { when: (v) => v.age === 0 }),
      yes("rr30", "Respiratory rate 30 or more per min", 1, { when: (v) => v.age === 1 }),
      yes("hr", "Heart rate 125 or more per min", 1, { when: smartAnswered }),
      yes("confusion", "New confusion", 1, { when: smartAnswered }),
      yes("oxygen60", "PaO₂ below 60 mmHg, SaO₂ 90% or less, or PaO₂/FiO₂ below 250", 2, { when: (v) => v.age === 1 }),
      yes("oxygen70", "PaO₂ below 70 mmHg, SaO₂ 93% or less, or PaO₂/FiO₂ below 333", 2, { when: (v) => v.age === 0 }),
      yes("ph", "Arterial pH below 7.35", 2, { when: smartAnswered }),
      yes("sbp", "Systolic blood pressure below 90 mmHg", 2, { when: smartAnswered }),
    ],
    compute: (values) => {
      const score = sum(values, SMART_COP_IDS);
      const bands: Band[] = [
        { upTo: 2, tone: "ok", verdict: "Low risk", detail: "Little chance of needing intensive respiratory or vasopressor support." },
        { upTo: 4, tone: "caution", verdict: "Moderate risk", detail: "About 1 in 8 needed intensive respiratory or vasopressor support." },
        { upTo: 6, tone: "elevated", verdict: "High risk", detail: "About 1 in 3 needed such support. Consider ICU admission." },
        { upTo: Infinity, tone: "alarm", verdict: "Very high risk", detail: "About 2 in 3 needed such support. Consider ICU admission." },
      ];
      return banded(score, bands);
    },
    guide: {
      use: "Use it for adults with pneumonia confirmed by examination and x-ray, to spot those who may need ICU-level support.",
      method: [
        "Systolic pressure under 90, low oxygen and pH under 7.35 score 2 each. The other five items score 1 each.",
        "The respiratory rate and oxygen cut-offs depend on age: rate 25 and PaO₂ 70 at age 50 or under, rate 30 and PaO₂ 60 over 50.",
        "0 to 2 low, 3 to 4 moderate, 5 to 6 high, 7 or more very high.",
      ],
      cautions: [
        "Predicts the need for support, not mortality.",
        "Not for severely immunosuppressed patients.",
        "Frailty, goals of care and other illnesses can change the decision on ICU care.",
      ],
    },
    references: [
      { text: "Charles PG, Wolfe R, Whitby M, et al. SMART-COP: a tool for predicting the need for intensive respiratory or vasopressor support in community-acquired pneumonia. Clin Infect Dis. 2008;47(3):375-384.", url: "https://pubmed.ncbi.nlm.nih.gov/18558884/" },
      { text: "Marti C, Garin N, Grosgurin O, et al. Prediction of severe community-acquired pneumonia: a systematic review and meta-analysis. Crit Care. 2012;16(4):R141.", url: "https://pubmed.ncbi.nlm.nih.gov/22839689/" },
    ],
  },
];

export default calcs;
