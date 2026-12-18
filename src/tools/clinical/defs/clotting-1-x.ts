import { banded, heading, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc } from "../types";

const CAPRINI_BANDS: Band[] = [
  { upTo: 0, tone: "ok", verdict: "Lowest risk", detail: "Minimal VTE risk. Early and frequent walking is enough, or mechanical prophylaxis at the surgical team's discretion, during the hospital stay." },
  { upTo: 2, tone: "ok", verdict: "Low risk", detail: "Minimal VTE risk. Pneumatic compression, with or without graduated stockings, during the hospital stay." },
  { upTo: 4, tone: "caution", verdict: "Moderate risk, VTE about 0.7%", detail: "Pneumatic compression, with or without graduated stockings, during the hospital stay." },
  { upTo: 6, tone: "elevated", verdict: "High risk, VTE about 1.8%", detail: "Pneumatic compression, and consider low-dose heparin or low molecular weight heparin for 7 to 10 days in total. Drug prophylaxis at this level is a judgement call." },
  { upTo: 8, tone: "elevated", verdict: "High risk, VTE about 4.0%", detail: "Pneumatic compression plus low-dose heparin or low molecular weight heparin for 7 to 10 days in total." },
  { upTo: Infinity, tone: "alarm", verdict: "Highest risk, VTE about 10.7%", detail: "Pneumatic compression plus low-dose heparin or low molecular weight heparin, for 30 days in total." },
];

// Mortality model uses a different baseline and different terms from the stroke and bleeding models.
const GARFIELD_HORIZONS = ["6 months", "1 year", "2 years"] as const;
const GARFIELD_BASELINE_SURVIVAL = {
  mortality: [0.9879, 0.9791, 0.9625],
  stroke: [0.9956, 0.9925, 0.9876],
  bleeding: [0.9969, 0.9947, 0.9917],
} as const;

const GARFIELD_NOAC = 1;
const GARFIELD_VKA = 2;

/** Risk in percent at each horizon: 1 - baseline survival ^ exp(x). */
function garfieldRisks(baseline: readonly number[], linear: number): number[] {
  return baseline.map((survival) => (1 - survival ** Math.exp(linear)) * 100);
}

const GBS_BUN_STEPS: readonly (readonly [minimum: number, points: number])[] = [[70, 6], [28, 4], [22.4, 3], [18.2, 2], [0, 0]];

function gbsHaemoglobinPoints(haemoglobin: number, female: boolean): number {
  if (haemoglobin < 10) return 6;
  if (female) return haemoglobin < 12 ? 1 : 0;
  if (haemoglobin < 12) return 3;
  return haemoglobin < 13 ? 1 : 0;
}

function gbsPressurePoints(systolic: number): number {
  if (systolic < 90) return 3;
  if (systolic < 100) return 2;
  return systolic < 110 ? 1 : 0;
}

const calcs: Calc[] = [
  {
    slug: "caprini-vte-score",
    name: "Caprini Score for Venous Thromboembolism (2005)",
    description: "Scores the risk of venous thromboembolism in surgical patients and links each level to a prophylaxis plan.",
    category: "surgery",
    alsoIn: ["hematology", "critical-care", "medicine"],
    keywords: ["caprini", "vte", "dvt", "pulmonary embolism", "thromboprophylaxis", "surgery", "anticoagulation"],
    kind: "score",
    fields: [
      pick("age", "Age", [["40 years or under", 0], ["41 to 60 years", 1], ["61 to 74 years", 2], ["75 years or over", 3]], { initial: 0 }),
      pick("sex", "Sex", [["Male", 0], ["Female", 1]], { hint: "Opens the questions that apply only to women" }),
      pick("type", "Type of surgery", [["None", 0], ["Minor", 1], ["Major, over 45 minutes of anaesthesia (open, laparoscopic or arthroscopic)", 2], ["Elective major hip or knee arthroplasty", 5]], {
        initial: 0,
        hint: "Judged by anaesthesia time. Each repeat operation in the same admission over 45 minutes counts again.",
      }),
      heading("Within the last month"),
      yes("major", "Major surgery"),
      yes("chf", "Heart failure"),
      yes("sepsis", "Sepsis", 1, { hint: "Infection needing intravenous antibiotics" }),
      yes("pneu", "Pneumonia"),
      yes("preg", "Pregnancy or postpartum", 1, { when: (v) => v.sex === 1 }),
      yes("plaster", "Immobilising plaster cast", 2, { hint: "Any device that limits ankle movement" }),
      yes("fx", "Fracture of the hip, pelvis or leg", 5),
      yes("stroke", "Stroke", 5),
      yes("multi", "Multiple trauma", 5),
      yes("acute", "Spinal cord injury with paralysis", 5),
      heading("Veins and clotting"),
      yes("vari", "Varicose veins", 1, { hint: "Visible bulging veins, not spider veins" }),
      yes("curr", "Swollen legs now"),
      yes("cent", "Central venous catheter in place", 2),
      yes("dvt", "Past DVT or PE", 3),
      yes("fam", "Family history of thrombosis", 3),
      yes("factv", "Factor V Leiden", 3),
      yes("pospro", "Prothrombin 20210A mutation", 3),
      yes("serum", "Raised serum homocysteine", 3),
      yes("lupus", "Lupus anticoagulant", 3),
      yes("elev", "Raised anticardiolipin antibody", 3),
      yes("hep", "Heparin-induced thrombocytopenia", 3),
      yes("other", "Other inherited or acquired thrombophilia", 3),
      pick("mobility", "Mobility", [["Normal, out of bed", 0], ["Medical patient on bed rest", 1], ["Confined to bed for over 72 hours", 2]], {
        initial: 0,
        hint: "Bed rest means unable to walk about 10 metres (30 feet) at a time",
      }),
      heading("Other history"),
      yes("hxbowel", "Inflammatory bowel disease", 1, { hint: "Crohn disease or ulcerative colitis, active or not" }),
      yes("bmi", "BMI above 25"),
      yes("acutemi", "Acute myocardial infarction"),
      yes("copd", "COPD"),
      yes("cancer", "Present or past cancer", 2, { hint: "Not basal cell skin cancer" }),
      yes("riskfacts", "Other risk factor"),
      yes("oralconp", "Oral contraceptive or hormone replacement", 1, { when: (v) => v.sex === 1 }),
      yes("hx", "Past stillbirth, 3 or more miscarriages, or premature birth with toxaemia or growth restriction", 1, { when: (v) => v.sex === 1 }),
    ],
    compute: (values) => {
      const result = banded(sum(values, Object.keys(values).filter((id) => id !== "sex")), CAPRINI_BANDS);
      if (!values.hep || Number(result.value) < 5) return result;
      // Heparin-induced thrombocytopenia rules out every heparin, so the stock advice would be harmful.
      return { ...result, detail: `${result.detail} Heparin-induced thrombocytopenia is marked, so do not give unfractionated or low molecular weight heparin. If drug prophylaxis is chosen, use a non-heparin anticoagulant on specialist advice.`, rows: [["Heparin", "Contraindicated (HIT)"]] };
    },
    guide: {
      use: "Use it for patients having surgery who will stay in hospital, to decide between mechanical measures alone and added heparin.",
      method: [
        "Add the points of every item that applies. Sex only decides which questions appear.",
        "0 lowest, 1 to 2 low, 3 to 4 moderate, 5 to 6 and 7 to 8 high, 9 or more highest.",
        "Repeat after a big change such as a new operation, fracture or period of bed rest.",
      ],
      cautions: [
        "Risk figures come from a meta-analysis of patients not given drug prophylaxis. They are group averages.",
        "Bleeding risk must be weighed before any anticoagulant is started. The score does not do that.",
        "Heparin advice does not apply to anyone with heparin-induced thrombocytopenia. The result says so when that item is ticked.",
        "Advice varies by specialty. Follow local guidance for orthopaedic and cancer surgery.",
        "This is the 2005 version. Items added in 2013 (such as BMI above 40 or smoking) are not included.",
      ],
    },
    references: [
      { text: "Caprini JA. Thrombosis risk assessment as a guide to quality patient care. Dis Mon. 2005;51(2-3):70-78.", url: "https://pubmed.ncbi.nlm.nih.gov/15900257/" },
      { text: "Bahl V, Hu HM, Henke PK, et al. A validation study of a retrospective venous thromboembolism risk scoring method. Ann Surg. 2010;251(2):344-350.", url: "https://pubmed.ncbi.nlm.nih.gov/19779324/" },
      { text: "Pannucci CJ, Swistun L, MacDonald JK, et al. Individualized venous thromboembolism risk stratification using the 2005 Caprini score. JAMA Surg. 2017;152(11):e174212." },
      { text: "Gould MK, Garcia DA, Wren SM, et al. Prevention of VTE in nonorthopedic surgical patients. Chest. 2012;141(2 Suppl):e227S-e277S." },
    ],
  },
  {
    slug: "garfield-af-risk",
    name: "GARFIELD-AF Risk Tool",
    description: "Estimates 6-month to 2-year risk of death, stroke and major bleeding in newly diagnosed atrial fibrillation, by anticoagulant choice.",
    category: "cardiology",
    alsoIn: ["hematology", "neurology", "pharmacology", "medicine"],
    keywords: ["garfield-af", "atrial fibrillation", "anticoagulation", "stroke risk", "bleeding risk", "noac", "doac"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      num("age", "Age", "years", 18, 110),
      num("weight", "Weight", "weight", 30, 250),
      yes("hf", "Heart failure"),
      yes("vd", "Vascular disease"),
      yes("stroke", "Previous stroke"),
      yes("bleeding", "Previous bleeding"),
      yes("cod", "Carotid occlusive disease"),
      yes("diabetes", "Diabetes"),
      yes("ckd", "Moderate to severe chronic kidney disease"),
      yes("dementia", "Dementia"),
      yes("smoker", "Current smoker"),
      yes("ap", "Taking an antiplatelet drug"),
      pick("ethnicity", "Ethnicity", [["Caucasian", 0], ["Hispanic or Latino", 1], ["Asian", 2], ["Black, mixed or other", 3]]),
      num("pulse", "Pulse", "bpm", 20, 250),
      num("dbp", "Diastolic blood pressure", "mmHg", 20, 160),
      pick("oac", "Oral anticoagulant to model", [["None", 0], ["Non-vitamin K antagonist (NOAC)", GARFIELD_NOAC], ["Vitamin K antagonist (VKA)", GARFIELD_VKA]]),
    ],
    compute: (v) => {
      const noac = v.oac === GARFIELD_NOAC ? 1 : 0;
      const vka = v.oac === GARFIELD_VKA ? 1 : 0;
      const ageGap = v.age - 65;
      const mortality =
        -0.306202287 * v.sex + 0.693789082 * v.hf + 0.306120964 * v.vd + 0.26585298 * v.stroke + 0.385407386 * v.bleeding +
        0.280133213 * v.diabetes + 0.377903886 * v.ckd + 0.489453313 * v.dementia + 0.345481149 * v.smoker -
        0.414591263 * noac - 0.18593561 * vka + 0.157023564 * (v.ethnicity === 1 ? 1 : 0) - 0.609609055 * (v.ethnicity === 2 ? 1 : 0) +
        0.375675102 * (v.ethnicity === 3 ? 1 : 0) +
        (ageGap <= 0 ? 0.031050027 : 0.064594824) * ageGap -
        0.021535182 * Math.min(v.weight - 75, 0) +
        0.007678035 * Math.min(v.pulse - 120, 0) -
        0.019304333 * Math.min(v.dbp - 80, 0);
      const stroke =
        0.233182644 * v.hf + 0.197919709 * v.vd + 0.800863063 * v.stroke + 0.29883967 * v.bleeding + 0.211995445 * v.diabetes +
        0.349516938 * v.ckd + 0.513221391 * v.dementia + 0.478831506 * v.smoker - 0.572199357 * noac - 0.352373263 * vka +
        0.039138147 * ageGap + 0.01590016 * Math.max(v.dbp - 80, 0);
      const bleeding =
        0.168950627 * v.vd + 0.782237771 * v.bleeding + 0.316245771 * v.cod + 0.498686574 * v.ckd + 0.24232543 * noac +
        0.609713354 * vka + 0.236620846 * v.ap + 0.176898047 * v.diabetes + 0.043476276 * ageGap + 0.004167103 * (v.pulse - 120);
      const risks = {
        "All-cause mortality": garfieldRisks(GARFIELD_BASELINE_SURVIVAL.mortality, mortality),
        "Ischaemic stroke or systemic embolism": garfieldRisks(GARFIELD_BASELINE_SURVIVAL.stroke, stroke),
        "Major bleeding": garfieldRisks(GARFIELD_BASELINE_SURVIVAL.bleeding, bleeding),
      };
      const rows = Object.entries(risks).flatMap(([name, byHorizon]) =>
        byHorizon.map((risk, i): [string, string] => [`${name}, ${GARFIELD_HORIZONS[i]}`, `${round(risk, 1)}%`]),
      );
      return {
        value: round(risks["All-cause mortality"][1], 1),
        unit: "% 1-year all-cause mortality",
        tone: "info",
        verdict: "Estimated risks for this patient with the chosen anticoagulant option",
        detail: "Change the anticoagulant option to compare. Stroke and bleeding figures are in the table.",
        rows,
      };
    },
    guide: {
      use: "Use it in adults with newly diagnosed atrial fibrillation to put numbers on death, stroke and bleeding, with and without anticoagulation.",
      method: [
        "Each outcome has a linear score x built from the answers. Age, weight, pulse and diastolic pressure enter as distance from 65 years, 75 kg, 120 beats/min and 80 mmHg.",
        "Risk = (1 - baseline survival ^ e^x) × 100, with a separate baseline for 6 months, 1 year and 2 years.",
        "The anticoagulant option changes x for each outcome, so the same patient can be compared with none, a NOAC or a VKA.",
      ],
      cautions: [
        "Built from a registry of newly diagnosed atrial fibrillation. It is not for long-standing disease.",
        "Ethnicity changes the mortality estimate only. It is a population effect and may not suit an individual.",
        "Risk estimates are not treatment advice. Combine them with a stroke score such as CHA₂DS₂-VASc and a bleeding review.",
        "Coefficients here follow the published model as given in the source text and could not be re-checked against the paper's full table.",
      ],
    },
    references: [
      { text: "Fox KAA, Lucas JE, Pieper KS, et al. Improved risk stratification of patients with atrial fibrillation: an integrated GARFIELD-AF tool for the prediction of mortality, stroke and bleed. BMJ Open. 2017;7(12):e017157.", url: "https://pubmed.ncbi.nlm.nih.gov/29273652/" },
      { text: "Fox KAA, Virdone S, Pieper KS, et al. GARFIELD-AF risk score for mortality, stroke, and bleeding within 2 years in patients with atrial fibrillation. Eur Heart J Qual Care Clin Outcomes. 2022;8(2):214-227.", url: "https://pubmed.ncbi.nlm.nih.gov/33892489/" },
    ],
  },
  {
    slug: "glasgow-blatchford-score",
    name: "Glasgow-Blatchford Bleeding Score (GBS)",
    description: "Finds patients with upper GI bleeding at such low risk that they may be managed as outpatients, and ranks the rest.",
    category: "gastroenterology",
    alsoIn: ["medicine", "critical-care", "surgery"],
    keywords: ["gbs", "glasgow blatchford", "upper gi bleed", "gastrointestinal haemorrhage", "melena", "endoscopy"],
    kind: "score",
    fields: [
      num("hemoglobin", "Haemoglobin", "haemoglobin", 3, 20),
      num("bun", "Blood urea nitrogen (BUN)", "bun", 1, 200, { hint: "Blood urea in mmol/L can be entered by switching the unit" }),
      num("systolic_bp", "First systolic blood pressure", "mmHg", 40, 260),
      pick("sex", "Sex", [["Female", 1], ["Male", 0]]),
      yes("heart_rate_100", "Pulse 100 or more"),
      yes("melena", "Black tarry stool (melaena)"),
      yes("syncope", "Faint or collapse with the bleed", 2),
      yes("hepatic_disease", "History of liver disease", 2),
      yes("heart_failure", "Heart failure now", 2),
    ],
    compute: ({ hemoglobin, bun, systolic_bp, sex, heart_rate_100, melena, syncope, hepatic_disease, heart_failure }) => {
      const urea = (GBS_BUN_STEPS.find(([minimum]) => bun >= minimum) ?? GBS_BUN_STEPS[GBS_BUN_STEPS.length - 1])[1];
      const score =
        urea + gbsHaemoglobinPoints(hemoglobin, sex === 1) + gbsPressurePoints(systolic_bp) + heart_rate_100 + melena + syncope + hepatic_disease + heart_failure;
      return score === 0
        ? { value: score, unit: "points", tone: "ok", verdict: "Low risk", detail: "Only about 0.5% need treatment or have complications, so outpatient management may be possible. Some guidelines accept a score of 1 as well." }
        : { value: score, unit: "points", tone: score >= 7 ? "alarm" : "elevated", verdict: "Not low risk", detail: "Higher scores mean a greater need for transfusion, endoscopy or surgery. Admission is not automatic, and the range is 0 to 23." };
    },
    guide: {
      use: "Use it for adults with suspected upper gastrointestinal bleeding, after resuscitation, to decide who needs admission and endoscopy.",
      method: [
        "Urea: BUN 18.2 to 22.3 mg/dL scores 2, 22.4 to 27.9 scores 3, 28 to 69.9 scores 4, 70 or more scores 6.",
        "Haemoglobin: men 12 to 12.9 scores 1, 10 to 11.9 scores 3, under 10 scores 6. Women 10 to 11.9 scores 1, under 10 scores 6.",
        "Systolic pressure: 100 to 109 scores 1, 90 to 99 scores 2, under 90 scores 3.",
        "Pulse 100 or more 1, melaena 1, syncope 2, liver disease 2, heart failure 2.",
      ],
      cautions: [
        "Not for children or for suspected small bowel or lower GI bleeding.",
        "Resuscitate first. Use judgement on what counts as heart or liver failure: mild fatty liver or mild diastolic dysfunction does not.",
        "Haemoglobin of exactly 13 g/dL in men and 12 g/dL in women scores 0, as in the original paper.",
      ],
    },
    references: [
      { text: "Blatchford O, Murray WR, Blatchford M. A risk score to predict need for treatment for upper-gastrointestinal haemorrhage. Lancet. 2000;356(9238):1318-1321." },
      { text: "Chen IC, Hung MS, Chiu TF, et al. Risk scoring systems to predict need for clinical intervention for patients with nonvariceal upper gastrointestinal tract bleeding. Am J Emerg Med. 2007;25(7):774-779.", url: "https://pubmed.ncbi.nlm.nih.gov/17870480/" },
      { text: "Laine L, Jensen DM. Management of patients with ulcer bleeding. Am J Gastroenterol. 2012;107(3):345-360.", url: "https://pubmed.ncbi.nlm.nih.gov/22310222/" },
    ],
  },
  {
    slug: "hestia-criteria-pe",
    name: "Hestia Criteria for Outpatient Pulmonary Embolism",
    description: "Checks whether a stable patient with acute pulmonary embolism can safely be treated at home instead of in hospital.",
    category: "pulmonology",
    alsoIn: ["cardiology", "hematology", "critical-care", "medicine"],
    keywords: ["hestia", "pulmonary embolism", "outpatient", "pe", "home treatment", "doac"],
    kind: "criteria",
    fields: [
      yes("unstable", "Unstable circulation", 1, { hint: "Systolic below 100 mmHg with pulse above 100, ICU care needed, or clinical judgement" }),
      yes("thrombolysis", "Thrombolysis or embolectomy needed", 1, { hint: "For reasons other than instability" }),
      yes("activebleeding", "Active bleeding or high bleeding risk", 1, {
        hint: "Gut bleeding or an operation in the past 2 weeks, a stroke in the past month, a clotting disorder, platelets under 75 ×10⁹/L, blood pressure over 180 systolic or 110 diastolic, or clinical judgement",
      }),
      yes("oxygen", "Oxygen needed for more than 24 hours to keep saturation above 90%"),
      yes("anticoagulant", "Embolism arose while already on anticoagulation"),
      yes("painmeds", "Severe pain needing intravenous analgesia for more than 24 hours"),
      yes("medicalsocial", "Medical or social reason to stay over 24 hours", 1, { hint: "Such as infection, cancer or no support at home" }),
      yes("crcl", "Creatinine clearance below 30 mL/min", 1, { hint: "Cockcroft-Gault" }),
      yes("liver", "Severe liver impairment", 1, { hint: "By clinical judgement" }),
      yes("preg", "Pregnant"),
      yes("hit", "Past heparin-induced thrombocytopenia"),
    ],
    compute: (values) => {
      const met = sum(values);
      return met === 0
        ? { value: "Low risk", tone: "ok", verdict: "No Hestia criterion met: home treatment can be considered", detail: "In the Hestia study, about 2% of patients treated as outpatients had recurrent VTE within 3 months." }
        : { value: "Not low risk", tone: "alarm", verdict: `${met} criteri${met === 1 ? "on" : "a"} met: admit or review before home treatment`, detail: "Any single criterion makes the patient unsuitable for outpatient care by this rule." };
    },
    guide: {
      use: "Use it for haemodynamically stable adults with confirmed acute pulmonary embolism, to choose home or hospital treatment.",
      method: ["Answer the eleven questions.", "One or more Yes: not suitable for outpatient treatment.", "All No: low risk, outpatient treatment with an oral anticoagulant can be considered."],
      cautions: [
        "It finds low-risk patients. It does not measure how high the risk is in the others.",
        "Several items rest on clinical judgement. The check does not replace review of right ventricular strain or troponin when your guideline asks for them.",
      ],
    },
    references: [
      { text: "Zondag W, Mos IC, Creemers-Schild D, et al. Outpatient treatment in patients with acute pulmonary embolism: the Hestia Study. J Thromb Haemost. 2011;9(8):1500-1507.", url: "https://pubmed.ncbi.nlm.nih.gov/21645235/" },
      { text: "Zondag W, Vingerhoets LM, Durian MF, et al. Hestia criteria can safely select patients with pulmonary embolism for outpatient treatment irrespective of right ventricular function. J Thromb Haemost. 2013;11(4):686-692." },
      { text: "Konstantinides SV, Meyer G, Becattini C, et al. 2019 ESC Guidelines for the diagnosis and management of acute pulmonary embolism. Eur Heart J. 2020;41(4):543-603.", url: "https://pubmed.ncbi.nlm.nih.gov/31504429/" },
    ],
  },
];

export default calcs;
