/** COVID-19 and viral pneumonia scores. */
import { banded, logistic, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc, Field, Outcome, Tone, Values } from "../types";

// ---------- 4C Mortality Score ----------
const FOUR_C_IDS = ["one", "two", "three", "four", "five", "six", "seven", "bun", "eight"];
const FOUR_C_BANDS: Band[] = [
  { upTo: 3, tone: "ok", verdict: "Low risk", detail: "In-hospital mortality of about 1.2 to 1.7%. Often suitable for early discharge planning." },
  { upTo: 8, tone: "caution", verdict: "Intermediate risk", detail: "In-hospital mortality of about 9.1 to 9.9%. Usually general ward care." },
  { upTo: 14, tone: "elevated", verdict: "High risk", detail: "In-hospital mortality of about 31.4 to 34.9%. Think about a higher level of monitoring." },
  { upTo: Infinity, tone: "alarm", verdict: "Very high risk", detail: "In-hospital mortality of about 61.5 to 66.2%. Consider critical care review and goals of care." },
];

// ---------- PRIEST (also used by the ACEP tool) ----------
const PRIEST_IDS = ["sex", "age", "res", "oxy", "bpm", "sys", "temp", "alert", "ins", "status"];
const PRIEST_RISK: [upTo: number, risk: string, tone: Tone][] = [
  [1, "1%", "ok"], [3, "2%", "ok"], [4, "3%", "ok"], [5, "9%", "caution"], [6, "15%", "caution"], [7, "18%", "caution"], [8, "22%", "caution"],
  [9, "26%", "elevated"], [10, "29%", "elevated"], [11, "34%", "elevated"], [12, "38%", "elevated"], [13, "46%", "elevated"], [14, "47%", "elevated"],
  [15, "49%", "elevated"], [16, "55%", "elevated"], [25, "59 to 88%", "alarm"], [Infinity, "over 99%", "alarm"],
];
const PRIEST_BANDS: Band[] = PRIEST_RISK.map(([upTo, risk, tone]) => ({
  upTo,
  tone,
  verdict: upTo <= 4 ? "Lower risk of a poor outcome" : upTo <= 16 ? "Raised risk of a poor outcome" : "Very high risk of a poor outcome",
  detail: `About ${risk} had death or organ support within 30 days. A score above 4 picked up poor outcomes with 98% sensitivity and 34% specificity.`,
}));

function priestFields(when?: Field["when"]): Field[] {
  return [
    pick("sex", "Sex at birth", [["Female", 0], ["Male", 1]], { when }),
    pick("age", "Age", [["16 to 49", 0], ["50 to 65", 2], ["66 to 80", 3], ["Over 80", 4]], { when }),
    pick("res", "Respiratory rate (breaths/min)", [["Under 9", 3], ["9 to 11", 1], ["12 to 20", 0], ["21 to 24", 2], ["Over 24", 3]], { initial: 2, when }),
    pick("oxy", "Oxygen saturation", [["Above 95%", 0], ["94 to 95%", 1], ["92 to 93%", 2], ["Below 92%", 3]], { initial: 0, when }),
    pick("bpm", "Heart rate (beats/min)", [["Under 41", 3], ["41 to 50", 1], ["51 to 90", 0], ["91 to 110", 1], ["111 to 130", 2], ["Over 130", 3]], { initial: 2, when }),
    pick("sys", "Systolic blood pressure (mmHg)", [["Under 91", 3], ["91 to 100", 2], ["101 to 110", 1], ["111 to 219", 0], ["Over 219", 3]], { initial: 3, when }),
    pick("temp", "Temperature", [["Below 35.1 °C (95.2 °F)", 3], ["35.1 to 36.0 °C", 1], ["36.1 to 38.0 °C", 0], ["38.1 to 39.0 °C", 1], ["Above 39.0 °C (102.2 °F)", 2]], { initial: 2, when }),
    pick("alert", "Level of alertness", [["Alert", 0], ["Confused or not alert", 3]], { initial: 0, when }),
    pick("ins", "Breathing air or oxygen", [["Room air", 0], ["Supplemental oxygen", 2]], { initial: 0, when }),
    pick(
      "status",
      "Performance status",
      [
        ["Normal activity", 0],
        ["Light activity only", 1],
        ["Self-care, little else", 2],
        ["Limited self-care", 3],
        ["Bed or chair bound", 4],
      ],
      { initial: 0, when },
    ),
  ];
}

// ---------- CHOSEN ----------
const CHOSEN_BANDS: Band[] = [
  { upTo: 29, tone: "elevated", verdict: "Unlikely to be suitable for discharge", detail: "At a cut-off of 30 the score had 83% sensitivity and 82% specificity for hypoxia, ICU admission or death within 14 days." },
  { upTo: Infinity, tone: "ok", verdict: "Likely suitable for discharge", detail: "Reassess if the patient worsens. Home monitoring with clear advice on when to return is reasonable." },
];
const CHOSEN_MODIFIED_BANDS: Band[] = [
  { upTo: 19, tone: "elevated", verdict: "Unlikely to be suitable for discharge", detail: "At a cut-off above 19 the modified score had 72.2% sensitivity and 73.2% specificity." },
  { upTo: Infinity, tone: "ok", verdict: "Likely suitable for discharge", detail: "The version without albumin performs less well, so lean more on clinical judgement." },
];

// ---------- VACO ----------
const VACO_CONSTANT = -4.216058062;
const VACO_SEX = 0.322291449;
const VACO_MI_PVD = 0.267265312;
const VACO_AGE_85_PLUS = 1.529325519;
const VACO_AGE: [upTo: number, coefficient: number][] = [
  [50, -2.228678713], [55, 0], [60, 0.400599289], [65, 0.941322019], [70, 1.295007128], [75, 1.629533438], [80, 1.763345763], [90, 1.927443543], [Infinity, 2.018752269],
];
const VACO_CCI_AGE: [upTo: number, coefficient: number][] = [[0, 0], [3, 0.612122574], [5, 0.825072847], [9, 0.956099733], [Infinity, 1.395164653]];

interface VacoIds {
  age: string;
  sex: string;
  diabetes: string;
  cpd: string;
  kidney: string;
  pvd: string;
  chf: string;
  dementia: string;
  cancer: string;
  stroke: string;
  liver: string;
  mi: string;
  ulcer: string;
  paralysis: string;
  aids: string;
  rheum: string;
}

const VACO_DETAIL_IDS = (ids: VacoIds) => [ids.diabetes, ids.cpd, ids.kidney, ids.pvd, ids.chf, ids.dementia, ids.cancer, ids.stroke, ids.liver, ids.mi, ids.ulcer, ids.paralysis, ids.aids, ids.rheum];

function vacoFields(ids: VacoIds, patient: boolean): Field[] {
  const p = (clinical: string, plain: string) => (patient ? plain : clinical);
  return [
    num(ids.age, "Age", "years", 20, 110),
    pick(ids.sex, "Sex", [["Female", 0], ["Male", 1]]),
    pick(ids.diabetes, "Diabetes", [["None", 0], [p("Without complications", "Diabetes, no complications"), 1], [p("With complications", "Diabetes with eye, kidney or ketoacidosis problems"), 2]], { initial: 0 }),
    yes(ids.cpd, p("Chronic lung disease", "Chronic lung disease such as COPD or emphysema"), 1),
    yes(ids.kidney, p("Kidney disease", "Kidney disease, with or without dialysis"), 2),
    yes(ids.pvd, p("Peripheral vascular disease", "Poor circulation in the arteries or veins of the limbs"), 1),
    yes(ids.chf, p("Congestive heart failure", "Heart failure"), 1),
    yes(ids.dementia, "Dementia", 1),
    pick(ids.cancer, p("Cancer history", "Cancer"), [["None", 0], ["Cancer, other than skin", 2], ["Metastatic cancer", 6]], { initial: 0 }),
    yes(ids.stroke, "Stroke", 1),
    pick(ids.liver, p("Liver disease", "Liver disease"), [["None", 0], ["Mild, such as viral hepatitis", 1], ["Moderate or severe, such as varices or liver failure", 3]], { initial: 0 }),
    yes(ids.mi, p("Previous myocardial infarction", "Heart attack"), 1),
    yes(ids.ulcer, "Peptic ulcer disease", 1),
    yes(ids.paralysis, "Paralysis of an arm or leg", 1),
    yes(ids.aids, p("AIDS", "AIDS, not HIV alone"), 6, { hint: "Leave on No for HIV that is well controlled." }),
    yes(ids.rheum, p("Rheumatologic disease", "Autoimmune or inflammatory joint or bowel disease"), 1),
  ];
}

function vacoCompute(ids: VacoIds, patient: boolean): (values: Values) => Outcome {
  return (values) => {
    const cci = sum(values, VACO_DETAIL_IDS(ids));
    const age = values[ids.age];
    const ageCoefficient = VACO_AGE.find(([upTo]) => age < upTo)?.[1] ?? 0;
    const interaction = age >= 85 ? VACO_AGE_85_PLUS : (VACO_CCI_AGE.find(([upTo]) => cci <= upTo)?.[1] ?? 0);
    const miPvd = values[ids.mi] === 1 || values[ids.pvd] === 1 ? VACO_MI_PVD : 0;
    const linear = VACO_CONSTANT + ageCoefficient + VACO_SEX * values[ids.sex] + interaction + miPvd;
    const risk = round(logistic(linear), 1);
    const rows: [string, string][] = [["Charlson comorbidity index", String(cci)]];
    const tail = patient ? " This is a statistical estimate for a group of people like this one, not a forecast for one person." : "";
    if (risk <= 8.7) return { value: risk, unit: "%", tone: "ok", verdict: "Lower risk (lower half of scores)", detail: `Estimated chance of dying within 30 days of a COVID-19 infection.${tail}`, rows };
    if (risk <= 16) return { value: risk, unit: "%", tone: "caution", verdict: "Moderate risk (fourth sextile)", detail: `Estimated chance of dying within 30 days of a COVID-19 infection.${tail}`, rows };
    if (risk <= 21.2) return { value: risk, unit: "%", tone: "elevated", verdict: "High risk (fifth sextile)", detail: `Estimated chance of dying within 30 days of a COVID-19 infection.${tail}`, rows };
    return { value: risk, unit: "%", tone: "alarm", verdict: "Extreme risk (top sextile)", detail: `Estimated chance of dying within 30 days of a COVID-19 infection.${tail}`, rows };
  };
}

const VACO_CLINICAL_IDS: VacoIds = {
  age: "one", sex: "two", diabetes: "four", cpd: "five", kidney: "six", pvd: "seven", chf: "eight", dementia: "nine", cancer: "ten",
  stroke: "eleven", liver: "twelve", mi: "thirteen", ulcer: "fourteen", paralysis: "fifteen", aids: "sixteen", rheum: "seventeen",
};
const VACO_PATIENT_IDS: VacoIds = {
  age: "age", sex: "sex", diabetes: "diabetes", cpd: "cpd", kidney: "kidney", pvd: "pvd", chf: "chf", dementia: "dementia", cancer: "cancer",
  stroke: "stroke", liver: "liver", mi: "heart_attack", ulcer: "ulcer", paralysis: "paralysis", aids: "aids", rheum: "rheum",
};

const VACO_REFERENCES = [
  { text: "King JT Jr, Yoon JS, Rentsch CT, et al. Development and validation of a 30-day mortality index based on pre-existing medical administrative data from 13,323 COVID-19 patients: the Veterans Health Administration COVID-19 (VACO) Index. PLoS One. 2020;15(11):e0241825.", url: "https://pubmed.ncbi.nlm.nih.gov/33175863/" },
];
const VACO_CAUTIONS = [
  "Built on pre-infection records in mostly veteran patients, before vaccines and newer variants. Absolute risks today are likely lower.",
  "Uses no symptoms, vital signs or test results, so it does not change as the illness evolves.",
  "Charlson weights follow the published web calculator. Ages under 20 are outside the model.",
];

// ---------- Charlson, for CIRC ----------
const CHARLSON_IDS = ["mi", "chf", "pvd", "cvd", "dementia", "copd", "rheum", "pud", "liver", "diabetes", "hemiplegia", "renal", "malignancy", "aids"];

// ---------- MuLBSTA ----------
const MULBSTA_RISK: Record<number, number> = {
  0: 0.47, 2: 0.87, 3: 1.18, 4: 1.6, 5: 2.17, 6: 2.92, 7: 3.93, 8: 5.27, 9: 7.03, 10: 9.33, 11: 12.27, 12: 15.99, 13: 20.56,
  14: 26.03, 15: 32.36, 16: 39.42, 17: 46.95, 18: 54.61, 19: 62.07, 20: 68.99,
};
const MULBSTA_BANDS: Band[] = Object.entries(MULBSTA_RISK).map(([score, risk]) => ({
  upTo: Number(score),
  tone: risk < 5 ? "ok" : risk < 15 ? "caution" : risk < 40 ? "elevated" : "alarm",
  verdict: `90-day mortality about ${risk}%`,
  detail: Number(score) <= 11 ? "Falls in the low-risk group of the original study (11 points or fewer), though that group still carries notable mortality." : "Falls in the high-risk group of the original study (12 points or more).",
}));
MULBSTA_BANDS[MULBSTA_BANDS.length - 1] = { ...MULBSTA_BANDS[MULBSTA_BANDS.length - 1], upTo: Infinity };

// ---------- Brescia ----------
const BRESCIA_CRITERIA = ["criteria1", "criteria2", "criteria3", "criteria4"];
const moreThanTwo = (v: Values) => sum(v, BRESCIA_CRITERIA) > 2;
const intubatedPath = (v: Values) => moreThanTwo(v) && v.ques1 === 1;

// ---------- ACEP ----------
const ACEP_SEVERITY: [value: string, tone: Tone, verdict: string, detail: string][] = [
  ["Mild", "ok", "Mild illness", "Symptoms without breathlessness or an abnormal chest image."],
  ["Moderate", "caution", "Moderate illness", "Signs or imaging of lower airway disease, with oxygen saturation of 94% or more on room air."],
  ["Severe", "elevated", "Severe illness", "Saturation below 94% on room air, PaO₂/FiO₂ below 300, breathing rate over 30, or more than half of the lungs involved."],
  ["Critical", "alarm", "Critical illness", "Respiratory failure, shock or failure of more than one organ."],
];
const ACEP_RISK_IDS = Array.from({ length: 16 }, (_, i) => `risk${i + 1}`);
const acepPriest = (v: Values) => v.severity < 2 && v.calc_priest === 1;
const acepRisks = (v: Values) => v.severity < 2 && v.covid === 1;

const calcs: Calc[] = [
  {
    slug: "4c-mortality-score",
    name: "4C Mortality Score for COVID-19",
    description: "Sorts adults admitted to hospital with COVID-19 into four groups by their risk of dying in hospital.",
    category: "medicine",
    alsoIn: ["critical-care", "pulmonology", "microbiology", "community-medicine"],
    keywords: ["4c", "covid-19", "mortality", "isaric", "sars-cov-2", "coronavirus"],
    kind: "score",
    fields: [
      pick("one", "Age", [["Under 50", 0], ["50 to 59", 2], ["60 to 69", 4], ["70 to 79", 6], ["80 or over", 7]]),
      pick("two", "Sex at birth", [["Female", 0], ["Male", 1]]),
      pick("three", "Number of comorbidities", [["None", 0], ["One", 1], ["Two or more", 2]], {
        initial: 0,
        hint: "Chronic heart, lung (not asthma), kidney (eGFR 30 or less) or neurological disease, liver disease, dementia, connective tissue disease, diabetes, HIV or AIDS, cancer",
      }),
      pick("four", "Respiratory rate", [["Under 20 per min", 0], ["20 to 29 per min", 1], ["30 or more per min", 2]], { initial: 0 }),
      pick("five", "Oxygen saturation on room air", [["92% or higher", 0], ["Below 92%", 2]], { initial: 0 }),
      pick("six", "Glasgow Coma Scale", [["15", 0], ["Below 15", 2]], { initial: 0 }),
      pick("avail", "Which kidney marker do you have?", [["BUN (mg/dL)", 1], ["Urea (mmol/L)", 0]], { initial: 0 }),
      pick("seven", "Urea", [["Under 7 mmol/L", 0], ["7 to 14 mmol/L", 1], ["Over 14 mmol/L", 3]], { initial: 0, when: (v) => v.avail === 0 }),
      pick("bun", "BUN", [["Under 19.6 mg/dL", 0], ["19.6 to 39.2 mg/dL", 1], ["Over 39.2 mg/dL", 3]], { initial: 0, when: (v) => v.avail === 1 }),
      pick("eight", "C-reactive protein", [["Under 50 mg/L", 0], ["50 to 99 mg/L", 1], ["100 mg/L or more", 2]], { initial: 0 }),
    ],
    compute: (values) => banded(sum(values, FOUR_C_IDS), FOUR_C_BANDS),
    guide: {
      use: "Use it on adults already admitted with COVID-19 to estimate in-hospital mortality and to help plan the level of care.",
      method: ["Add the points for age, sex, comorbidities, respiratory rate, oxygen saturation, GCS, urea or BUN, and CRP.", "The total runs from 0 to 21.", "0 to 3 low, 4 to 8 intermediate, 9 to 14 high, 15 or more very high."],
      cautions: [
        "Built on patients admitted in the first wave in the UK, with a median age of 73. Outcomes today are generally better.",
        "Not meant for people seen in the community.",
        "The risk figures are ranges from the derivation and validation groups.",
      ],
    },
    references: [{ text: "Knight SR, Ho A, Pius R, et al. Risk stratification of patients admitted to hospital with covid-19 using the ISARIC WHO Clinical Characterisation Protocol: development and validation of the 4C Mortality Score. BMJ. 2020;370:m3339.", url: "https://www.bmj.com/content/370/bmj.m3339" }],
  },
  {
    slug: "brescia-covid-respiratory-severity-scale",
    name: "Brescia-COVID Respiratory Severity Scale (BCRSS)",
    description: "Step-by-step respiratory support pathway for COVID-19 pneumonia, from four bedside checks to intubated care.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "microbiology"],
    keywords: ["brescia", "bcrss", "covid-19", "niv", "respiratory support", "pneumonia"],
    kind: "criteria",
    fields: [
      yes("criteria1", "Wheezing, or cannot speak full sentences at rest or with little effort", 1),
      yes("criteria2", "Respiratory rate above 22", 1),
      yes("criteria3", "PaO₂ below 65 mmHg or SpO₂ below 90%", 1),
      yes("criteria4", "Repeat chest x-ray is clearly worse", 1),
      yes("ques1", "Still more than 2 criteria despite NIV or high-flow oxygen?", 1, { initial: undefined, optional: true, when: moreThanTwo }),
      yes("question1", "Intubated and on controlled mechanical ventilation?", 1, { initial: undefined, when: intubatedPath }),
      yes("question2", "PaO₂/FiO₂ below 150 mmHg?", 1, { initial: undefined, when: (v) => intubatedPath(v) && v.question1 === 1 }),
      yes("question3", "On neuromuscular blockade?", 1, { initial: undefined, when: (v) => intubatedPath(v) && v.question1 === 1 && v.question2 === 1 }),
      yes("question4", "Prone or on ECMO?", 1, { initial: undefined, when: (v) => intubatedPath(v) && v.question1 === 1 && v.question2 === 1 && v.question3 === 1 }),
    ],
    compute: ({ criteria1, criteria2, criteria3, criteria4, ques1, question1, question2, question3, question4 }) => {
      const met = criteria1 + criteria2 + criteria3 + criteria4;
      const count = `${met} of 4`;
      if (met === 0) return { value: count, tone: "ok", verdict: "No criteria met", detail: "No escalation of support. Repeat the four checks as often as the clinical picture needs." };
      if (met <= 2) return { value: count, tone: "caution", verdict: "Two or fewer criteria met", detail: "Below the threshold for non-invasive ventilation. Treat and repeat the checks to see whether the patient is improving or worsening." };
      if (ques1 === undefined) return { value: count, tone: "elevated", verdict: "More than 2 criteria: move to NIV or high-flow nasal oxygen", detail: "Start the escalation, then repeat the four checks." };
      if (ques1 === 0) return { value: count, tone: "caution", verdict: "Criteria improved on NIV or high-flow oxygen", detail: "Keep the support going and repeat the checks to downgrade or upgrade the level." };
      if (question1 === 0) return { value: "Intubate", tone: "alarm", verdict: "Intubation advised; patient not on controlled ventilation", detail: "The next steps apply to patients on controlled mechanical ventilation." };
      if (question2 === 0) return { value: "Intubate", tone: "alarm", verdict: "On controlled ventilation with PaO₂/FiO₂ of 150 or more", detail: "Neuromuscular blockade and prone or ECMO steps are not triggered. Keep reassessing." };
      if (question3 === 0) return { value: "Intubate", tone: "alarm", verdict: "PaO₂/FiO₂ below 150: consider neuromuscular blockade", detail: "Reassess oxygenation after each step." };
      if (question4 === 0) return { value: "Intubate", tone: "alarm", verdict: "Still hypoxaemic on blockade: consider prone positioning or ECMO", detail: "Reassess oxygenation after each step." };
      return { value: "Intubate", tone: "alarm", verdict: "Prone positioning or ECMO in place", detail: "Continue to reassess and adjust as the patient responds." };
    },
    guide: {
      use: "Use it for patients with COVID-19 pneumonia, or symptoms for 7 days or more with a positive or highly likely test, to choose the next respiratory step.",
      method: [
        "Count the four checks: wheeze or breathlessness at rest, respiratory rate above 22, low oxygen, worse chest x-ray.",
        "More than 2 criteria: escalate to NIV or high-flow oxygen, then recheck.",
        "Still more than 2 criteria on support: intubate.",
        "On controlled ventilation: PaO₂/FiO₂ below 150, then neuromuscular blockade, then prone positioning or ECMO.",
      ],
      cautions: [
        "Built during the first wave in Italy and never validated elsewhere.",
        "The numbered severity levels of the original flowchart are not shown, because the published figure could not be checked. Only the steps above are computed.",
        "NIV was included because ventilators were scarce, although it can produce aerosols.",
      ],
    },
    references: [{ text: "Italian Society of Infectious and Tropical Diseases (SIMIT). Guidelines on therapeutic and supportive management for patients with COVID-19 coronavirus infection. 2020." }],
  },
  {
    slug: "circ-covid-19-inpatient-risk",
    name: "COVID-19 Inpatient Risk (CIRC): Charlson Index Input",
    description: "Works out the Charlson comorbidity index that the CIRC model needs. The CIRC risk itself is not calculated here.",
    category: "medicine",
    alsoIn: ["critical-care", "pulmonology", "microbiology"],
    keywords: ["circ", "charlson", "covid-19", "comorbidity", "inpatient risk"],
    kind: "score",
    fields: [
      yes("mi", "Myocardial infarction", 1),
      yes("chf", "Congestive heart failure", 1),
      yes("pvd", "Peripheral vascular disease", 1),
      yes("cvd", "Cerebrovascular disease", 1),
      yes("dementia", "Dementia", 1),
      yes("copd", "Chronic pulmonary disease", 1),
      yes("rheum", "Rheumatologic disease", 1),
      yes("pud", "Peptic ulcer disease", 1),
      pick("liver", "Liver disease", [["None", 0], ["Mild", 1], ["Moderate or severe", 3]], { initial: 0 }),
      pick("diabetes", "Diabetes", [["None", 0], ["Without chronic complications", 1], ["With chronic complications", 2]], { initial: 0 }),
      yes("hemiplegia", "Hemiplegia or paraplegia", 2),
      yes("renal", "Renal disease", 2),
      pick("malignancy", "Malignancy", [["None", 0], ["Any, including leukaemia and lymphoma", 2], ["Metastatic solid tumour", 6]], { initial: 0 }),
      yes("aids", "AIDS or HIV", 6),
    ],
    compute: (values) => ({
      value: sum(values, CHARLSON_IDS),
      unit: "points",
      tone: "info",
      verdict: "Charlson index only: the CIRC risk estimate is not calculated",
      detail: "Enter this number, with the other CIRC inputs, into the published CIRC tool to get the 2, 4 and 7-day risks.",
    }),
    guide: {
      use: "Use it to total the comorbidity input for the CIRC model before you enter the patient into the published tool.",
      method: ["Add the Charlson points for each condition present.", "Liver disease, diabetes and malignancy count at their highest level only."],
      cautions: [
        "The CIRC risk uses a stratified Cox model whose baseline hazards and coefficients could not be confirmed, so no risk is computed here.",
        "CIRC was built on 832 admissions in one region in early 2020 and has not been validated outside it.",
        "The original tool also asks for race. That input is not reproduced here.",
      ],
    },
    references: [{ text: "Garibaldi BT, Fiksel J, Muschelli J, et al. Patient trajectories among persons hospitalized for COVID-19: a cohort study. Ann Intern Med. 2021;174(1):33-41.", url: "https://pubmed.ncbi.nlm.nih.gov/32960645/" }],
  },
  {
    slug: "chosen-covid-19-discharge-score",
    name: "CHOSEN Score for COVID-19 Discharge",
    description: "Points score for adults with COVID-19 that helps judge whether it is safe to send them home, with or without albumin.",
    category: "medicine",
    alsoIn: ["critical-care", "pulmonology", "community-medicine"],
    keywords: ["chosen", "covid-19", "discharge", "hypoxia", "albumin", "disposition"],
    kind: "score",
    fields: [
      pick("avail", "Is an albumin result available?", [["Yes", 1], ["No", 0]]),
      pick("age", "Age", [["18 to 45", 5], ["46 to 59", 2], ["60 to 73", 1], ["Over 73", 0]], { when: (v) => v.avail === 1 }),
      pick("spo2", "Oxygen saturation", [["Below 94%", 0], ["94 to 96%", 9], ["97 to 98%", 14], ["Above 98%", 21]], { when: (v) => v.avail === 1 }),
      pick("albumin", "Albumin", [["Below 2.8 g/dL (28 g/L)", 0], ["2.8 to 3.3 g/dL", 5], ["3.4 to 3.7 g/dL", 15], ["Above 3.7 g/dL (37 g/L)", 29]], { when: (v) => v.avail === 1 }),
      pick("age2", "Age", [["18 to 45", 12], ["46 to 59", 8], ["60 to 73", 3], ["Over 73", 0]], { when: (v) => v.avail === 0 }),
      pick("oxysat", "Oxygen saturation", [["Below 94%", 0], ["94 to 96%", 9], ["97 to 98%", 15], ["Above 98%", 20]], { when: (v) => v.avail === 0 }),
      pick("resp", "Respiratory rate (breaths/min)", [["Under 18", 16], ["18 to 20", 12], ["21 to 24", 5], ["Over 24", 0]], { when: (v) => v.avail === 0 }),
    ],
    compute: (values) =>
      values.avail === 1
        ? banded(sum(values, ["age", "spo2", "albumin"]), CHOSEN_BANDS, { rows: [["Version", "CHOSEN, with albumin (0 to 55)"]] })
        : banded(sum(values, ["age2", "oxysat", "resp"]), CHOSEN_MODIFIED_BANDS, { rows: [["Version", "Modified CHOSEN, no albumin (0 to 48)"]] }),
    guide: {
      use: "Use it for adults with proven or possible COVID-19 who are being assessed in the emergency department or on a ward, when sending them home is an option.",
      method: ["With albumin: add points for age, oxygen saturation and albumin. 30 or more suggests suitability.", "Without albumin: add points for age, oxygen saturation and respiratory rate. Above 19 suggests suitability."],
      cautions: [
        "Does not weigh comorbidities, and does not cover discharge home on oxygen.",
        "Respiratory rate is easy to mismeasure, which weakens the version without albumin.",
        "It supports a decision and never replaces a bedside assessment.",
      ],
    },
    references: [
      { text: "Levine DM, Lipsitz SR, Co Z, Song W, Dykes PC, Samal L. Derivation of a clinical risk score to predict 14-day occurrence of hypoxia, ICU admission, and death among patients with coronavirus disease 2019. J Gen Intern Med. 2021;36(3):730-737.", url: "https://pubmed.ncbi.nlm.nih.gov/33274414/" },
      { text: "Wolfisberg S, Gregoriano C, Struja T, et al. Comparison of CALL, CHOSEN, HA2T2 and ANDC scores in COVID-19 patients. Infection. 2022;50(3):651-659.", url: "https://pubmed.ncbi.nlm.nih.gov/34799814/" },
    ],
  },
  {
    slug: "vaco-index-covid-19",
    name: "VACO Index for COVID-19 30-Day Mortality",
    description: "Estimates 30-day mortality after COVID-19 from age, sex and prior health conditions, for use by clinicians.",
    category: "medicine",
    alsoIn: ["community-medicine", "microbiology", "pulmonology"],
    keywords: ["vaco", "covid-19", "mortality", "charlson", "30-day", "veterans"],
    kind: "equation",
    fields: vacoFields(VACO_CLINICAL_IDS, false),
    compute: vacoCompute(VACO_CLINICAL_IDS, false),
    guide: {
      use: "Use it to estimate the risk of death within 30 days of a COVID-19 infection from health status recorded before the illness.",
      method: [
        "Charlson index: add the points for each listed condition.",
        "Linear sum = constant + age term + sex term + age-by-Charlson term + term for MI or peripheral vascular disease.",
        "Risk = exp(sum) / (1 + exp(sum)).",
        "Age 85 or over takes one fixed term whatever the Charlson index.",
      ],
      cautions: VACO_CAUTIONS,
    },
    references: VACO_REFERENCES,
  },
  {
    slug: "vaco-index-covid-19-patient",
    name: "VACO Index COVID-19 Risk, Patient Version",
    description: "Plain-language estimate of the chance of dying within 30 days of COVID-19, from age, sex and existing conditions.",
    category: "community-medicine",
    alsoIn: ["medicine", "microbiology", "pulmonology"],
    keywords: ["vaco", "covid-19 risk", "patient", "mortality", "health conditions"],
    kind: "equation",
    fields: vacoFields(VACO_PATIENT_IDS, true),
    compute: vacoCompute(VACO_PATIENT_IDS, true),
    guide: {
      use: "Use it to see how existing health conditions and age change the chance of dying if infected with COVID-19.",
      method: ["Each condition adds Charlson points.", "Age, sex, a past heart attack or poor limb circulation, and the Charlson total feed a logistic equation.", "The result is the chance of death within 30 days of infection."],
      cautions: [...VACO_CAUTIONS, "Talk with a doctor about vaccines, treatment and what to do if you become ill."],
    },
    references: VACO_REFERENCES,
  },
  {
    slug: "priest-covid-19-severity-score",
    name: "PRIEST COVID-19 Clinical Severity Score",
    description: "Points score that gives the 30-day risk of death or organ support for adults with suspected COVID-19 in the emergency department.",
    category: "medicine",
    alsoIn: ["critical-care", "pulmonology", "microbiology"],
    keywords: ["priest", "covid-19", "news2", "emergency department", "triage", "severity"],
    kind: "score",
    fields: priestFields(),
    bands: PRIEST_BANDS,
    guide: {
      use: "Use it at first assessment of an adult with suspected COVID-19 to judge the chance of a poor outcome.",
      method: ["Add the points for each of the ten items. The total runs from 0 to 29.", "The vital-sign items follow the NEWS2 bands.", "A total above 4 marks a raised risk."],
      cautions: [
        "Derived in 70 UK emergency departments in 2020, before vaccination.",
        "The outcome was death or support for the lungs, heart or kidneys within 30 days.",
        "Scores of 17 to 25 and 26 or more are rare, so their risks are broad.",
      ],
    },
    references: [{ text: "Goodacre S, Thomas B, Sutton L, et al. Derivation and validation of a clinical severity score for acutely ill adults with suspected COVID-19: the PRIEST observational cohort study. PLoS One. 2021;16(1):e0245840.", url: "https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0245840" }],
  },
  {
    slug: "qcsi-covid-19",
    name: "Quick COVID-19 Severity Index (qCSI)",
    description: "Three-item score that gives the 24-hour risk of critical respiratory illness for patients with COVID-19 in the emergency department.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "microbiology"],
    keywords: ["qcsi", "covid-19", "respiratory failure", "oxygen", "emergency department"],
    kind: "score",
    fields: [
      pick("rate", "Respiratory rate", [["22 or fewer per min", 0], ["23 to 28 per min", 1], ["Over 28 per min", 2]], { initial: 0 }),
      pick("pulse", "Lowest pulse oximetry in the first 4 hours", [["Above 92%", 0], ["89 to 92%", 2], ["88% or lower", 5]], { initial: 0 }),
      pick("flow", "Oxygen flow rate", [["2 L/min or less", 0], ["3 to 4 L/min", 4], ["5 to 6 L/min", 5]], { initial: 0 }),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Low risk", detail: "About 4% reached critical illness within 24 hours." },
      { upTo: 6, tone: "caution", verdict: "Low to intermediate risk", detail: "About 30% reached critical illness within 24 hours." },
      { upTo: 9, tone: "elevated", verdict: "High to intermediate risk", detail: "About 44% reached critical illness within 24 hours." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "About 57% reached critical illness within 24 hours." },
    ],
    guide: {
      use: "Use it for adults with confirmed or suspected COVID-19 who are being assessed in the emergency department or admitted.",
      method: ["Add points for respiratory rate, lowest oxygen saturation and oxygen flow. The total runs from 0 to 12.", "Critical illness means more than 10 L/min by a low-flow device, high-flow, non-invasive or invasive ventilation, or death."],
      cautions: [
        "Patients needing more than 6 L/min of oxygen were left out of the derivation.",
        "Not validated in children and not meant as a discharge tool.",
        "Ignores chronic illness, so read it alongside the full picture.",
      ],
    },
    references: [{ text: "Haimovich AD, Ravindra NG, Stoytchev S, et al. Development and validation of the Quick COVID-19 Severity Index: a prognostic tool for early clinical decompensation. Ann Emerg Med. 2020;76(4):442-453.", url: "https://pubmed.ncbi.nlm.nih.gov/33012378/" }],
  },
  {
    slug: "acep-ed-covid-19-tool",
    name: "ACEP ED COVID-19 Severity and Risk Check",
    description: "Classifies adult COVID-19 as mild to critical and adds the PRIEST score and risk-factor count for emergency department decisions.",
    category: "medicine",
    alsoIn: ["critical-care", "pulmonology", "microbiology"],
    keywords: ["acep", "covid-19", "emergency department", "severity", "priest", "risk factors"],
    kind: "criteria",
    fields: [
      pick("severity", "Severity of disease", [["Mild", 0], ["Moderate", 1], ["Severe", 2], ["Critical", 3]], { hint: "Use the NIH criteria for the class" }),
      yes("calc_priest", "Work out the PRIEST score?", 1, { when: (v) => v.severity < 2 }),
      yes("covid", "Record COVID-19 risk factors?", 1, { when: (v) => v.severity < 2 }),
      ...priestFields(acepPriest),
      yes("risk1", "Chronic lung disease", 1, { hint: "Includes COPD, asthma, interstitial disease, pulmonary hypertension, PE, bronchiectasis, tuberculosis", when: acepRisks }),
      yes("risk2", "Child with a complex medical condition", 1, { when: acepRisks }),
      yes("risk3", "Genetic condition", 1, { hint: "Down syndrome, cystic fibrosis, sickle cell disease", when: acepRisks }),
      yes("risk4", "Weakened immunity", 1, { hint: "Cancer, steroids or other immune drugs, HIV, transplant", when: acepRisks }),
      yes("risk5", "Mental health disorder", 1, { when: acepRisks }),
      yes("risk6", "Chronic liver disease", 1, { when: acepRisks }),
      yes("risk7", "Chronic kidney disease", 1, { when: acepRisks }),
      yes("risk8", "Diabetes (type 1 or 2)", 1, { when: acepRisks }),
      yes("risk9", "Overweight or obesity", 1, { when: acepRisks }),
      yes("risk10", "Hypertension", 1, { when: acepRisks }),
      yes("risk11", "Neurological condition", 1, { when: acepRisks }),
      yes("risk12", "Pregnancy or recent pregnancy", 1, { when: acepRisks }),
      yes("risk13", "Substance use disorder", 1, { when: acepRisks }),
      yes("risk14", "Heart condition", 1, { when: acepRisks }),
      yes("risk15", "Cerebrovascular disease", 1, { when: acepRisks }),
      yes("risk16", "Thalassaemia", 1, { when: acepRisks }),
    ],
    compute: (values) => {
      const [value, tone, verdict, detail] = ACEP_SEVERITY[values.severity];
      const rows: [string, string][] = [];
      if (values.calc_priest === 1) {
        const score = sum(values, PRIEST_IDS);
        const band = PRIEST_RISK.find(([upTo]) => score <= upTo) ?? PRIEST_RISK[PRIEST_RISK.length - 1];
        rows.push(["PRIEST score", `${score} (30-day poor outcome: ${band[1]})`]);
      }
      if (values.covid === 1) rows.push(["Risk factors present", `${sum(values, ACEP_RISK_IDS)} of 16`]);
      const advice = values.severity >= 2 ? "Plan for admission and closer monitoring." : "Weigh severity, risk factors and the PRIEST score together when choosing between home care and admission.";
      return { value, tone, verdict, detail: `${detail} ${advice}`, rows: rows.length ? rows : undefined };
    },
    guide: {
      use: "Use it for adults in the emergency department with suspected or confirmed COVID-19, to set the severity class and gather risk information.",
      method: ["Pick the severity class from the NIH criteria.", "For mild or moderate illness you can add the PRIEST score and count the risk factors.", "Severe and critical illness go straight to admission-level care."],
      cautions: [
        "The ACEP flowsheets for tests and treatment are images and are not reproduced. Use the current ACEP and NIH documents for drug and workup choices.",
        "A consensus tool, not itself validated as a prediction rule.",
        "Does not replace clinical judgement or the search for other diagnoses such as MI, PE or stroke.",
      ],
    },
    references: [
      { text: "American College of Emergency Physicians. Emergency Department COVID-19 Management Tool, version 3.0, 2023." },
      { text: "Suh EH, Lang KJ, Zerihun LM. Modified PRIEST score for identification of very low-risk COVID patients. Am J Emerg Med. 2021;47:213-216.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8062911/" },
    ],
  },
  {
    slug: "mulbsta-score",
    name: "MuLBSTA Score for Viral Pneumonia Mortality",
    description: "Points score that gives the 90-day mortality of adults with viral pneumonia, including COVID-19.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "microbiology"],
    keywords: ["mulbsta", "viral pneumonia", "mortality", "covid-19", "influenza", "lymphopenia"],
    kind: "score",
    fields: [
      yes("one", "Infiltrates in more than one lobe", 5),
      yes("two", "Lymphocyte count 0.8 ×10⁹/L or lower", 4),
      yes("three", "Bacterial coinfection", 4, { hint: "Found on sputum or blood culture" }),
      pick("four", "Smoking history", [["Never smoked", 0], ["Former smoker", 2], ["Current smoker", 3]], { initial: 0 }),
      yes("six", "History of hypertension", 2),
      yes("seven", "Age 60 or over", 2),
    ],
    compute: (values) => banded(sum(values), MULBSTA_BANDS),
    guide: {
      use: "Use it for adults with viral pneumonia to estimate 90-day mortality and choose the setting of care.",
      method: ["Add points: multilobar infiltrate 5, lymphopenia 4, bacterial coinfection 4, smoking 0 to 3, hypertension 2, age 60 or over 2.", "The total runs from 0 to 20. The score of 1 cannot occur.", "Read the mortality from the table of the original study."],
      cautions: [
        "Single-centre, retrospective data without external validation.",
        "In COVID-19, age carries more weight than this score gives it.",
        "Even 11 points, the top of the low-risk group, matches about 12% mortality.",
      ],
    },
    references: [{ text: "Guo L, Wei D, Zhang X, et al. Clinical features predicting mortality risk in patients with viral pneumonia: the MuLBSTA score. Front Microbiol. 2019;10:2752.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6901688/" }],
  },
];

export default calcs;
