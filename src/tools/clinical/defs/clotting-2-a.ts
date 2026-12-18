/** Clotting and bleeding risk scores, part a: hospital, cancer and catheter thrombosis, AF bleeding, PE rule-out and severity. */
import { banded, num, pick, sum, yes } from "../kit";
import type { Band, Calc } from "../types";

const ORBIT_IDS = ["hemo1", "hemo2", "age", "history", "gfr", "treatment"] as const;
const PESI_FLAG_IDS = ["sex", "cancer", "heart_failure", "chronic_lung_disease", "heart_rate_110", "systolic_blood_pressure_100", "respiratory_rate_30", "temperature_36", "altered_mental_status", "o2_saturation_90"] as const;

const ORBIT_BANDS: Band[] = [
  { upTo: 2, tone: "ok", verdict: "Low bleeding risk", detail: "About 2.4 major bleeds per 100 patient-years." },
  { upTo: 3, tone: "elevated", verdict: "Medium bleeding risk", detail: "About 4.7 major bleeds per 100 patient-years." },
  { upTo: Infinity, tone: "alarm", verdict: "High bleeding risk", detail: "About 8.1 major bleeds per 100 patient-years." },
];

const PESI_BANDS: Band[] = [
  { upTo: 65, tone: "ok", verdict: "Class I, very low risk", detail: "30-day mortality in the derivation cohort was about 0 to 1.6%. Outpatient care may be possible if other conditions allow." },
  { upTo: 85, tone: "ok", verdict: "Class II, low risk", detail: "30-day mortality about 1.7 to 3.5%. Outpatient care may be possible if other conditions allow." },
  { upTo: 105, tone: "caution", verdict: "Class III, intermediate risk", detail: "30-day mortality about 3.2 to 7.1%. Admission is usual." },
  { upTo: 125, tone: "elevated", verdict: "Class IV, high risk", detail: "30-day mortality about 4.0 to 11.4%. Consider a higher level of monitoring." },
  { upTo: Infinity, tone: "alarm", verdict: "Class V, very high risk", detail: "30-day mortality about 10.0 to 24.5%. Consider intensive monitoring." },
];

const calcs: Calc[] = [
  {
    slug: "improve-bleeding-risk-score",
    name: "IMPROVE Bleeding Risk Score (medical inpatients)",
    description: "Estimates whether an acutely ill hospital patient has a raised chance of major bleeding in the first 14 days of the stay.",
    category: "hematology",
    alsoIn: ["medicine", "critical-care", "pharmacology"],
    keywords: ["improve", "bleeding risk", "thromboprophylaxis", "inpatient", "hospital admission", "haemorrhage"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 40 years", 0], ["40 to 84 years", 1.5], ["85 years or more", 3.5]]),
      pick("gender", "Sex", [["Female", 0], ["Male", 1]]),
      pick("gfr", "Kidney function (GFR, mL/min/1.73 m²)", [["60 or more", 0], ["30 to 59", 1], ["Below 30", 2.5]], { initial: 0 }),
      yes("cancer", "Active cancer", 2, { hint: "Evidence of malignancy in the last 6 months" }),
      yes("rd", "Rheumatic disease", 2),
      yes("cvc", "Central venous catheter in place", 2),
      yes("icu", "In intensive or coronary care", 2.5),
      yes("inr", "Liver failure with INR above 1.5", 2.5),
      pick("platelet", "Platelet count", [["50 × 10⁹/L or more", 0], ["Below 50 × 10⁹/L", 4]], { initial: 0 }),
      yes("bleeding", "Bleeding in the 3 months before admission", 4),
      yes("ulcer", "Active stomach or duodenal ulcer", 4.5),
    ],
    bands: [
      { upTo: 6.5, tone: "ok", verdict: "No added bleeding risk", detail: "Pharmacological prophylaxis can go ahead if the clot risk calls for it, with routine monitoring." },
      { upTo: Infinity, tone: "elevated", verdict: "Raised bleeding risk", detail: "Avoid anticoagulant prophylaxis where possible and use mechanical measures. If a drug is still needed, correct what can be corrected and watch closely." },
    ],
    guide: {
      use: "Use it on admission, or before starting prophylaxis, to see whether bleeding risk speaks against an anticoagulant.",
      method: ["Add the points of each answer.", "A total of 7 or more marks a raised risk of major or clinically relevant bleeding."],
      cautions: [
        "Built for acutely ill medical patients. It does not cover surgical patients.",
        "Reassess when the patient's condition changes, because several items can change in hours.",
        "Age is split at 40 and 85 in the model, so stay with those groups.",
      ],
    },
    references: [
      { text: "Decousus H, Tapson VF, Bergmann JF, et al. Chest. 2011;139(1):69-79.", url: "https://pubmed.ncbi.nlm.nih.gov/20453069/" },
      { text: "Rosenberg DJ, Press A, Fishbein J, et al. Thromb Haemost. 2016;116(3):530-536.", url: "https://pubmed.ncbi.nlm.nih.gov/27307054/" },
    ],
  },
  {
    slug: "improve-vte-risk-score",
    name: "IMPROVE VTE Risk Score (medical inpatients)",
    description: "Gives the 3-month chance of venous thromboembolism for an acutely ill hospital patient, to guide thromboprophylaxis.",
    category: "hematology",
    alsoIn: ["medicine", "pulmonology", "critical-care", "cardiology"],
    keywords: ["improve", "vte", "venous thromboembolism", "thromboprophylaxis", "inpatient", "dvt"],
    kind: "score",
    fields: [
      yes("vte", "Earlier venous thromboembolism", 3),
      yes("thrombophilia", "Known thrombophilia", 2),
      yes("paralysis", "Paralysis of a leg at present", 2),
      yes("cancer", "Current cancer", 2),
      yes("immobilized", "Immobile for 7 days or more", 1, { hint: "Counting the time just before and during the admission" }),
      yes("icu", "Stay in intensive or coronary care", 1),
      yes("age", "Older than 60 years", 1),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "About 0.4% develop VTE within 3 months." },
      { upTo: 1, tone: "ok", verdict: "Low risk", detail: "About 0.6% develop VTE within 3 months." },
      { upTo: 2, tone: "caution", verdict: "Raised risk", detail: "About 1.0% within 3 months. A score of 2 or more is a common trigger to consider prophylaxis, after weighing bleeding risk." },
      { upTo: 3, tone: "caution", verdict: "Raised risk", detail: "About 1.7% within 3 months. Consider prophylaxis after weighing bleeding risk." },
      { upTo: 4, tone: "elevated", verdict: "Moderate to high risk", detail: "About 2.9% within 3 months. Prophylaxis is usually advised unless bleeding risk forbids it." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "About 7.2% within 3 months for scores 5 to 10, and higher beyond. Prophylaxis is usually advised unless bleeding risk forbids it." },
    ],
    guide: {
      use: "Use it to decide on thromboprophylaxis for an acutely ill medical patient who will stay in hospital.",
      method: ["Add the points of each factor present, from 0 to 12.", "Read the 3-month VTE risk from the table of bands."],
      cautions: [
        "It applies to hospital inpatients with acute medical illness, not to outpatients.",
        "Its ability to separate patients has been uneven in later studies, so use judgement as well.",
        "Weigh the result against bleeding risk, for example with the IMPROVE bleeding score.",
      ],
    },
    references: [
      { text: "Spyropoulos AC, Anderson FA Jr, FitzGerald G, et al. Chest. 2011;140(3):706-714.", url: "https://pubmed.ncbi.nlm.nih.gov/21436241/" },
      { text: "Mahan CE, Liu Y, Turpie AG, et al. Thromb Haemost. 2014;112(4):692-699.", url: "https://pubmed.ncbi.nlm.nih.gov/24990708/" },
    ],
  },
  {
    slug: "improve-dd-vte-risk-score",
    name: "IMPROVE-DD VTE Risk Score (with D-dimer)",
    description: "Venous thromboembolism risk in a hospital medical patient, using the IMPROVE factors plus a raised D-dimer.",
    category: "hematology",
    alsoIn: ["medicine", "pulmonology", "critical-care", "cardiology"],
    keywords: ["improve-dd", "improvedd", "vte", "d-dimer", "thromboprophylaxis", "inpatient"],
    kind: "score",
    fields: [
      yes("vte", "Earlier venous thromboembolism", 3),
      yes("thrombophilia", "Known thrombophilia", 2),
      yes("paralysis", "Paralysis of a leg at present", 2),
      yes("cancer", "Current cancer", 2),
      yes("immobilized", "Immobile for 7 days or more", 1, { hint: "Counting the time just before and during the admission" }),
      yes("icu", "Stay in intensive or coronary care", 1),
      yes("age", "Older than 60 years", 1),
      yes("ddimer", "D-dimer at least twice the upper limit of normal", 2),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "VTE risk about 0.4% at 42 days and 0.5% at 77 days." },
      { upTo: 1, tone: "ok", verdict: "Low risk", detail: "VTE risk about 0.6% at 42 days and 0.7% at 77 days." },
      { upTo: 2, tone: "caution", verdict: "Raised risk", detail: "VTE risk about 0.8% at 42 days and 1.0% at 77 days. A score of 2 or more is a common trigger to consider prophylaxis." },
      { upTo: 3, tone: "caution", verdict: "Raised risk", detail: "VTE risk about 1.2% at 42 days and 1.4% at 77 days." },
      { upTo: 4, tone: "elevated", verdict: "Higher risk", detail: "VTE risk about 1.6% at 42 days and 1.9% at 77 days." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "VTE risk about 2.2% at 42 days and 2.7% at 77 days for scores of 5 or more." },
    ],
    guide: {
      use: "Use it in place of the plain IMPROVE score when a D-dimer is available at admission.",
      method: ["Add the points of each factor present, from 0 to 14.", "A D-dimer of at least twice the upper limit of normal adds 2 points."],
      cautions: [
        "Outside validation has mostly been in patients with COVID-19, so it may not transfer to all medical inpatients.",
        "Gains over the plain IMPROVE score have been inconsistent.",
        "Not for outpatients. Weigh bleeding risk before starting a drug.",
      ],
    },
    references: [
      { text: "Gibson CM, Spyropoulos AC, Cohen AT, et al. TH Open. 2017;1(1):e56-e65.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6524839/" },
      { text: "Goldin M, Lin SK, Kohn N, et al. J Thromb Thrombolysis. 2021;52(4).", url: "https://pubmed.ncbi.nlm.nih.gov/34146235/" },
    ],
  },
  {
    slug: "khorana-score",
    name: "Khorana Score for cancer-associated VTE",
    description: "Sorts adults about to start chemotherapy into low, intermediate and high risk of venous thromboembolism.",
    category: "oncology",
    alsoIn: ["hematology", "medicine", "pharmacology"],
    keywords: ["khorana", "cancer", "chemotherapy", "vte", "thromboprophylaxis", "thrombosis"],
    kind: "score",
    fields: [
      pick("ca", "Cancer site", [
        ["Stomach", 2],
        ["Pancreas", 2],
        ["Lung", 1],
        ["Lymphoma", 1],
        ["Gynaecological", 1],
        ["Bladder", 1],
        ["Testicular", 1],
        ["Any other site", 0],
      ]),
      yes("plt", "Platelets 350 × 10⁹/L or more before chemotherapy", 1),
      yes("hb", "Haemoglobin below 10 g/dL, or taking red cell growth factors", 1),
      yes("leuk", "White cell count above 11 × 10⁹/L before chemotherapy", 1),
      yes("bmi", "BMI 35 kg/m² or more", 1),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "VTE in about 0.3 to 0.8% over the first 2.5 months." },
      { upTo: 2, tone: "caution", verdict: "Intermediate risk", detail: "VTE in about 1.8 to 2.0% over the first 2.5 months. At 2 points, prophylaxis may be weighed against bleeding and drug interactions." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "VTE in about 6.7 to 7.1% over the first 2.5 months. Prophylaxis is worth discussing if bleeding risk allows." },
    ],
    guide: {
      use: "Use it for outpatients with a solid tumour or lymphoma before a new course of chemotherapy, to decide whether to discuss prophylaxis.",
      method: ["Add 2 points for stomach or pancreas, or 1 for lung, lymphoma, gynaecological, bladder or testicular cancer.", "Add 1 point for each of: platelets, haemoglobin or growth factor, white cells, BMI.", "0 is low, 1 to 2 intermediate, 3 or more high."],
      cautions: [
        "Not validated for acute leukaemia, brain tumours, myeloma or kidney cancer.",
        "It predicts future clots. It does not diagnose a clot that is already there.",
        "Hospitalised or frail patients can have a higher risk than the score shows.",
      ],
    },
    references: [
      { text: "Khorana AA, Kuderer NM, Culakova E, Lyman GH, Francis CW. Blood. 2008;111(10):4902-4907.", url: "https://www.bloodjournal.org/content/111/10/4902" },
      { text: "Key NS, Khorana AA, Kuderer NM, et al. J Clin Oncol. 2020;38(5):496-520." },
    ],
  },
  {
    slug: "michigan-picc-risk-score",
    name: "Michigan Risk Score for PICC-related thrombosis",
    description: "Estimates the chance of arm vein thrombosis for a medical inpatient who is about to receive a PICC line.",
    category: "hematology",
    alsoIn: ["medicine", "critical-care", "surgery"],
    keywords: ["picc", "central catheter", "upper extremity dvt", "catheter thrombosis", "michigan score"],
    kind: "score",
    fields: [
      yes("cvc", "Another central venous catheter present", 1, { hint: "At the time the PICC is placed" }),
      yes("wbc", "White cell count above 12 × 10⁹/L", 1, { hint: "At the time the PICC is placed" }),
      pick("num_pic", "Number of lumens in the PICC", [["1", 0], ["2", 1], ["3 or 4", 2]], { initial: 0 }),
      pick("vte_hx", "Earlier VTE", [["Never", 0], ["Yes, more than 30 days ago", 2], ["Yes, within 30 days", 3]], { initial: 0 }),
      yes("ca", "Active cancer", 3, { hint: "On chemotherapy, or admitted because of cancer" }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Class I", detail: "About 0.9% risk of VTE. Low, but not zero." },
      { upTo: 2, tone: "caution", verdict: "Class II", detail: "About 1.6% risk of VTE, roughly twice that of class I." },
      { upTo: 4, tone: "elevated", verdict: "Class III", detail: "About 2.7% risk of VTE, roughly three times that of class I." },
      { upTo: Infinity, tone: "alarm", verdict: "Class IV", detail: "About 4.7% risk of VTE, roughly eight times that of class I. Weigh whether a PICC is the right device." },
    ],
    guide: {
      use: "Use it before placing a PICC in an adult on a medical service, to weigh the line against the clot risk.",
      method: ["Add the points of each answer.", "0 is class I, 1 to 2 class II, 3 to 4 class III, 5 or more class IV."],
      cautions: [
        "Built on medical ward and critical care patients. Not validated in surgical or paediatric patients, or in pregnancy.",
        "Outside validation has been limited.",
        "Triple-lumen lines and recent VTE were the strongest predictors.",
      ],
    },
    references: [
      { text: "Chopra V, Kaatz S, Conlon A, et al. J Thromb Haemost. 2017;15(10):1951-1962.", url: "https://pubmed.ncbi.nlm.nih.gov/28796444/" },
      { text: "Kang J, Sun W, Li H, Ma EL, Chen W. J Vasc Access. 2022;23(5):764-769.", url: "https://pubmed.ncbi.nlm.nih.gov/33860712/" },
    ],
  },
  {
    slug: "orbit-bleeding-score",
    name: "ORBIT Bleeding Risk Score (atrial fibrillation)",
    description: "Estimates major bleeding risk on anticoagulation for an adult with atrial fibrillation.",
    category: "cardiology",
    alsoIn: ["hematology", "pharmacology", "medicine"],
    keywords: ["orbit", "atrial fibrillation", "bleeding risk", "anticoagulation", "has-bled", "doac"],
    kind: "score",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      yes("hemo1", "Anaemia in a man", 2, { hint: "Haemoglobin below 13 g/dL or haematocrit below 40%, or a history of anaemia", initial: undefined, when: (v) => v.sex === 0 }),
      yes("hemo2", "Anaemia in a woman", 2, { hint: "Haemoglobin below 12 g/dL or haematocrit below 36%, or a history of anaemia", initial: undefined, when: (v) => v.sex === 1 }),
      yes("age", "Older than 74 years", 1),
      yes("history", "Earlier bleeding", 2, { hint: "Gastrointestinal bleed, intracranial bleed or haemorrhagic stroke" }),
      yes("gfr", "eGFR below 60 mL/min/1.73 m²", 1),
      yes("treatment", "Taking an antiplatelet drug", 1),
    ],
    compute: (values) => banded(sum(values, ORBIT_IDS), ORBIT_BANDS),
    guide: {
      use: "Use it when anticoagulation for stroke prevention is being considered or reviewed in atrial fibrillation.",
      method: ["Anaemia 2 points, earlier bleeding 2 points.", "Age over 74, eGFR below 60 and antiplatelet use 1 point each.", "0 to 2 low, 3 medium, 4 to 7 high."],
      cautions: [
        "It was derived on warfarin and DOAC users together and does not tell you which drug is safer.",
        "It does not use time in therapeutic range.",
        "A high score calls for fixing what can be fixed, not automatically for stopping treatment.",
      ],
    },
    references: [{ text: "O'Brien EC, Simon DN, Thomas LE, et al. Eur Heart J. 2015;36(46):3258-3264.", url: "https://academic.oup.com/eurheartj/article/36/46/3258/2398371" }],
  },
  {
    slug: "padua-score",
    name: "Padua Prediction Score for VTE risk",
    description: "Separates medical inpatients at high risk of venous thromboembolism from those at low risk, to guide prophylaxis.",
    category: "hematology",
    alsoIn: ["medicine", "critical-care", "pharmacology"],
    keywords: ["padua", "vte", "thromboprophylaxis", "medical inpatient", "dvt"],
    kind: "score",
    fields: [
      yes("ca", "Active cancer", 3),
      yes("pvte", "Earlier VTE", 3, { hint: "Not counting superficial vein thrombosis" }),
      yes("mobile", "Reduced mobility", 3),
      yes("thromcon", "Known thrombophilia", 3),
      yes("ts", "Trauma or surgery in the last month", 2),
      yes("age", "Age 70 or more", 1),
      yes("hf", "Heart or respiratory failure", 1),
      yes("miis", "Acute heart attack or ischaemic stroke", 1),
      yes("inf", "Acute infection or rheumatological disorder", 1),
      yes("bmi", "BMI 30 kg/m² or more", 1),
      yes("hormones", "Ongoing hormone treatment", 1),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Low risk of VTE", detail: "Drug prophylaxis is not routinely needed. Consider mechanical measures case by case." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of VTE", detail: "In the original cohort about 11% of such patients without prophylaxis had a VTE, against 0.3% of low-risk patients. Prophylaxis is advised if no contraindication exists. Use mechanical methods if bleeding risk is high." },
    ],
    guide: {
      use: "Use it for adults admitted with a non-surgical illness to decide whether to give thromboprophylaxis.",
      method: ["Add the points of each factor present.", "4 or more is high risk. Below 4 is low risk."],
      cautions: [
        "Later studies found it predicts little beyond age and cancer in some groups.",
        "Patients with a contraindication to prophylaxis were left out of the derivation study.",
        "Check bleeding risk and kidney function before prescribing a drug.",
      ],
    },
    references: [
      { text: "Barbar S, Noventa F, Rossetto V, et al. J Thromb Haemost. 2010;8(11):2450-2457.", url: "https://pubmed.ncbi.nlm.nih.gov/20738765/" },
      { text: "Kahn SR, Lim W, Dunn AS, et al. Chest. 2012;141(2 Suppl):e195S-e226S.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3278052/" },
    ],
  },
  {
    slug: "perc-rule",
    name: "PERC Rule for pulmonary embolism",
    description: "Lets a clinician stop work-up for pulmonary embolism when pre-test probability is low and none of 8 findings is present.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "cardiology"],
    keywords: ["perc", "pulmonary embolism", "rule out", "pe", "emergency", "low pretest probability"],
    kind: "criteria",
    fields: [
      yes("age", "Age 50 or more", 1, { initial: undefined }),
      yes("hr", "Heart rate 100 or more", 1, { initial: undefined }),
      yes("o2", "Oxygen saturation below 95% on room air", 1, { initial: undefined }),
      yes("leg_swelling", "Swelling of one leg", 1, { initial: undefined }),
      yes("hemoptysis", "Coughing up blood", 1, { initial: undefined }),
      yes("trauma", "Surgery or trauma in the last 4 weeks needing general anaesthesia", 1, { initial: undefined }),
      yes("dvt_pe_history", "Earlier DVT or PE", 1, { initial: undefined }),
      yes("estrogen", "Taking oestrogen", 1, { initial: undefined, hint: "Contraceptive pill, hormone replacement or other oestrogen, in men or women" }),
    ],
    compute: (values) => {
      const present = sum(values);
      return present === 0
        ? { value: "Rule met", tone: "ok", verdict: "PE is ruled out if the clinician judged the chance below 15%", detail: "No further testing for PE is needed in that case." }
        : { value: "Rule not met", tone: "caution", verdict: `${present} finding${present === 1 ? "" : "s"} present: PE is not ruled out by this rule`, detail: "This does not mean PE is present. Consider a D-dimer, or imaging if the chance is higher." };
    },
    guide: {
      use: "Use it only when the clinician already judges the chance of pulmonary embolism to be below 15%.",
      method: ["Answer all 8 questions.", "If every finding is absent, the rule is met and PE is ruled out in a low-risk patient.", "Any finding present means the rule cannot rule PE out."],
      cautions: [
        "It is a rule-out tool. It does not grade risk.",
        "Not validated in pregnancy or in children, and it works poorly where PE is common.",
        "Be careful with pleuritic chest pain, signs of right heart strain, and beta-blockers that hide a fast pulse.",
      ],
    },
    references: [
      { text: "Kline JA, Mitchell AM, Kabrhel C, Richman PB, Courtney DM. J Thromb Haemost. 2004;2(8):1247-1255.", url: "https://pubmed.ncbi.nlm.nih.gov/15304025/" },
      { text: "Kline JA, Courtney DM, Kabrhel C, et al. J Thromb Haemost. 2008;6(5):772-780.", url: "https://pubmed.ncbi.nlm.nih.gov/18318689/" },
    ],
  },
  {
    slug: "pesi-score",
    name: "Pulmonary Embolism Severity Index (PESI)",
    description: "Grades the 30-day death risk of an adult with confirmed pulmonary embolism, and helps pick patients for outpatient care.",
    category: "pulmonology",
    alsoIn: ["cardiology", "critical-care", "hematology", "medicine"],
    keywords: ["pesi", "pulmonary embolism", "severity", "prognosis", "outpatient", "mortality"],
    kind: "score",
    fields: [
      num("age", "Age", "years", 18, 120, { hint: "Each year of age counts as one point" }),
      pick("sex", "Sex", [["Female", 0], ["Male", 10]]),
      yes("cancer", "History of cancer", 30),
      yes("heart_failure", "History of heart failure", 10),
      yes("chronic_lung_disease", "History of chronic lung disease", 10),
      yes("heart_rate_110", "Heart rate 110 or more", 20),
      yes("systolic_blood_pressure_100", "Systolic pressure below 100 mmHg", 30),
      yes("respiratory_rate_30", "Breathing rate 30 or more per minute", 20),
      yes("temperature_36", "Temperature below 36 °C", 20),
      yes("altered_mental_status", "Altered mental state", 60, { hint: "Disorientation, drowsiness, stupor or coma" }),
      yes("o2_saturation_90", "Oxygen saturation below 90%", 20),
    ],
    compute: ({ age, ...rest }) => {
      const total = Math.floor(age) + sum(rest, PESI_FLAG_IDS);
      return banded(total, PESI_BANDS);
    },
    guide: {
      use: "Use it after PE is confirmed, to judge the risk of death within 30 days and whether outpatient care is reasonable.",
      method: ["Points equal the age in whole years.", "Add 10 for male sex, 30 for cancer, 10 for heart failure, 10 for chronic lung disease.", "Add 20 for pulse 110 or more, 30 for systolic pressure below 100, 20 for rate 30 or more, 20 for temperature below 36 °C, 60 for altered mental state, 20 for saturation below 90%.", "Class I is 65 or less, II is 66 to 85, III is 86 to 105, IV is 106 to 125, V is above 125."],
      cautions: [
        "It leaves out lab results and imaging of the right ventricle.",
        "Class I and II patients still need social and practical checks before home treatment.",
        "Use it with current PE guidelines, not alone.",
      ],
    },
    references: [
      { text: "Aujesky D, Obrosky DS, Stone RA, et al. Am J Respir Crit Care Med. 2005;172(8):1041-1046.", url: "https://pubmed.ncbi.nlm.nih.gov/16020800/" },
      { text: "Donzé J, Le Gal G, Fine MJ, et al. Thromb Haemost. 2008;100(5):943-948.", url: "https://pubmed.ncbi.nlm.nih.gov/18989542/" },
    ],
  },
  {
    slug: "simplified-pesi",
    name: "Simplified PESI (sPESI)",
    description: "Splits adults with confirmed pulmonary embolism into low and high 30-day mortality risk using six yes or no items.",
    category: "pulmonology",
    alsoIn: ["cardiology", "critical-care", "hematology", "medicine"],
    keywords: ["spesi", "simplified pesi", "pulmonary embolism", "prognosis", "outpatient", "mortality"],
    kind: "score",
    fields: [
      yes("age_80", "Older than 80 years", 1),
      yes("cancer", "History of cancer", 1),
      yes("cardiopulmonary_disease", "Chronic heart or lung disease", 1),
      yes("heart_rate_110", "Heart rate 110 or more", 1),
      yes("systolic_blood_pressure_100", "Systolic pressure below 100 mmHg", 1),
      yes("o2_saturation_90", "Oxygen saturation below 90%", 1),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "About 1.1% died within 30 days, and 1.5% had a recurrence or non-fatal bleed. Outpatient treatment may be considered if home care is safe." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "About 8.9% died within 30 days. Inpatient management is usual." },
    ],
    guide: {
      use: "Use it at diagnosis of PE in an adult who is stable, to judge whether home treatment is an option.",
      method: ["Score 1 point for each item present, from 0 to 6.", "0 is low risk. 1 or more is high risk."],
      cautions: [
        "Only a score of 0 counts as low risk, so it flags more patients as high risk than the full PESI.",
        "Does not cover bleeding risk, severe hypoxia or need for ventilation.",
        "Home care also needs reliable drug supply, follow-up and social support.",
      ],
    },
    references: [
      { text: "Jiménez D, Aujesky D, Moores L, et al. Arch Intern Med. 2010;170(15):1383-1389.", url: "https://pubmed.ncbi.nlm.nih.gov/20696966/" },
      { text: "Venetz C, Jiménez D, Méan M, Aujesky D. Thromb Haemost. 2011;106(3):423-428.", url: "https://pubmed.ncbi.nlm.nih.gov/21713328/" },
    ],
  },
];

export default calcs;
